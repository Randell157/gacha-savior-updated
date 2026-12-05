import "server-only";

import { createHmac } from "node:crypto";
import type { DocumentReference } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { MemoryDays, MemoryWindows, routeAllows, takeHit, takeHitAndDay } from "@/lib/rateWindow";

// Limits for the signed-out auth routes, counted in Firestore so every server
// instance shares one count and a restart doesn't reset it (security audit
// run 3). The documents live in rateLimits/, which no rule matches, so only the
// Admin SDK reaches them. Each holds the times of the recent tries (a rolling
// window) and an `expiresAt`, so a Firestore TTL policy on that field can clear
// old ones.
//
// A copy of each count is also kept in memory (`MemoryWindows`), checked first:
// a flood from one IP is turned away without touching Firestore, whose free
// plan allows 50,000 reads and 20,000 writes a day for the whole site. So
// Firestore sees at most `max` tries per window per IP from each instance (more
// only just after the memory fills up with 10,000 live keys and is cleared),
// and at most `ROUTE_CEILING_PER_HOUR` per route from each instance in all.
//
// On Vercel the IP headers come from Vercel itself, which overwrites what the
// client sends, so a client can't fake a new IP per request. Off Vercel (the
// dev server, the e2e tests) they're whatever the client sends, or "local".

function clientIp(request: Request) {
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "local"
  );
}

const memory = new MemoryWindows();
// Kept apart, so a flood of new IPs that fills `memory` and clears it can't
// clear the ceilings too.
const ceilings = new MemoryWindows(100);
// Each IP's daily count (resets), checked before Firestore like `memory`.
const days = new MemoryDays();

/**
 * A ceiling for each route across all IPs, per server instance (version 1.3.1,
 * security audit run 4 lead 3). The per-IP limits write to Firestore on every
 * allowed try, so many IPs together could use up the free plan's 20,000 writes
 * a day and take the whole site down until midnight Pacific. Past this, the
 * route answers "too many" for everyone on that instance until the hour moves
 * on, without touching Firestore.
 *
 * The trade-off, accepted on purpose: someone pacing tries from a few IPs can
 * fill it and pause username login or resets for up to an hour (email login
 * goes straight to Firebase and keeps working), instead of using up the quota
 * the whole site needs. The site's real use is a few tries a day.
 *
 * It's per instance, not site-wide: 80 an hour is about 1,920 tries a day per
 * route per instance, so about 3,840 limiter writes a day for both routes
 * (reset adds a few for known accounts, at most 100 a day for the daily cap).
 * Five instances running all day stay under the free plan's 20,000 writes.
 * Vercel's dashboard on the Hobby plan doesn't show instance counts, so the
 * number was set low enough not to depend on them (security audit run 5).
 * With it, one IP pacing 10 tries a minute fills the login ceiling in 8 minutes.
 */
export const ROUTE_CEILING_PER_HOUR = 80;
const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/**
 * Counts one try in `field` of `ref`; false if `max` tries were already made
 * in the last `windowMs` (and then nothing is counted).
 */
export async function takeHitIn(ref: DocumentReference, field: string, max: number, windowMs: number) {
  return adminDb.runTransaction(async (transaction) => {
    const now = Date.now();
    const result = takeHit((await transaction.get(ref)).get(field), now, max, windowMs);
    if (result.allowed) {
      transaction.set(ref, { [field]: result.hits, expiresAt: new Date(now + windowMs) }, { merge: true });
    }
    return result.allowed;
  });
}

/**
 * Whether this request goes over `max` per `windowMs` (a minute by default)
 * from its IP for the route called `name`, or, with `dailyMax`, over that many
 * a Pacific day from its IP (version 1.4.2, for resets). The IP is stored only
 * as a keyed hash.
 *
 * The daily count is kept in the same document as the window, written in the
 * same transaction, so it costs no extra Firestore write.
 */
export async function isRateLimited(
  request: Request,
  name: string,
  max: number,
  windowMs = 60_000,
  dailyMax?: number
) {
  // Keyed with a server-only secret, so the stored hash can't be turned back
  // into an IP by trying every address.
  const secret = process.env.FIREBASE_SERVICE_ACCOUNT_KEY ?? "local";
  const ip = createHmac("sha256", secret).update(clientIp(request)).digest("hex").slice(0, 32);
  const key = `${name}:${ip}`;
  const now = Date.now();
  // All are checked before any counts (`routeAllows`): a try refused by one
  // costs nothing in the others.
  const limit = { max, windowMs };
  if (dailyMax !== undefined && !days.allows(key, now, dailyMax)) return true;
  if (!routeAllows(memory, ceilings, name, ip, now, limit, { max: ROUTE_CEILING_PER_HOUR, windowMs: HOUR })) return true;
  if (dailyMax !== undefined) days.take(key, now, dailyMax);
  const ref = adminDb.collection("rateLimits").doc(key);
  try {
    if (dailyMax === undefined) return !(await takeHitIn(ref, "hits", max, windowMs));
    return !(await adminDb.runTransaction(async (transaction) => {
      const result = takeHitAndDay((await transaction.get(ref)).data(), Date.now(), limit, dailyMax);
      if (result.allowed) {
        const { hits, day, count } = result;
        // Kept a day past the last try, so the TTL can't clear today's count early.
        transaction.set(ref, { hits, day, count, expiresAt: new Date(Date.now() + DAY) });
      }
      return result.allowed;
    }));
  } catch (error) {
    // Many tries at once on one document can make the transaction give up
    // (ABORTED, code 10): that's a flood, so answer "too many" rather than 500.
    if ((error as { code?: unknown }).code === 10) return true;
    throw error;
  }
}

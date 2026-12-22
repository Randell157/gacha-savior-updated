// The words and small rules of offline mode (Phase 11 step 9, .mockups/offline.html).
// No React and no @/ imports, so Node's test runner can load it.
import type { Connection } from "./connection.ts";

/** Under each group of controls that can't be used offline. */
export const OFFLINE_REASON = "Offline — needs a connection.";
export const OFFLINE_FAVORITE = "Offline — favorites need a connection.";
export const OFFLINE_SAVINGS = "Offline — you can still try numbers, but changes here won't be saved.";
/** The connection dropped while something was being typed. */
export const OFFLINE_TYPING =
  "Offline — your text stays here until you reconnect, as long as you keep this page open.";
/** The connection dropped after a save was sent. Firestore keeps it and sends it again. */
export const NOT_CONFIRMED = "Not confirmed yet. It will finish when you're back online.";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Dec 18", with the year when it isn't this one. */
export function uploadDay(date: Date, now: Date): string {
  const day = `${MONTHS[date.getMonth()]} ${date.getDate()}`;
  return date.getFullYear() === now.getFullYear() ? day : `${day}, ${date.getFullYear()}`;
}

/** The pages that are one form, and what the banner says can't be done there. */
const FORMS: Record<string, string> = {
  "/login": "logging in",
  "/create-account": "creating an account",
  "/forgot-password": "resetting your password",
};

export interface BannerSituation {
  connection: Connection;
  path: string;
  signedIn: boolean;
  /** The account has no username yet, so every signed-in page shows "Finish setting up" */
  finishingSignup: boolean;
  /** The account or its data is still being read, so what to say isn't known yet */
  loading: boolean;
  uploadedAt: Date | null;
  now: Date;
}

/** The banner's words, `lead` in bold, or null for no banner. */
export function bannerText(s: BannerSituation): { lead: string; rest: string } | null {
  if (s.connection === "online") return null;
  if (s.connection === "back") return { lead: "You're back online.", rest: "" };
  if (s.loading) return null;
  const say = (rest: string) => ({ lead: "You're offline", rest: ` — ${rest}` });
  if (FORMS[s.path]) return say(`${FORMS[s.path]} needs a connection.`);
  if (s.finishingSignup) return say("finishing sign-up needs a connection.");
  if (s.path === "/offline") return say("edits and uploads need a connection.");
  if (!s.signedIn) return say("pages you've already visited still open.");
  // Someone else's public page doesn't show your upload.
  if (!s.uploadedAt || s.path.startsWith("/u/")) return say("edits and uploads need a connection.");
  return say(`showing your ${uploadDay(s.uploadedAt, s.now)} upload. Edits and uploads need a connection.`);
}

/**
 * The page /offline was shown instead of, from its `?from=`. Only a page of this
 * site: anything else (another address, //evil.example, javascript:) becomes "/".
 */
export function returnPath(search: string, origin: string): string {
  const from = new URLSearchParams(search).get("from");
  if (!from?.startsWith("/")) return "/";
  try {
    const url = new URL(from, origin);
    if (url.origin !== origin || url.pathname === "/offline") return "/";
    // "/..//evil.example" is this site's address, but its path alone, "//evil.example", is another site's.
    if (url.pathname.startsWith("//")) return "/";
    return url.pathname + url.search;
  } catch {
    return "/";
  }
}

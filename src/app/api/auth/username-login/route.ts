import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { adminAuth } from "@/lib/firebaseAdminAuth";
import { callAuthRest, loginEmail, siteOrigin } from "@/lib/firebaseAuthRest";
import { isRateLimited } from "@/lib/rateLimit";
import { usernameFrom } from "@/lib/usernames";

// Logs in with a username. The server looks up the account's email, checks
// the password with Firebase, and only then sends back a one-time sign-in
// token. The email never leaves the server, so a username can't be used to
// find out someone's email.
//
// Every failed login waits until about 1 second after the request started
// (version 1.4.2), so an unknown name, a wrong password and an account with no
// email take the same time, and the reply's timing doesn't say which names
// exist. A correct login isn't held back, and the rate-limit, account-lock and
// server-error replies aren't padded.

const INVALID = "That email, username or password isn't right. Check them and try again.";
// Firebase's answers for a wrong password or a missing or disabled account.
const BAD_CREDENTIALS = new Set([
  "INVALID_LOGIN_CREDENTIALS",
  "INVALID_PASSWORD",
  "EMAIL_NOT_FOUND",
  "USER_DISABLED",
  "INVALID_EMAIL",
]);

const FAILED_LOGIN_MS = 1_000;
/** The "isn't right" reply, sent no sooner than FAILED_LOGIN_MS after `started`. */
async function invalid(started: number) {
  const wait = started + FAILED_LOGIN_MS - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  return NextResponse.json({ error: INVALID }, { status: 401 });
}
// This route's own limits (src/lib/rateLimit.ts). With the route's ceiling
// full the pause can last up to an hour; logging in with an email skips it.
const tooMany = () =>
  NextResponse.json(
    { error: "Too many login attempts right now. Try again later, or log in with your email." },
    { status: 429 }
  );
// Firebase's own lock on one account after failed tries, which email login
// shares, so it doesn't point there. (A 429 already differed from an unknown
// name's 401 before 1.3.1, so the wording tells a stranger nothing new.)
const accountLocked = () =>
  NextResponse.json(
    { error: "Too many tries for this account. Wait a while, or reset your password." },
    { status: 429 }
  );

export async function POST(request: Request) {
  const started = Date.now();
  try {
    // 10 a minute per IP, shared by every server instance (src/lib/rateLimit.ts).
    if (await isRateLimited(request, "login", 10)) return tooMany();

    const body = await request.json().catch(() => null);
    const username = usernameFrom(body);
    const password = typeof body?.password === "string" ? body.password : "";
    if (!username || !password || password.length > 4096) return invalid(started);

    // Usernames are stored lowercase, so any capitalization matches.
    const claim = await adminDb.collection("usernames").doc(username.toLowerCase()).get();
    const uid = claim.get("uid");
    if (typeof uid !== "string") return invalid(started);
    // The login's own email, not the profile's copy, which the user can edit.
    const email = await loginEmail(uid);
    if (!email) return invalid(started);

    const result = await callAuthRest(
      "signInWithPassword",
      { email, password, returnSecureToken: false },
      siteOrigin(request)
    );
    if (!result.ok) {
      if (result.message.startsWith("TOO_MANY_ATTEMPTS")) return accountLocked();
      if (BAD_CREDENTIALS.has(result.message.split(" ")[0])) return invalid(started);
      throw new Error(`Password check failed: ${result.message}`);
    }
    if (result.data.localId !== uid) return invalid(started);

    return NextResponse.json({ token: await adminAuth.createCustomToken(uid) });
  } catch (error) {
    console.error("Username login failed:", error);
    return NextResponse.json(
      { error: "Couldn't log in right now. Please try again." },
      { status: 500 }
    );
  }
}

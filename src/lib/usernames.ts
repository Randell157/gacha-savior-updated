// The rules every username follows, shared by sign-up, the rename route and
// the signed-out auth routes. Usernames are Firestore document IDs ("/" isn't
// allowed in one, nor "." or ".."), and login reads anything with an "@" as an
// email.

export const MAX_USERNAME_LENGTH = 64;

export const USERNAME_INVALID = 'Usernames can\'t be empty or contain "/" or "@".';
export const USERNAME_TOO_LONG = `Usernames can be at most ${MAX_USERNAME_LENGTH} characters.`;

export const USERNAME_RESERVED = "Usernames can't both start and end with two underscores.";
/** Document IDs Firestore keeps for itself. */
const RESERVED_DOC_ID = /^__.*__$/;

/** What's wrong with a (trimmed) username, or null if it's fine. */
export function usernameProblem(username: string): string | null {
  if (!username || /[/@]/.test(username) || username === "." || username === "..") return USERNAME_INVALID;
  if (RESERVED_DOC_ID.test(username)) return USERNAME_RESERVED;
  if (username.length > MAX_USERNAME_LENGTH) return USERNAME_TOO_LONG;
  return null;
}

export const USERNAME_CAPITALS = "Usernames can't have capital letters outside A to Z. Use the lowercase letter.";

/**
 * Whether a name has capitals the security rules can't lowercase: their
 * `lower()` changes only A to Z, so "É" never matches a claim stored as "é".
 * Sign-up's rule refuses such names; renaming must too, or the rules would
 * refuse the account's public profile and every save that updates it. Kept out
 * of `usernameProblem` so an account that already has one can still log in.
 */
export function hasUnmatchableCapitals(username: string): boolean {
  const others = username.replace(/[A-Z]/g, "");
  return others !== others.toLowerCase();
}

/** The username from a request body, or "" if it can't be a username. */
export function usernameFrom(body: unknown) {
  const raw = (body as { username?: unknown } | null)?.username;
  const username = typeof raw === "string" ? raw.trim() : "";
  return usernameProblem(username) ? "" : username;
}

/** The email from a request body, or "" if it doesn't look like one. */
export function emailFrom(body: unknown) {
  const raw = (body as { email?: unknown } | null)?.email;
  const email = typeof raw === "string" ? raw.trim() : "";
  // 320 is the longest an address can be; Firebase checks the rest.
  return email.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
}

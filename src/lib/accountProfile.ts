import type { User } from "firebase/auth";
import { doc, runTransaction } from "firebase/firestore";
import { db } from "@/lib/firebase";

/** The username is claimed by another account. */
export class UsernameTakenError extends Error {}

/**
 * Sign-up's second step: claims the username and creates the profile together,
 * for an account that has no profile yet. Create account runs it right after
 * making the login, and the "Finish setting up" page (`FinishSignup`) runs it
 * again when that was cut off (the tab closed in between). The transaction
 * fails if someone already has the name, so a claim can't be overwritten, and
 * the rules allow the claim only together with a new profile of that name.
 * The claim is stored lowercase so "Zach" and "zach" count as the same name;
 * the profile keeps it as typed, for display. `username` is already trimmed and
 * checked with `usernameProblem`.
 */
export async function claimProfile(user: User, username: string, createdAt = new Date()) {
  await runTransaction(db, async (transaction) => {
    const usernameRef = doc(db, "usernames", username.toLowerCase());
    if ((await transaction.get(usernameRef)).exists()) {
      throw new UsernameTakenError();
    }
    transaction.set(usernameRef, { uid: user.uid });
    transaction.set(doc(db, "users", user.uid), {
      username,
      email: user.email ?? "",
      createdAt: createdAt.toISOString(),
    });
  });
}

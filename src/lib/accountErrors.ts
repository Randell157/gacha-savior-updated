import { FirebaseError } from "firebase/app";

/** What the player can do about a Firestore failure; the details go to the console. */
export function describeError(error: unknown) {
  if (error instanceof FirebaseError && error.code === "permission-denied") {
    return "Log out, log back in, and try again.";
  }
  return "Check your connection and try again.";
}

/** Firebase's answers to a wrong or throttled password, where one confirms a rename or deleting the account. */
export const PASSWORD_ERRORS: Record<string, string> = {
  "auth/invalid-credential": "That password isn't right.",
  "auth/wrong-password": "That password isn't right.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
};

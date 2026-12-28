"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword, deleteUser } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth } from "@/lib/firebase";
import { startSession } from "@/lib/endSession";
import { claimProfile, UsernameTakenError } from "@/lib/accountProfile";
import { usernameProblem } from "@/lib/usernames";
import { CenteredPage } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import AuthField from "@/components/AuthField";
import OfflineNote from "@/components/OfflineNote";
import { useOfflineLock } from "@/hooks/useOfflineLock";

/** Messages for the sign-up failures people can fix themselves. */
const SIGN_UP_ERRORS: Record<string, string> = {
  "auth/email-already-in-use": "That email already has an account. Log in instead.",
  "auth/invalid-email": "That email address doesn't look right. Check it and try again.",
  "auth/weak-password": "Choose a password with at least 6 characters.",
};

export default function CreateAccountPage() {
  //Input States
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const lock = useOfflineLock();

  //Form submission when button is clicked
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.offline) return;
    setIsLoading(true);
    setError("");

    //Validating password
    if (password !== confirmPassword) {
      setError("The passwords don't match.");
      setIsLoading(false);
      return;
    }

    // Usernames are Firestore document IDs, and login treats anything with
    // an "@" as an email (the rules are in src/lib/usernames.ts).
    const trimmedUsername = username.trim();
    const usernameError = usernameProblem(trimmedUsername);
    if (usernameError) {
      setError(usernameError);
      setIsLoading(false);
      return;
    }

    try {
      // Creating a new user account in Firebase
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;

      // Claim the username and store the profile together (src/lib/accountProfile.ts).
      try {
        await claimProfile(user, trimmedUsername);
      } catch (claimError) {
        // Don't leave behind a login with no username or profile.
        await deleteUser(user).catch((deleteError) =>
          console.error("Couldn't remove incomplete account:", deleteError)
        );
        throw claimError;
      }

      //Redirect to dashboard
      if (!(await startSession("/dashboard"))) router.push("/dashboard");
    } catch (error) {
      setError(
        error instanceof UsernameTakenError
          ? "That username is already taken. Try another."
          : (error instanceof FirebaseError && SIGN_UP_ERRORS[error.code]) ||
              "Couldn't create your account. Please try again."
      );
      console.error("Account creation failed:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <CenteredPage>
      <div className="frame w-full max-w-md px-6 py-8 sm:px-8">
        <h1 className="font-display text-[1.75rem] font-semibold tracking-[0.03em] text-center mb-6">
          Create account
        </h1>
        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <AuthField
              id="username"
              label="Username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={setUsername}
              lock={lock}
            />
            <AuthField
              id="email"
              label="Email address"
              type="email"
              autoComplete="email"
              value={email}
              onChange={setEmail}
              lock={lock}
            />
            <AuthField
              id="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={setPassword}
              lock={lock}
            />
            <AuthField
              id="confirm-password"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              lock={lock}
            />
          </div>
          {error && (
            <p role="alert" className="text-danger-text text-sm text-center">{error}</p>
          )}
          <Button type="submit" className="w-full" disabled={isLoading && !lock.offline} {...lock.control}>
            {isLoading && !lock.offline ? "Creating account…" : "Create account"}
          </Button>
          <OfflineNote lock={lock} className="!mt-3" />
          <p className="!mt-3 text-center text-xs leading-relaxed text-muted-foreground">
            By creating an account, you agree to the{" "}
            <Link
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-gold underline underline-offset-2"
            >
              Terms
              <span className="sr-only"> (opens in a new tab)</span>
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap font-semibold text-gold underline underline-offset-2"
            >
              Privacy Policy
              <span className="sr-only"> (opens in a new tab)</span>
            </Link>
            .
          </p>
        </form>
        <p className="text-sm text-center text-ink-2 pt-6">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-bold text-gold underline-offset-2 hover:underline"
          >
            Log in here
          </Link>
        </p>
      </div>
    </CenteredPage>
  );
}

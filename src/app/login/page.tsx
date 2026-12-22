"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithCustomToken, signInWithEmailAndPassword } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth } from "@/lib/firebase";
import { startSession } from "@/lib/endSession";
import { useAuth } from "@/contexts/AuthContext";
import { CenteredPage } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import OfflineNote from "@/components/OfflineNote";
import { useOfflineLock } from "@/hooks/useOfflineLock";

/** A login failure whose message is safe to show as-is. */
class LoginError extends Error {}

// One message for every wrong-credentials case, so it doesn't reveal which
// part was wrong.
const BAD_CREDENTIALS =
  "That email, username or password isn't right. Check them and try again.";
const LOGIN_FAILED = "Couldn't log in right now. Please try again.";
const BAD_CREDENTIAL_CODES = new Set([
  "auth/invalid-credential",
  "auth/wrong-password",
  "auth/user-not-found",
  "auth/invalid-email",
]);

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const lock = useOfflineLock();
  const { user, loading } = useAuth();

  const handleRedirect = useCallback(() => {
    if (!loading && user) {
      void startSession("/dashboard").then((loads) => {
        if (!loads) router.push("/dashboard");
      });
    }
  }, [user, loading, router]);

  useEffect(() => {
    handleRedirect();
  }, [handleRedirect]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.offline) return;
    setIsLoading(true);
    setError("");

    try {
      const typed = identifier.trim();
      if (typed.includes("@")) {
        await signInWithEmailAndPassword(auth, typed, password);
      } else {
        // A username: the server checks the password against the account's
        // email and sends back a sign-in token, so the email stays private.
        const response = await fetch("/api/auth/username-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: typed, password }),
        });
        const result = await response.json().catch(() => ({}));
        if (response.status === 401) {
          throw new LoginError(BAD_CREDENTIALS);
        }
        if (!response.ok || typeof result.token !== "string") {
          throw new LoginError(result.error ?? LOGIN_FAILED);
        }
        await signInWithCustomToken(auth, result.token);
      }
      if (!(await startSession("/dashboard"))) router.push("/dashboard");
    } catch (error) {
      setError(
        error instanceof LoginError
          ? error.message
          : error instanceof FirebaseError && BAD_CREDENTIAL_CODES.has(error.code)
            ? BAD_CREDENTIALS
            : LOGIN_FAILED
      );
      console.error("Login failed:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // `user` is null on the server and until Firebase restores the session, so
  // the server and first client render match.
  if (user) {
    return null;
  }

  return (
    <CenteredPage>
      <div className="frame w-full max-w-md px-6 py-8 sm:px-8">
        <h1 className="font-display text-[1.75rem] font-semibold tracking-[0.03em] text-center mb-6">
          Log in
        </h1>
        {/* The fields have no `name`, so a submit before the JavaScript loads can't put them in the address. */}
        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label htmlFor="identifier" className="mb-1.5 block text-sm font-semibold">
                Email or username
              </label>
              <Input
                id="identifier"
                type="text"
                autoComplete="username"
                required
                placeholder="Email or username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                {...lock.field}
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold">
                Password
              </label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                {...lock.field}
              />
              <div className="-mb-3 flex justify-end">
                <Link
                  href="/forgot-password"
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-gold underline-offset-2 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            </div>
          </div>
          {error && (
            <p role="alert" className="text-danger-text text-sm text-center">{error}</p>
          )}
          <Button type="submit" className="w-full" disabled={isLoading && !lock.offline} {...lock.control}>
            {isLoading && !lock.offline ? "Logging in..." : "Log in"}
          </Button>
          <OfflineNote lock={lock} className="!mt-3" />
        </form>
        <p className="text-sm text-center text-ink-2 pt-6">
          Don&apos;t have an account?{" "}
          <Link
            href="/create-account"
            className="font-bold text-gold underline-offset-2 hover:underline"
          >
            Create one here
          </Link>
        </p>
      </div>
    </CenteredPage>
  );
}

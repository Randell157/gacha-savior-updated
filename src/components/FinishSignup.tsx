"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut, type User } from "firebase/auth";
import { doc, getDocFromServer } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { setSignedInCookie } from "@/lib/signedInCookie";
import { claimProfile, UsernameTakenError } from "@/lib/accountProfile";
import { usernameProblem } from "@/lib/usernames";
import { clearRememberedTabState } from "@/hooks/useRememberedState";
import { CenteredPage } from "@/components/PageShell";
import PageSkeleton, { type SkeletonKind } from "@/components/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Shown by RequireAuth in place of a signed-in page when the account has no
 * profile: sign-up was cut off between making the login and saving the
 * username (the tab closed in between). Saving a username here runs sign-up's
 * second step (`claimProfile`), and the page then appears on its own, as the
 * profile listener sees it. Pick A from `.mockups/finish-signup.html`.
 */
export default function FinishSignup({ user, skeleton }: { user: User; skeleton?: SkeletonKind }) {
  // Right after a normal sign-up, the listener can still report no profile for a
  // moment, so ask the server before showing the form.
  const [checked, setChecked] = useState<"checking" | "missing" | "exists" | "unreachable">("checking");
  // Bumped by Try again, to ask the server once more.
  const [attempt, setAttempt] = useState(0);
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  useEffect(() => {
    let current = true;
    getDocFromServer(doc(db, "users", user.uid))
      .then((snapshot) => current && setChecked(snapshot.exists() ? "exists" : "missing"))
      // Offline or a flaky connection: say so rather than guess the sign-up stopped.
      .catch(() => current && setChecked("unreachable"));
    return () => {
      current = false;
    };
  }, [user.uid, attempt]);

  if (checked === "unreachable") {
    return (
      <CenteredPage>
        <div className="frame w-full max-w-md px-6 py-8 text-center sm:px-8">
          <h1 className="mb-2.5 font-display text-[1.75rem] font-semibold tracking-[0.03em]">Can&apos;t reach the server</h1>
          <p className="mb-6 text-sm text-ink-2">Couldn&apos;t check your account. Check your connection and try again.</p>
          <Button
            type="button"
            className="w-full"
            onClick={() => {
              setChecked("checking");
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        </div>
      </CenteredPage>
    );
  }
  if (checked !== "missing") return <PageSkeleton kind={skeleton} />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const trimmed = username.trim();
    const problem = usernameProblem(trimmed);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    try {
      // The login's own creation time, so Profile's Joined is the real day.
      const created = user.metadata.creationTime ? new Date(user.metadata.creationTime) : new Date();
      await claimProfile(user, trimmed, Number.isNaN(created.getTime()) ? new Date() : created);
      // The profile listener now sees the profile, and RequireAuth shows the page.
    } catch (claimError) {
      setError(
        claimError instanceof UsernameTakenError
          ? "That username is already taken. Please choose another."
          : "Couldn't finish setting up your account. Please try again."
      );
      if (!(claimError instanceof UsernameTakenError)) console.error("Finishing sign-up failed:", claimError);
      setSaving(false);
    }
  };

  const logOut = async () => {
    try {
      await signOut(auth);
      setSignedInCookie(false);
      clearRememberedTabState();
      router.push("/login");
    } catch (logOutError) {
      console.error("Failed to log out", logOutError);
    }
  };

  return (
    <CenteredPage>
      <div className="frame w-full max-w-md px-6 py-8 sm:px-8">
        <h1 className="mb-2.5 text-center font-display text-[1.75rem] font-semibold tracking-[0.03em]">
          Finish setting up
        </h1>
        <p className="mb-6 text-center text-sm text-ink-2">
          Your sign-up stopped before your username was saved. Pick one to finish, and the rest of the site opens up.
        </p>
        <form className="space-y-6" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="finish-username" className="mb-1.5 block text-sm font-semibold">
              Username
            </label>
            <Input
              id="finish-username"
              type="text"
              autoComplete="username"
              required
              placeholder="Username"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "finish-username-hint finish-username-error" : "finish-username-hint"}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <p id="finish-username-hint" className="mt-1.5 text-xs text-muted-foreground">
              You can log in with it, and change it later on Profile.
            </p>
          </div>
          {error && (
            <p id="finish-username-error" role="alert" className="text-center text-sm text-danger-text">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? "Saving..." : "Finish setting up"}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Not you?{" "}
          <button
            type="button"
            onClick={logOut}
            className="rounded-sm font-bold text-gold underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Log out
          </button>
        </p>
      </div>
    </CenteredPage>
  );
}

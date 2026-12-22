"use client";

import { useRef, useState } from "react";
import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { FirebaseError } from "firebase/app";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import OfflineNote from "@/components/OfflineNote";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useOfflineLock, type OfflineLock } from "@/hooks/useOfflineLock";
import { OFFLINE_TYPING } from "@/lib/offline";

const FAILED = "Couldn't change your username. Please try again.";

// Firebase's answers to a wrong or throttled password, as Delete account words them.
const PASSWORD_ERRORS: Record<string, string> = {
  "auth/invalid-credential": "That password isn't right.",
  "auth/wrong-password": "That password isn't right.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
};

/** Profile's Username row: the name and a Change link that opens the form. */
export default function ChangeUsername({ lock }: { lock: OfflineLock }) {
  // The open form has its own line: what's typed stays, and only saving waits.
  const formLock = useOfflineLock();
  const { username, publicProfile } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [next, setNext] = useState("");
  const [password, setPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [changed, setChanged] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formLock.offline) return;
    const user = auth.currentUser;
    if (!user?.email) {
      setError("Log out, log back in, and try again.");
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      // A recent sign-in, so a browser left signed in isn't enough to rename
      // the account; the route refuses tokens from older sign-ins (1.3.1).
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
      const token = await user.getIdToken(true);
      const response = await fetch("/api/account/username", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ username: next }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        setError(result.error ?? FAILED);
        // Mostly a name that's taken or not allowed; focus fell to the page.
        nameInput.current?.focus();
        return;
      }
      // The new name reaches the page through AuthContext's listener.
      setNext("");
      setPassword("");
      setIsOpen(false);
      setChanged(true);
      // The button that had focus just went away with the form.
      toggle.current?.focus();
    } catch (error) {
      const known = error instanceof FirebaseError ? PASSWORD_ERRORS[error.code] : undefined;
      setError(known ?? FAILED);
      if (known) {
        // The button was disabled while saving, so focus fell to the page.
        setPassword("");
        passwordInput.current?.focus();
      } else {
        console.error("Changing username failed:", error);
        nameInput.current?.focus();
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <span className="flex flex-wrap items-baseline gap-x-4">
        <span className="min-w-0 break-all">{username ?? "—"}</span>
        {/* The negative margin keeps a 44 px tap area without making the row taller. */}
        <button
          ref={toggle}
          type="button"
          aria-expanded={isOpen}
          aria-label={isOpen ? "Cancel changing username" : "Change username"}
          onClick={() => {
            setNext("");
            setPassword("");
            setError("");
            setChanged(false);
            setIsOpen((open) => !open);
          }}
          {...(isOpen ? {} : lock.link)}
          className="-my-3 inline-flex min-h-11 items-center rounded-sm font-bold text-gold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isOpen ? "Cancel" : "Change"}
        </button>
      </span>
      {changed && (
        <p role="status" className="fade-up mt-2 font-semibold text-gold">
          Your username was changed.
        </p>
      )}
      {isOpen && (
        <form className="mt-3 max-w-sm space-y-3" onSubmit={handleSubmit}>
          <p className="text-ink-2">
            Your old name becomes free for anyone else right away.
          </p>
          {publicProfile && (
            <p className="text-ink-2">
              Your public profile moves to the new name, and the old link stops working.
            </p>
          )}
          <div>
            <label htmlFor="new-username" className="sr-only">
              New username
            </label>
            <Input
              ref={nameInput}
              id="new-username"
              type="text"
              // Not "username": beside a current-password field, password
              // managers would fill in the old name and offer to update the login.
              autoComplete="off"
              required
              autoFocus
              placeholder="New username"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="rename-password" className="sr-only">
              Current password
            </label>
            <Input
              ref={passwordInput}
              id="rename-password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Current password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-danger-text">
              {error}
            </p>
          )}
          <Button type="submit" disabled={isSaving && !formLock.offline} {...formLock.control}>
            {isSaving && !formLock.offline ? "Saving..." : "Save username"}
          </Button>
          <OfflineNote lock={formLock}>{OFFLINE_TYPING}</OfflineNote>
        </form>
      )}
    </>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { CenteredPage } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import OfflineNote from "@/components/OfflineNote";
import { useOfflineLock } from "@/hooks/useOfflineLock";

/** A failure whose message is safe to show as-is. */
class ResetError extends Error {}

const SEND_FAILED = "Couldn't send the link right now. Please try again.";

/**
 * Asks the server to email a reset link to an email's or a username's account.
 * Both go through the server so the free plan's daily email quota can be
 * counted. It never sends an email address back, and answers the same for
 * unknown accounts.
 */
async function sendReset(identifier: string) {
  const response = await fetch("/api/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(identifier.includes("@") ? { email: identifier } : { username: identifier }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new ResetError(result.error ?? SEND_FAILED);
  }
}

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [isSending, setIsSending] = useState(false);
  // Which way the link was asked for, once it's sent.
  const [sent, setSent] = useState<"email" | "username" | null>(null);
  const [error, setError] = useState("");
  const sentMessage = useRef<HTMLParagraphElement>(null);
  const router = useRouter();
  const lock = useOfflineLock();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) router.push("/dashboard");
  }, [user, loading, router]);

  // The button that had focus is gone once the link is sent.
  useEffect(() => {
    if (sent) sentMessage.current?.focus();
  }, [sent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lock.offline) return;
    setIsSending(true);
    setError("");

    try {
      const typed = identifier.trim();
      await sendReset(typed);
      setSent(typed.includes("@") ? "email" : "username");
    } catch (error) {
      setError(error instanceof ResetError ? error.message : SEND_FAILED);
      console.error("Password reset failed:", error);
    } finally {
      setIsSending(false);
    }
  };

  if (user) {
    return null;
  }

  return (
    <CenteredPage>
      <div className="frame w-full max-w-md px-6 py-8 sm:px-8">
        <h1 className="font-display text-[1.75rem] font-semibold tracking-[0.03em] text-center mb-2">
          Reset your password
        </h1>
        <p className="text-sm text-center text-ink-2 mb-6">
          Enter your email or username, and we&apos;ll email you a link to set a new password.
        </p>
        {sent ? (
          <p
            ref={sentMessage}
            tabIndex={-1}
            role="status"
            className="fade-up border border-line bg-accent p-3 text-sm text-foreground outline-none"
          >
            If that account exists, a link is on its way. Check your spam folder if you don&apos;t see it in
            a few minutes.
            {sent === "username" && " If nothing arrives, try again with your email address."}
          </p>
        ) : (
          <form className="space-y-6" onSubmit={handleSubmit}>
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
            {error && (
              <p role="alert" className="text-danger-text text-sm text-center">{error}</p>
            )}
            <Button type="submit" className="w-full" disabled={isSending && !lock.offline} {...lock.control}>
              {isSending && !lock.offline ? "Sending..." : "Send reset link"}
            </Button>
            <OfflineNote lock={lock} className="!mt-3" />
          </form>
        )}
        <p className="text-sm text-center text-ink-2 pt-6">
          <Link
            href="/login"
            className="font-bold text-gold underline-offset-2 hover:underline"
          >
            Back to log in
          </Link>
        </p>
      </div>
    </CenteredPage>
  );
}

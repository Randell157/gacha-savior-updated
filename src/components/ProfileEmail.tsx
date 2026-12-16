"use client";

import { useState } from "react";
import { maskEmail } from "@/lib/maskEmail";

/**
 * Profile's Email row: hidden as `t•••••@gmail.com` on every load, with a Show / Hide button
 * (Phase 10 step 9, pick A from `.mockups/profile-email.html`). While hidden, the full address
 * isn't in the page at all, so it can't be read off a shared or streamed screen.
 */
export default function ProfileEmail({ email }: { email: string | null | undefined }) {
  const [shown, setShown] = useState(false);
  if (!email) return <>{maskEmail(email)}</>;
  return (
    <span className="flex flex-wrap items-baseline gap-x-4">
      {shown ? (
        <span className="min-w-0 break-words">{email}</span>
      ) : (
        <span className="min-w-0 break-words">
          {/* The dots read as "bullet" five times, so screen readers hear "Hidden" instead. */}
          <span aria-hidden="true" className="tracking-[0.04em]">
            {maskEmail(email)}
          </span>
          <span className="sr-only">Hidden</span>
        </span>
      )}
      {/* The negative margin keeps a 44 px tap area without making the row taller, as on Change. */}
      <button
        type="button"
        aria-label={shown ? "Hide email" : "Show email"}
        onClick={() => setShown((s) => !s)}
        className="-my-3 inline-flex min-h-11 items-center rounded-sm font-bold text-gold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {shown ? "Hide" : "Show"}
      </button>
    </span>
  );
}

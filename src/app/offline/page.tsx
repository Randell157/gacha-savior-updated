"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { CenteredPage } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { isOffline } from "@/lib/connection";
import { returnPath } from "@/lib/offline";
import { isPageSaved } from "@/lib/savedPages";

/** Long enough to see "Checking…", since with no network the answer comes at once. */
const CHECK_FOR = 500;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks the site itself: the browser only knows whether it's on a network. The service worker leaves HEAD alone. */
async function siteAnswers() {
  try {
    return (await fetch("/manifest.webmanifest", { method: "HEAD", cache: "no-store" })).ok;
  } catch {
    return false;
  }
}

/**
 * Shown by the service worker (public/sw.js) for a page that was never opened,
 * with that page in `?from=` (layout A and icon 1 in `.mockups/offline.html`).
 * It goes there once the connection is back.
 */
export default function OfflinePage() {
  const { user } = useAuth();
  const [dashboardSaved, setDashboardSaved] = useState(false);
  const [answer, setAnswer] = useState("");
  const checking = useRef(false);

  useEffect(() => {
    let current = true;
    void isPageSaved("/dashboard").then((saved) => current && setDashboardSaved(saved));
    return () => {
      current = false;
    };
  }, []);

  const tryAgain = useCallback(async (tries = 1) => {
    if (checking.current) return;
    checking.current = true;
    setAnswer("Checking…");
    let reached = false;
    for (let i = 0; i < tries && !reached; i++) [reached] = await Promise.all([siteAnswers(), wait(CHECK_FOR)]);
    checking.current = false;
    if (reached) window.location.replace(returnPath(window.location.search, window.location.origin));
    else setAnswer("Still offline. Try again in a moment.");
  }, []);

  useEffect(() => {
    // The browser can say "online" a moment before anything answers.
    const onOnline = () => void tryAgain(6);
    window.addEventListener("online", onOnline);
    // It may have come back while this page was still loading, before anyone was listening.
    const already = setTimeout(() => {
      if (!isOffline() && new URLSearchParams(window.location.search).has("from")) void tryAgain();
    }, 0);
    return () => {
      window.removeEventListener("online", onOnline);
      clearTimeout(already);
    };
  }, [tryAgain]);

  return (
    <CenteredPage>
      <div className="frame w-full max-w-[480px] text-center">
        <div aria-hidden="true" className="mx-auto mb-3.5 grid h-14 w-14 place-items-center border border-line bg-muted text-gold">
          <WifiOff className="h-7 w-7" />
        </div>
        <h1 className="mb-2 text-balance font-display text-[1.625rem] font-semibold leading-tight tracking-[0.03em]">
          This page isn&apos;t saved yet
        </h1>
        <p className="mb-4 text-ink-2">Pages you&apos;ve already visited still open with your last-loaded data.</p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Button type="button" className="h-11" onClick={() => void tryAgain()}>
            Try again
          </Button>
          {user && dashboardSaved && (
            <Button asChild variant="outline" className="h-11">
              <Link href="/dashboard">Go to Your games</Link>
            </Button>
          )}
        </div>
        <p role="status" className="mt-2.5 min-h-[21px] text-sm text-ink-2">
          {answer}
        </p>
      </div>
    </CenteredPage>
  );
}

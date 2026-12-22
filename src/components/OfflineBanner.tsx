"use client";

import { usePathname } from "next/navigation";
import { Check, WifiOff } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useConnection } from "@/hooks/useConnection";
import { useGenshinData } from "@/hooks/useGenshinData";
import { bannerText } from "@/lib/offline";

function useBannerText() {
  const connection = useConnection();
  const path = usePathname();
  const { user, profileMissing, loading: authLoading } = useAuth();
  const { lastUploadedAt, loading } = useGenshinData();
  const text = bannerText({
    connection,
    path,
    signedIn: !!user,
    finishingSignup: profileMissing,
    loading: authLoading || loading,
    uploadedAt: lastUploadedAt,
    now: new Date(),
  });
  return { text, back: connection === "back" };
}

/**
 * The strip under the top bar while there's no connection, and for a few seconds
 * after it returns (banner A in `.mockups/offline.html`). It scrolls away with the page.
 */
export default function OfflineBanner() {
  const { text, back } = useBannerText();
  if (!text) return null;
  const Icon = back ? Check : WifiOff;
  return (
    <div data-offline-banner="" className="fade-in border-b border-line bg-muted text-sm leading-snug text-ink-2">
      <div className="mx-auto flex max-w-page items-start gap-2.5 px-4 py-2 sm:px-5 lg:px-[30px]">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
        <span>
          <b>{text.lead}</b>
          {text.rest}
        </span>
      </div>
    </div>
  );
}

/**
 * Reads the banner out. In the root layout rather than the banner, because each
 * page draws its own top bar: a live region has to be on the page before its
 * words, and shouldn't repeat them on every page.
 */
export function OfflineAnnouncer() {
  const { text } = useBannerText();
  return (
    <div role="status" className="sr-only">
      {text && text.lead + text.rest}
    </div>
  );
}

"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import CopyButton from "@/components/CopyButton";
import ToggleSwitch from "@/components/ToggleSwitch";
import { useAuth } from "@/contexts/AuthContext";
import { useGenshinData } from "@/hooks/useGenshinData";
import type { OfflineLock } from "@/hooks/useOfflineLock";
import { NOT_CONFIRMED } from "@/lib/offline";

const TLINK =
  "-my-3 inline-flex min-h-11 items-center gap-1.5 rounded-sm font-bold text-gold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const noopSubscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";

/**
 * Profile's "Public profile" row (pick `a` from `.mockups/public-profile.html`,
 * Phase 11 step 7): switches `publicProfiles/{lowercased username}` on or off
 * immediately, warns beforehand what becomes public, handles saving and failed
 * writes without losing focus, and shows the copyable link while on.
 */
export default function PublicProfileRow({ lock }: { lock: OfflineLock }) {
  const { username, publicProfile } = useAuth();
  const { data, showcases, loading, loadError, setPublicProfile } = useGenshinData();
  const origin = useSyncExternalStore(noopSubscribe, getOrigin, getServerOrigin);
  // Which way it was pressed: `publicProfile` already shows a switch-off before the server has it.
  const [saving, setSaving] = useState<"on" | "off" | null>(null);
  const [error, setError] = useState<"on" | "off" | null>(null);

  const hasUpload = !!data;
  const hasPicks =
    !!data &&
    showcases.some((showcase) =>
      showcase.picks.some((key) => key && data.characters.some((character) => character.key === key))
    );

  const toggle = async (next: boolean) => {
    setError(null);
    setSaving(next ? "on" : "off");
    const ok = await setPublicProfile(next);
    setSaving(null);
    if (!ok) setError(next ? "on" : "off");
  };

  const path = username ? `/u/${encodeURIComponent(username)}` : "";
  const fullUrl = origin && path ? `${origin}${path}` : path;

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <ToggleSwitch
          checked={publicProfile}
          disabled={!loading && !hasUpload && !publicProfile}
          busy={saving !== null || loading}
          lock={lock}
          describedBy="public-profile-desc"
          onChange={toggle}
        >
          Show my showcases on a public page
        </ToggleSwitch>
        {saving && (
          <span role="status" className="text-xs font-semibold text-muted-foreground">
            {/* Switching off waits for the connection. Switching on can't: it fails, and says so below. */}
            {lock.offline && saving === "off" ? NOT_CONFIRMED : "Saving…"}
          </span>
        )}
      </div>
      <p id="public-profile-desc" className="mt-1 max-w-[65ch] text-ink-2">
        Anyone who has the link or knows your username can open it. It shows all your showcases with their titles and
        each character&apos;s build, plus your username, picture and the date it last changed. Nothing else from your
        account is shown.
      </p>
      {!loading && !hasUpload && !publicProfile && loadError && (
        <p className="mt-2 text-danger-text">
          Couldn&apos;t load your upload, so the switch is off for now. Reload to try again.
        </p>
      )}
      {!loading && !hasUpload && !publicProfile && !loadError && (
        <p className="mt-2">
          <Link href="/genshin" className={TLINK}>
            Upload your account
          </Link>{" "}
          first, so there&apos;s something to show.
        </p>
      )}
      {error === "on" && (
        <p role="alert" className="mt-2 text-danger-text">
          Couldn&apos;t switch on your public profile. Check your connection and try again.
        </p>
      )}
      {error === "off" && (
        <p role="alert" className="mt-2 text-danger-text">
          Couldn&apos;t switch it off. Your profile is still public. Check your connection and try again.
        </p>
      )}
      {publicProfile && username && (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="min-w-0 select-all break-all border border-line bg-background px-3 py-2 font-semibold">
              {fullUrl}
            </span>
            <span className="flex items-center gap-4">
              <CopyButton text={fullUrl} label="Copy link" className="h-11 sm:h-10" />
              <Link href={path} className={TLINK}>
                Open
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            </span>
          </div>
          {!hasPicks ? (
            <p className="mt-2 text-ink-2">
              Nobody is in your showcases yet, so the page is empty.{" "}
              <Link href="/genshin" className={TLINK}>
                Pick characters
              </Link>
            </p>
          ) : (
            <p className="mt-2 text-muted-foreground">
              It updates when you upload, change a showcase, or change your picture.
            </p>
          )}
        </>
      )}
    </>
  );
}

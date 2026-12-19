"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CenteredPage, PageFrame } from "@/components/PageShell";
import { AvatarPicture } from "@/components/ProfilePicture";
import { SHOWCASE_TILE_GRID, ShowcaseTabs, ShowcaseTile } from "@/components/ShowcaseStrip";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import type { PublicCharacter } from "@/lib/genshin/publicProfile";
import { totalCritValue } from "@/lib/genshin/showcaseBuild";
import { loadPublicProfile, type PublicProfileLoad } from "@/lib/publicProfileStore";
import { cn, formatCharacterDisplayName, safeDecode } from "@/lib/utils";

const BuildCardFace = dynamic(() => import("@/components/BuildCardFace"), {
  ssr: false,
  loading: () => <div className="h-96 animate-pulse bg-muted motion-reduce:animate-none" />,
});

const TLINK =
  "-my-3 inline-flex min-h-11 items-center gap-1.5 rounded-sm font-bold text-gold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function PublicProfilePage() {
  const params = useParams();
  const raw = typeof params.username === "string" ? params.username : "";
  const target = safeDecode(raw).trim();
  return <PublicProfileContent key={target} target={target} />;
}

function PublicProfileContent({ target }: { target: string }) {
  const { user, username: ownUsername, loading: authLoading } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ attempt: number; result: PublicProfileLoad } | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    let cancelled = false;
    loadPublicProfile(target).then((result) => {
      if (!cancelled) setLoaded({ attempt, result });
    });
    return () => {
      cancelled = true;
    };
  }, [target, attempt]);

  const result = loaded?.attempt === attempt ? loaded.result : null;

  if (!result) {
    return (
      <PageFrame>
        <div
          className="mx-auto w-full max-w-page space-y-6 px-4 pb-12 pt-5 sm:px-5 sm:pt-7 lg:px-[30px]"
          aria-busy="true"
        >
          <h1 className="sr-only">Loading public profile</h1>
          <span className="sr-only">Loading public profile…</span>
          <div className="flex items-center gap-4">
            <Skeleton className="h-14 w-14 shrink-0 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-8 w-44" />
              <Skeleton className="h-4 w-60" />
            </div>
          </div>
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </PageFrame>
    );
  }

  if (result.status === "missing") {
    return (
      <CenteredPage>
        <div className="frame w-full max-w-md px-6 py-8 text-center sm:px-8">
          <span
            aria-hidden="true"
            className="mx-auto mb-5 mt-1 grid h-11 w-11 rotate-45 place-items-center border-[1.5px] border-gold"
          >
            <span className="-rotate-45 font-display text-base font-semibold text-gold">?</span>
          </span>
          <h1 className="font-display text-[1.75rem] font-semibold tracking-[0.03em]">No public profile here</h1>
          <p className="mt-2 text-ink-2">Check the link, or ask the player for their current one.</p>
          <Button asChild className="mt-6">
            <Link href="/">Go home</Link>
          </Button>
        </div>
      </CenteredPage>
    );
  }

  if (result.status === "error") {
    return (
      <CenteredPage>
        <div className="frame w-full max-w-md px-6 py-8 text-center sm:px-8">
          <span
            aria-hidden="true"
            className="mx-auto mb-5 mt-1 grid h-11 w-11 rotate-45 place-items-center border-[1.5px] border-danger-text"
          >
            <span className="-rotate-45 font-display text-base font-semibold text-danger-text">!</span>
          </span>
          <h1 className="font-display text-[1.75rem] font-semibold tracking-[0.03em]">
            Couldn&apos;t load this profile
          </h1>
          <p className="mt-2 text-ink-2">Check your connection and try again.</p>
          <Button type="button" className="mt-6" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </div>
      </CenteredPage>
    );
  }

  const { profile } = result;
  const isOwner =
    !authLoading &&
    !!user &&
    !!ownUsername &&
    ownUsername.toLowerCase() === profile.username.toLowerCase();
  const showInvite = !authLoading && !user;
  const updatedText = profile.updatedAt
    ? profile.updatedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : null;

  const byKey = new Map<string, PublicCharacter>(profile.characters.map((c) => [c.key, c]));
  const tabIndex = Math.min(activeTab, Math.max(0, profile.showcases.length - 1));
  const activeShowcase = profile.showcases[tabIndex];
  const filledSlots = activeShowcase
    ? activeShowcase.picks.flatMap((key, slot) => (key && byKey.has(key) ? [{ key, slot }] : []))
    : [];
  const chosenSlot =
    activeSlot !== null && filledSlots.some((entry) => entry.slot === activeSlot)
      ? activeSlot
      : (filledSlots[0]?.slot ?? null);
  const selectedKey = chosenSlot !== null ? activeShowcase?.picks[chosenSlot] ?? null : null;
  const selectedChar = selectedKey ? byKey.get(selectedKey) ?? null : null;
  const selectedName = selectedChar ? formatCharacterDisplayName(selectedChar.key) : "";

  const announce = (char: PublicCharacter, showcaseTitle: string) => {
    const cv = totalCritValue(char.artifacts);
    setAnnouncement(`Showing ${formatCharacterDisplayName(char.key)}'s build from ${showcaseTitle}, Total CV ${cv}.`);
  };

  const selectTab = (next: number) => {
    setActiveTab(next);
    setActiveSlot(null);
    const sc = profile.showcases[next];
    const firstKey = sc?.picks.find((key) => key && byKey.has(key));
    const char = firstKey ? byKey.get(firstKey) : undefined;
    if (sc && char) announce(char, sc.title);
    else setAnnouncement("");
  };

  const pickerBody = activeShowcase && (
    <>
      <p className="mb-3 text-xs text-muted-foreground">
        Pick a character to view their build below. CV is Crit Value (2 × CRIT Rate + CRIT DMG from artifacts).
      </p>
      <div className={SHOWCASE_TILE_GRID} role="group" aria-label={`${activeShowcase.title}: whose build to show`}>
        {filledSlots.map(({ key, slot }) => {
          const char = byKey.get(key)!;
          return (
            <ShowcaseTile
              key={slot}
              character={char}
              slot={slot}
              pressed={slot === chosenSlot}
              onPress={() => {
                setActiveSlot(slot);
                announce(char, activeShowcase.title);
              }}
              elementColors={profile.showcaseOptions.elementColors}
              travelerElement={profile.travelerElement}
            />
          );
        })}
      </div>
    </>
  );

  return (
    <PageFrame>
      <div className="mx-auto w-full max-w-page space-y-6 px-4 pb-12 pt-5 sm:px-5 sm:pt-7 lg:px-[30px]">
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </p>

        {isOwner && (
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border border-line bg-accent px-4 py-3 text-sm">
            <span className="text-foreground">This is your public profile, as visitors see it.</span>
            <Link href="/genshin" className={TLINK}>
              Edit showcases
            </Link>
            <Link href="/profile" className={TLINK}>
              Profile settings
            </Link>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="flex min-w-0 items-center gap-4">
            <AvatarPicture
              size={56}
              username={profile.username}
              avatar={profile.avatar}
              avatarImage={profile.avatarImage}
            />
            <div className="min-w-0">
              <h1 className="break-words font-display text-[1.75rem] font-semibold leading-tight tracking-[0.03em] sm:text-title">
                {profile.username}
              </h1>
              <p className="text-sm text-muted-foreground">
                Genshin Impact showcase
                {updatedText && (
                  <>
                    {" · "}
                    <span className="whitespace-nowrap">Updated {updatedText}</span>
                  </>
                )}
              </p>
            </div>
          </div>
          <span aria-hidden="true" className="h-px min-w-10 flex-1 bg-gradient-to-r from-line to-transparent" />
        </div>

        {profile.showcases.length === 0 || !activeShowcase ? (
          <div className="border border-dashed border-input px-6 py-10 text-center">
            {isOwner ? (
              <>
                <p className="font-bold">Nobody is in your showcase yet.</p>
                <p className="mt-1 text-sm text-ink-2">
                  Add characters on your Genshin overview and they&apos;ll show up here.
                </p>
              </>
            ) : (
              <>
                <p className="font-bold">
                  {profile.username} hasn&apos;t added any characters to this showcase yet.
                </p>
                <p className="mt-1 text-sm text-ink-2">Check back once they pick a team to show.</p>
              </>
            )}
          </div>
        ) : (
          <>
            <section aria-label="Showcases" className="border border-line bg-card">
              {profile.showcases.length > 1 ? (
                <>
                  <ShowcaseTabs
                    titles={profile.showcases.map((s) => s.title)}
                    active={tabIndex}
                    onSelect={selectTab}
                  />
                  <div
                    id="showcase-panel"
                    role="tabpanel"
                    aria-labelledby={`showcase-tab-${tabIndex}`}
                    className="p-3 sm:p-6"
                  >
                    {pickerBody}
                  </div>
                </>
              ) : (
                <div className="p-3 sm:p-6">
                  <h2 className="mb-1.5 break-words font-display text-lg font-semibold tracking-[0.03em]">
                    {activeShowcase.title}
                  </h2>
                  {pickerBody}
                </div>
              )}
            </section>

            {selectedChar && (
              <section id="build" aria-label={`${selectedName}'s build`} className={cn("scroll-mt-4")}>
                <BuildCardFace
                  key={selectedChar.key}
                  character={selectedChar}
                  labelLead={selectedName}
                  label={activeShowcase.title}
                  travelerElement={profile.travelerElement}
                  headingLevel={2}
                  framed
                  noLinks
                />
              </section>
            )}
          </>
        )}

        {showInvite && (
          <p className="text-sm text-muted-foreground">
            Made with Gacha Savior, a place to keep your Genshin account organized.{" "}
            <Link href="/features" className={TLINK}>
              See what it does
            </Link>
          </p>
        )}
      </div>
    </PageFrame>
  );
}

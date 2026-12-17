"use client";

import { Fragment, useState } from "react";
import { ChevronDown } from "lucide-react";
import NumberButtons from "@/components/NumberButtons";
import { Skeleton } from "@/components/ui/skeleton";
import { TALENT_KINDS, type BaseStat, type GameText } from "@/lib/genshin/characterExtras";
import { cn } from "@/lib/utils";

const LABEL = "text-xs font-semibold text-muted-foreground";

/** Base stats before gear: a short list under the portrait, a row of tiles, or one line (the character page, under the strip). */
export function BaseStats({
  stats,
  level,
  loading,
  variant,
}: {
  stats: BaseStat[] | null;
  level: number;
  loading: boolean;
  variant: "list" | "tiles" | "inline";
}) {
  if (!loading && !stats) return null;
  if (variant === "inline") {
    if (!stats) return <Skeleton className="h-5 max-w-md" />;
    return (
      <p className="text-sm text-muted-foreground">
        Base stats at Lv. {level}, before gear:{" "}
        {stats.map((stat, i) => (
          <Fragment key={stat.label}>
            {i > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="sr-only">, </span>{" "}
              </>
            )}
            <span className="whitespace-nowrap">
              <span className="font-semibold text-ink-2">{stat.label}</span>{" "}
              <span className="font-semibold tabular-nums text-foreground">{stat.value}</span>
            </span>
          </Fragment>
        ))}
      </p>
    );
  }
  const heading = <p className={cn(LABEL, "mb-1.5")}>Base stats at Lv. {level}, before gear</p>;
  if (variant === "tiles") {
    return (
      <div>
        {heading}
        {stats ? (
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="flex flex-col-reverse justify-end border border-line px-3 py-2"
              >
                <dd className="text-lg font-semibold tabular-nums text-foreground">{stat.value}</dd>
                <dt className="text-xs text-muted-foreground">{stat.label}</dt>
              </div>
            ))}
          </dl>
        ) : (
          <Skeleton className="h-16" />
        )}
      </div>
    );
  }
  return (
    <div>
      {heading}
      {stats ? (
        <dl className="divide-y divide-line/45 text-sm">
          {stats.map((stat) => (
            <div key={stat.label} className="flex justify-between gap-2 py-1">
              <dt className="text-muted-foreground">{stat.label}</dt>
              <dd className="font-semibold tabular-nums text-foreground">{stat.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <Skeleton className="h-28" />
      )}
    </div>
  );
}

/** Game text, whose newer entries mark terms as **bold**. */
export function MarkedText({ text }: { text: string }) {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-foreground">
        {part}
      </strong>
    ) : (
      part
    )
  );
}

/** The description of the talent that's open. */
export function TalentText({ talent, id }: { talent: GameText; id: string }) {
  return (
    <div id={id} className="mt-2 border border-line p-3">
      <p key={talent.name} className="fade-up font-semibold text-foreground">{talent.name}</p>
      <p key={`${talent.name}-text`} className="fade-up mt-1 whitespace-pre-line text-sm text-muted-foreground">
        <MarkedText text={talent.text} />
      </p>
    </div>
  );
}

/** "Normal Attack" and so on, kept on one line with its arrow so the talent names below line up. */
export function TalentKindLabel({
  kind,
  short,
  arrow,
  open,
  className,
}: {
  kind: string;
  /** A shorter name for phones ("Skill" for "Elemental Skill"), where three sit side by side */
  short?: string;
  arrow: boolean;
  open: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-gold",
        className
      )}
    >
      {short ? (
        <>
          <span className="sm:hidden">{short}</span>
          <span className="max-sm:hidden">{kind}</span>
        </>
      ) : (
        kind
      )}
      {arrow && <ChevronDown aria-hidden="true" className={cn("h-3 w-3 shrink-0 transition-transform duration-150 ease-out-strong motion-reduce:transition-none", open && "rotate-180")} />}
    </span>
  );
}

/** Three buttons for a character with no build to show levels for; one press opens that talent's text. */
export function TalentButtons({ talents }: { talents: GameText[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div>
      <p className={cn(LABEL, "mb-1.5")}>Talents</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {talents.map((talent, i) => (
          <button
            key={TALENT_KINDS[i]}
            type="button"
            aria-expanded={open === i}
            aria-controls="quick-view-talent"
            onClick={() => setOpen(open === i ? null : i)}
            className={cn(
              "flex flex-col justify-start border p-2.5 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              open === i ? "border-gold bg-accent" : "border-line bg-background"
            )}
          >
            <TalentKindLabel kind={TALENT_KINDS[i]} arrow open={open === i} />
            <span className="mt-0.5 block text-sm text-ink-2">{talent.name}</span>
          </button>
        ))}
      </div>
      {open !== null ? (
        <TalentText talent={talents[open]} id="quick-view-talent" />
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">Press a talent to read what it does.</p>
      )}
    </div>
  );
}

/**
 * C1 to C6 with the chosen one's effect below. Given `owned` (how many the
 * player has), unlocked ones get a star and it opens on the next to unlock;
 * without it, for a character they don't have, it opens on C1 with no marks.
 */
export function ConstellationPicker({
  constellations,
  loading,
  owned,
  bare = false,
}: {
  constellations: GameText[] | null;
  loading: boolean;
  owned?: number;
  /** Leave out the "Constellations" label, when a heading above already says it */
  bare?: boolean;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  if (loading) return <Skeleton className="h-24" />;
  if (!constellations) return null;
  const hasBuild = owned !== undefined;
  // Opens on the character's own constellation: C0 with none unlocked, C1 with one, and so on.
  const selected = picked ?? (hasBuild ? owned : 1);
  const current = selected > 0 ? constellations[selected - 1] : null;
  const status = !hasBuild ? null : selected <= owned ? "Unlocked" : selected === owned + 1 ? "Next to unlock" : "Locked";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {!bare && <span className={LABEL}>Constellations</span>}
        <NumberButtons
          label="Constellation"
          prefix="C"
          // Owned characters get C0 too: where a character with none unlocked starts.
          start={hasBuild ? 0 : 1}
          count={hasBuild ? 7 : 6}
          selected={selected}
          onSelect={setPicked}
          isMarked={hasBuild ? (n) => n > 0 && n <= owned : undefined}
          markLabel="unlocked"
          markTitle="Unlocked"
          dimUnmarked={hasBuild}
        />
        {hasBuild && <span className="text-sm text-muted-foreground">{owned} of 6 unlocked</span>}
      </div>
      <div aria-live="polite">
        {current === null ? (
          <p className="mt-2 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">C0</span>
            {owned === 0
              ? " · No constellations unlocked yet. Press C1 to C6 to read what each one does."
              : ` · The character without constellations. ${owned} of 6 are unlocked.`}
          </p>
        ) : (
        <>
        <p className="mt-2 text-sm font-semibold text-foreground">
          {current.name}
          {status && (
            <span className="ml-2 whitespace-nowrap rounded bg-accent px-1.5 py-0.5 text-xs text-gold">
              C{selected} · {status}
            </span>
          )}
        </p>
        <p key={current.name} className="fade-up mt-1 max-w-4xl whitespace-pre-line text-sm text-muted-foreground">
          <MarkedText text={current.text} />
        </p>
        </>
        )}
      </div>
    </div>
  );
}

/** Asks for the Traveler's element, which their talents and constellations depend on. */
export function ChooseElementHint() {
  return (
    <p className="text-sm text-muted-foreground">
      Choose your element above to see the Traveler&apos;s talents and constellations.
    </p>
  );
}

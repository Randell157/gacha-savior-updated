"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import RarityIcon from "@/components/RarityIcon";
import { changeText } from "@/components/ShowcaseSlot";
import { Button } from "@/components/ui/button";
import type { BuildChange } from "@/lib/genshin/showcaseBuild";
import type { CountedKey, UploadChanges as Changes } from "@/lib/genshin/uploadChanges";
import { getWeaponRarity, weaponHref, weaponIcon, weaponName } from "@/lib/genshin/weapons";
import { characterHref, getCharacterPortrait, getCharacterRarity } from "@/lib/genshinCharacters";
import { cn, formatCharacterDisplayName } from "@/lib/utils";

/** Changed characters shown before "Show all". */
const LIMIT = 8;

const n = (count: number) => count.toLocaleString();
const total = (weapons: CountedKey[]) => weapons.reduce((sum, w) => sum + w.count, 0);

function Portrait({ characterKey, size }: { characterKey: string; size: number }) {
  return <RarityIcon src={getCharacterPortrait(characterKey)} rarity={getCharacterRarity(characterKey)} size={size} />;
}

function ChangeList({ changes }: { changes: BuildChange[] }) {
  return (
    <p className="text-sm text-ink-2">
      {changes.map((change, i) => (
        <span key={i}>
          {i > 0 && ", "}
          {change.kind === "totalCv" ? (
            <span className={cn("font-bold", change.by > 0 ? "text-gold" : "text-foreground")}>{changeText(change)}</span>
          ) : (
            changeText(change)
          )}
        </span>
      ))}
    </p>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h4 className="mb-2 mt-5 text-xs font-semibold text-muted-foreground">{children}</h4>;
}

/**
 * What changed since the previous upload, shown once under the Saved message
 * after an upload replaces an earlier one (option B of `.mockups/upload-changes.html`).
 */
export default function UploadChanges({
  changes,
  comparedWith,
  onClose,
}: {
  changes: Changes;
  /** When the replaced upload was made */
  comparedWith: Date | null;
  onClose: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const { newCharacters, characters, newWeapons, removedWeapons, artifacts } = changes;
  const newWeaponCount = total(newWeapons);
  const goneWeaponCount = total(removedWeapons);
  const shown = showAll ? characters : characters.slice(0, LIMIT);
  const date = comparedWith?.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

  const tally = [
    { count: newCharacters.length, label: newCharacters.length === 1 ? "new character" : "new characters" },
    { count: characters.length, label: characters.length === 1 ? "character changed" : "characters changed" },
    { count: newWeaponCount, label: newWeaponCount === 1 ? "new weapon" : "new weapons" },
    { count: artifacts.added, label: artifacts.added === 1 ? "new artifact" : "new artifacts" },
  ];

  return (
    <section
      aria-labelledby="upload-changes-title"
      className="fade-up border border-line bg-card p-4 sm:p-5"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 id="upload-changes-title" className="font-display text-lg font-semibold tracking-[0.03em] text-foreground">
            Since your last upload
          </h3>
          {date && <p className="text-sm text-muted-foreground">Compared with {date}</p>}
        </div>
        {/* after:-inset-1.5 stretches the 32 px button's tappable area to 44 px without changing how it looks. */}
        <Button
          variant="ghost"
          size="icon"
          className="relative h-8 w-8 after:absolute after:-inset-1.5"
          onClick={onClose}
          aria-label="Close the list of changes"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {tally.map(({ count, label }) => (
          <div
            key={label}
            className="flex flex-col-reverse border border-line bg-background px-3 py-2"
          >
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums text-foreground">{n(count)}</dd>
          </div>
        ))}
      </dl>

      {newCharacters.length > 0 && (
        <>
          <SectionTitle>New characters ({n(newCharacters.length)})</SectionTitle>
          <ul className="flex flex-wrap gap-2">
            {newCharacters.map((key) => (
              <li key={key} className="w-16">
                <Link
                  href={characterHref(key)}
                  className="flex flex-col items-center gap-1 rounded-md text-center text-[11px] leading-tight text-ink-2 hover:text-gold"
                >
                  <Portrait characterKey={key} size={52} />
                  {formatCharacterDisplayName(key)}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {characters.length > 0 && (
        <>
          <SectionTitle>Changed ({n(characters.length)})</SectionTitle>
          <ul className="grid gap-x-6 md:grid-cols-2">
            {shown.map(({ key, changes: list }) => (
              <li key={key} className="flex min-w-0 gap-2.5 border-t border-line/45 py-2">
                <Portrait characterKey={key} size={32} />
                <div className="min-w-0">
                  <Link
                    href={characterHref(key)}
                    className="text-sm font-bold text-foreground hover:text-gold"
                  >
                    {formatCharacterDisplayName(key)}
                  </Link>
                  <ChangeList changes={list} />
                </div>
              </li>
            ))}
          </ul>
          {characters.length > LIMIT && (
            <Button variant="outline" size="sm" className="mt-2" onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Show fewer" : `Show all ${n(characters.length)}`}
            </Button>
          )}
        </>
      )}

      {newWeapons.length > 0 && (
        <>
          <SectionTitle>New weapons ({n(newWeaponCount)})</SectionTitle>
          <ul className="flex flex-wrap gap-1.5">
            {newWeapons.map(({ key, count }) => (
              <li key={key}>
                <Link
                  href={weaponHref(key)}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-line py-0.5 pl-0.5 pr-2.5 text-xs text-ink-2 hover:bg-accent"
                >
                  <RarityIcon src={weaponIcon(key)} rarity={getWeaponRarity(key)} size={22} />
                  <span className="font-semibold text-foreground">{weaponName(key)}</span>
                  {count > 1 && <span>×{count}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {removedWeapons.length > 0 && (
        <>
          <SectionTitle>Weapons no longer there ({n(goneWeaponCount)})</SectionTitle>
          <p className="text-sm text-ink-2">
            {removedWeapons.map(({ key, count }) => `${weaponName(key)}${count > 1 ? ` ×${count}` : ""}`).join(", ")}.{" "}
            {goneWeaponCount === 1 ? "This was" : "These were"} probably used to refine or level another weapon.
          </p>
        </>
      )}

      <SectionTitle>Artifacts</SectionTitle>
      <p className="text-sm text-ink-2">
        {n(artifacts.after)} in all,{" "}
        {artifacts.after === artifacts.before
          ? "the same as before"
          : `${artifacts.after > artifacts.before ? "up" : "down"} from ${n(artifacts.before)}`}
        :{" "}
        <span className="font-semibold text-foreground">{n(artifacts.added)} new</span>,{" "}
        {n(artifacts.removed)} no longer there
        {artifacts.leveled > 0 && `, ${n(artifacts.leveled)} leveled up`}.
      </p>

      {changes.missingCharacters.length > 0 && (
        <>
          <SectionTitle>Not in this export ({n(changes.missingCharacters.length)})</SectionTitle>
          <p className="text-sm text-ink-2">
            {changes.missingCharacters.map(formatCharacterDisplayName).join(", ")}. The scanner may have skipped them.
          </p>
        </>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        You&apos;ll only see this list once. Each showcase card keeps showing its own changes until your next upload.
      </p>
    </section>
  );
}

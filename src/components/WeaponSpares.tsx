import Link from "next/link";
import { Lock } from "lucide-react";
import CharacterAvatar from "@/components/CharacterAvatar";
import WeaponIcon from "@/components/WeaponIcon";
import { formatCharacterDisplayName } from "@/lib/utils";
import { characterHref } from "@/lib/genshinCharacters";
import { getWeaponRarity, weaponHref, weaponId, weaponName } from "@/lib/genshin/weapons";
import { spareWords, weaponSpares, type RefineLine, type WeaponSpares } from "@/lib/genshin/weaponSpares";
import type { GoodWeapon } from "@/lib/genshin/types";

/** A weapon's spare copies, or null when there are none to show (one copy, 1–3★, or none spare). */
export function sparesOf(copies: GoodWeapon[], weaponKey: string): WeaponSpares | null {
  const spares = weaponSpares(copies, getWeaponRarity(weaponKey) ?? 0);
  return spares && spares.spare.length > 0 ? spares : null;
}

/** Every weapon on the account with spare copies, keyed by weapon id. */
export function allSpares(weapons: GoodWeapon[]): Map<string, { key: string; spares: WeaponSpares }> {
  const byId = new Map<string, GoodWeapon[]>();
  for (const weapon of weapons) {
    const id = weaponId(weapon.key);
    const copies = byId.get(id);
    if (copies) copies.push(weapon);
    else byId.set(id, [weapon]);
  }
  const result = new Map<string, { key: string; spares: WeaponSpares }>();
  for (const [id, copies] of byId) {
    const spares = sparesOf(copies, copies[0].key);
    if (spares) result.set(id, { key: copies[0].key, spares });
  }
  return result;
}

const words = (spares: WeaponSpares) => spareWords(spares, formatCharacterDisplayName);

/** "R4 → R5", read out as "R4 to R5"; just "R1" when the spares ran out before this copy. */
function Refinement({ step }: { step: RefineLine }) {
  if (step.from === step.to) return <b>R{step.from}</b>;
  return (
    <b>
      R{step.from} <span aria-hidden="true">→</span>
      <span className="sr-only">to</span> R{step.to}
    </b>
  );
}

/** "· 2 more copies needed for R5", when the spares don't reach R5. */
function Short({ text }: { text: string }) {
  if (!text) return null;
  return <span className="font-semibold text-gold"> · {text}</span>;
}

function LockLine({ note }: { note: string }) {
  if (!note) return null;
  return (
    <span className="text-muted-foreground">
      <Lock className="mr-1 inline h-3.5 w-3.5 -translate-y-px" aria-hidden />
      {note}
    </span>
  );
}

/** The "Spare copies" panel on a weapon's page (design "A" from `.mockups/spare-copies.html`). */
export function SpareCopiesPanel({ spares, weaponKey }: { spares: WeaponSpares; weaponKey: string }) {
  const text = words(spares);
  return (
    <section className="border border-line bg-card p-5 sm:p-6">
      <h2 className="mb-3 section-title">Spare copies</h2>
      <p className="text-sm text-ink-2">
        {text.head}. <LockLine note={text.lockNote} />
      </p>
      {text.steps.length > 0 && (
        <ul className="mt-3 space-y-2 text-sm">
          {text.steps.map((step, index) => (
            <li key={index} className="flex items-center gap-3">
              {step.holder ? (
                <CharacterAvatar characterKey={step.holder} size={30} className="ring-0" />
              ) : (
                <WeaponIcon weaponKey={weaponKey} size="sm" />
              )}
              <span className="text-foreground">
                <span className="font-medium">
                  {step.holder ? (
                    <Link
                      href={characterHref(step.holder)}
                      className="font-semibold text-gold hover:underline"
                    >
                      {step.who}
                    </Link>
                  ) : (
                    step.who
                  )}{" "}
                  <Refinement step={step} />
                </span>
                <span className="text-muted-foreground"> · {step.needs}</span>
                <Short text={step.short} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {text.leftover && <p className="mt-3 text-sm text-muted-foreground">{text.leftover}</p>}
    </section>
  );
}

/** One weapon's card in the Weapons page's "Spare" view. The whole card opens the weapon's page. */
export function SpareCard({ weaponKey, spares }: { weaponKey: string; spares: WeaponSpares }) {
  const text = words(spares);
  const name = weaponName(weaponKey);
  return (
    <div className="relative grid content-start gap-2.5 border border-line bg-card p-3.5 text-sm hover:bg-accent">
      <h3 className="flex items-center gap-3 font-bold">
        <WeaponIcon weaponKey={weaponKey} />
        <span className="min-w-0 flex-1">
          <Link href={weaponHref(weaponKey)} className="after:absolute after:inset-0">
            {name}
          </Link>
        </span>
        <span className="shrink-0 rounded-sm border border-input px-2 py-0.5 text-xs font-bold text-gold">
          {spares.spare.length} spare
        </span>
      </h3>
      <p className="text-ink-2">
        {text.head}
        {spares.lockedSpare > 0 && <Lock className="ml-1 inline h-3.5 w-3.5 -translate-y-px text-muted-foreground" aria-hidden />}
      </p>
      {text.steps.length > 0 && (
        <ul className="space-y-1.5">
          {text.steps.map((step, index) => (
            <li key={index} className="flex items-center gap-2 text-foreground">
              {step.holder && <CharacterAvatar characterKey={step.holder} size={22} className="ring-0" />}
              <span>
                {step.who} <Refinement step={step} />
                <span className="text-muted-foreground"> · {step.needs}</span>
                <Short text={step.short} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {text.leftover && <p className="text-muted-foreground">{text.leftover}</p>}
    </div>
  );
}

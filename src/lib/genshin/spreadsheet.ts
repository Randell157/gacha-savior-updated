// The overview's spreadsheet download (Phase 9 step 2, picks A, 1, 2, 2 from
// `.mockups/spreadsheet-export.html`): an upload as three sheets of readable
// rows, never GOOD keys. Names come in through `SpreadsheetNames`, so this file
// stays free of `@/` imports and runs under the unit tests.

import { critValue, roundCv } from "./artifactScore.ts";
import { cleanupList, matchKeepMarks, type CleanupReason, type KeepMark } from "./artifactCleanup.ts";
import type { CharacterNotes } from "./characterNotes.ts";
import { buildEquipmentIndex, ownedCharacterKey } from "./equipment.ts";
import { SLOT_ORDER, mainStatValue, totalCritValue } from "./showcaseBuild.ts";
import { formatSlotName, formatStat, formatStatName } from "./stats.ts";
import type { GenshinData, GoodArtifact, GoodWeapon } from "./types.ts";
import { weaponSpares } from "./weaponSpares.ts";
import type { Cell, SheetToWrite } from "../xlsx.ts";

/** The game's names for what an upload holds, from the site's own helpers. */
export interface SpreadsheetNames {
  character: (key: string) => string;
  /** Rarity and element; the element is null for a Traveler without one picked */
  characterInfo: (key: string) => { rarity?: number; element?: string | null };
  weapon: (key: string) => string;
  weaponInfo: (key: string) => { rarity?: number; type?: string };
  set: (setKey: string) => string;
}

export interface SpreadsheetInput {
  data: GenshinData;
  notes: CharacterNotes;
  keepMarks: readonly KeepMark[];
  names: SpreadsheetNames;
}

/** The Artifacts page's Cleanup labels. */
const CLEANUP_LABELS: Record<CleanupReason, string> = {
  beaten: "Beaten",
  weakStart: "Weak at +0",
  lowRarity: "4★ or lower",
};

export const NOT_EQUIPPED = "Not equipped";

const byName = (a: string, b: string) => a.localeCompare(b, "en");

/** "Golden Troupe (4), Gladiator's Finale (2)": every set with two or more pieces, largest first. */
function setsText(pieces: GoodArtifact[], set: (key: string) => string): string {
  const counts = new Map<string, number>();
  for (const p of pieces) counts.set(p.setKey, (counts.get(p.setKey) ?? 0) + 1);
  return [...counts]
    .filter(([, n]) => n >= 2)
    .map(([key, n]) => ({ name: set(key), n }))
    .sort((a, b) => b.n - a.n || byName(a.name, b.name))
    .map(({ name, n }) => `${name} (${n})`)
    .join(", ");
}

function characterRows({ data, notes, names }: SpreadsheetInput): Cell[][] {
  const equipment = buildEquipmentIndex(data);
  const header = ["Name", "Rarity", "Element", "Level", "Ascension", "Constellation", "Normal attack", "Elemental skill", "Elemental burst", "Weapon", "Artifact sets", "Total CV", "Notes", "Tags"];
  const rows = data.characters.map((c) => {
    const info = names.characterInfo(c.key);
    const gear = equipment.get(c.key);
    const pieces = gear?.artifacts ?? [];
    const note = notes[c.key];
    return [
      names.character(c.key),
      info.rarity ?? null,
      info.element ?? null,
      c.level,
      c.ascension ?? null,
      c.constellation,
      c.talent?.auto ?? null,
      c.talent?.skill ?? null,
      c.talent?.burst ?? null,
      gear?.weapon ? names.weapon(gear.weapon.key) : null,
      setsText(pieces, names.set) || null,
      pieces.length ? totalCritValue(pieces) : null,
      note?.note || null,
      note?.tags.length ? note.tags.join(", ") : null,
    ] satisfies Cell[];
  });
  rows.sort((a, b) => byName(String(a[0]), String(b[0])));
  return [header, ...rows];
}

function weaponRows({ data, names }: SpreadsheetInput): Cell[][] {
  const owned = data.characters.map((c) => c.key);
  const holder = (w: GoodWeapon) => (w.location ? names.character(ownedCharacterKey(w.location, owned)) : NOT_EQUIPPED);
  // The Weapons page's spare copies: per weapon, the unequipped copies beyond the one kept.
  const copies = new Map<string, GoodWeapon[]>();
  for (const w of data.weapons) copies.set(w.key, [...(copies.get(w.key) ?? []), w]);
  const spareCount = new Map<GoodWeapon, number>();
  const isSpare = new Set<GoodWeapon>();
  for (const [key, list] of copies) {
    const spares = weaponSpares(list, names.weaponInfo(key).rarity ?? 0);
    if (!spares) continue;
    for (const w of spares.spare) isSpare.add(w);
    // Once per weapon, on the strongest equipped copy (or the kept one), so the column adds up.
    const first = spares.equipped[0] ?? spares.kept;
    if (first && spares.spare.length) spareCount.set(first, spares.spare.length);
  }
  const header = ["Name", "Rarity", "Type", "Level", "Ascension", "Refinement", "Holder", "Spare copies"];
  const rows = data.weapons.map((w) => {
    const info = names.weaponInfo(w.key);
    return {
      rarity: info.rarity ?? 0,
      cells: [
        names.weapon(w.key),
        info.rarity ?? null,
        info.type ?? null,
        w.level,
        w.ascension ?? null,
        w.refinement,
        isSpare.has(w) ? `${NOT_EQUIPPED} (spare)` : holder(w),
        spareCount.get(w) ?? null,
      ] satisfies Cell[],
    };
  });
  rows.sort((a, b) => b.rarity - a.rarity || byName(String(a.cells[0]), String(b.cells[0])) || Number(b.cells[3]) - Number(a.cells[3]));
  return [header, ...rows.map((r) => r.cells)];
}

function artifactRows({ data, keepMarks, names }: SpreadsheetInput): Cell[][] {
  const owned = data.characters.map((c) => c.key);
  const kept = matchKeepMarks(keepMarks, data.artifacts).kept;
  const reasons = new Map(cleanupList(data.artifacts, kept).map((e) => [e.index, e.reasons]));
  const slotPlace = (slot: string) => {
    const i = (SLOT_ORDER as readonly string[]).indexOf(slot);
    return i < 0 ? SLOT_ORDER.length : i;
  };
  const header = ["Set", "Slot", "Rarity", "Level", "Main stat", "Substat 1", "Substat 2", "Substat 3", "Substat 4", "CV", "Holder", "Cleanup", "Keep"];
  const rows = data.artifacts.map((a, index) => {
    const main = a.mainStatKey ? mainStatValue(a) : null;
    // Some exporters fill an empty slot with a blank key; it stays an empty cell.
    const subs = a.substats.filter((s) => s.key);
    return {
      set: names.set(a.setKey),
      slot: slotPlace(a.slotKey),
      cv: roundCv(critValue(a)),
      cells: [
        names.set(a.setKey),
        formatSlotName(a.slotKey),
        a.rarity,
        a.level,
        a.mainStatKey ? (main === null ? formatStatName(a.mainStatKey) : formatStat(a.mainStatKey, main)) : null,
        ...[0, 1, 2, 3].map((i) => (subs[i] ? formatStat(subs[i].key, subs[i].value) : null)),
        roundCv(critValue(a)),
        a.location ? names.character(ownedCharacterKey(a.location, owned)) : NOT_EQUIPPED,
        reasons.get(index)?.map((r) => CLEANUP_LABELS[r]).join(", ") || null,
        kept.has(index) ? "Keep" : null,
      ] satisfies Cell[],
    };
  });
  rows.sort((a, b) => byName(a.set, b.set) || a.slot - b.slot || b.cv - a.cv);
  return [header, ...rows.map((r) => r.cells)];
}

/** The three sheets, in the order the tabs show them. */
export function spreadsheetSheets(input: SpreadsheetInput): SheetToWrite[] {
  return [
    { name: "Characters", rows: characterRows(input) },
    { name: "Weapons", rows: weaponRows(input) },
    { name: "Artifacts", rows: artifactRows(input) },
  ];
}

/** "gacha-savior-genshin-2026-11-29.xlsx", dated on the player's own calendar, like the wish download's file. */
export function spreadsheetFileName(day: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `gacha-savior-genshin-${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}.xlsx`;
}

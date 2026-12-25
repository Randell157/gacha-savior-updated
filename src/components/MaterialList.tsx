"use client";

import { useState } from "react";
import RarityIcon from "@/components/RarityIcon";
import Segmented from "@/components/Segmented";
import { useRememberedState } from "@/hooks/useRememberedState";
import type { ExpLine, PlanLine } from "@/lib/genshin/materialPlanner";

export type MaterialView = "table" | "bars";

/**
 * Progress bars (the default) or a table, the same choice everywhere, remembered on this device.
 * The key was "planner:view" until 2026-12-17, when Bars became the default: every visit had saved
 * "table" there, so a new key lets everyone start on Bars once.
 */
export function useMaterialView() {
  return useRememberedState<MaterialView>("planner:materialView", "bars", "device");
}

export function MaterialViewToggle({ value, onChange }: { value: MaterialView; onChange: (v: MaterialView) => void }) {
  return (
    <Segmented
      label="Show materials as"
      value={value}
      onChange={onChange}
      options={[
        { value: "bars", label: "Bars" },
        { value: "table", label: "Table" },
      ]}
    />
  );
}

/** An EXP row: Character EXP against books, or weapon EXP against ore. */
export interface ExpRow {
  label: string;
  line: ExpLine;
  /** "books" or "ore", for "covered by your books" */
  covers: string;
  /** The largest book or ore, whose icon stands for the row */
  icon: { key: string; rarity: number };
}

/**
 * A material's icon from `npm run icons:materials`, on its rarity color (the
 * 1★ grey when genshin-db doesn't say, as for local specialties). Decoration:
 * the name beside it is what screen readers read.
 */
function MaterialIcon({ materialKey, rarity }: { materialKey: string; rarity: number | null }) {
  return <RarityIcon src={`/material-icons/${materialKey}.webp`} rarity={rarity ?? 1} size={32} />;
}

const n = (value: number) => value.toLocaleString();

function expNote(row: ExpRow) {
  return row.line.missing
    ? `${n(row.line.missingItems.count)} more ${row.line.missingItems.name}`
    : `Covered by your ${row.covers}`;
}

/** Covered by what you have, with nothing to craft. */
const isCovered = (line: PlanLine) => line.have !== null && line.missing === 0 && line.craft === 0;

/** "Craft 19 from 57 Guide to Order (craft 8 of those from 24 Teachings of Order)", and what's still missing after that. */
function craftText(line: PlanLine): string {
  if (!line.craftFrom) return "";
  const { first } = line.craftFrom;
  const steps = first
    .map((step, i) => (i === 0 ? `craft ${n(step.count)} of those` : `then ${n(step.count)} ${step.made}`) + ` from ${n(step.from)} ${step.name}`)
    .join(", ");
  return (
    `Craft ${n(line.craft)} from ${n(line.craftFrom.count)} ${line.craftFrom.name}` +
    (steps ? ` (${steps})` : "") +
    (line.missing > 0 ? `; ${n(line.missing)} still missing` : "")
  );
}

/**
 * Under a material's name: what to craft it from, and what's still missing
 * after that (option A, `.mockups/crafting.html`). In the table it's hidden
 * from screen readers, since a row header is read before every cell; the
 * Missing cell reads it once instead.
 */
function CraftNote({ line, hidden = false }: { line: PlanLine; hidden?: boolean }) {
  if (!line.craftFrom) return null;
  return (
    <span className="mt-0.5 flex items-start gap-1 text-xs font-bold text-gold" aria-hidden={hidden || undefined}>
      <span className="mt-px">
        <RarityIcon src={`/material-icons/${line.craftFrom.key}.webp`} rarity={line.rarity ? line.rarity - 1 : 1} size={16} />
      </span>
      <span>{craftText(line)}</span>
    </span>
  );
}

/**
 * What a plan needs: each material with how many are needed, how many you
 * have and how many are missing, the ones still short first, then the ones
 * crafting from lower tiers covers (with what to craft them from). Materials
 * you already have enough of fold away under "Show them".
 */
export default function MaterialList({
  materials,
  exp = [],
  view,
}: {
  materials: PlanLine[];
  exp?: ExpRow[];
  view: MaterialView;
}) {
  const [showCovered, setShowCovered] = useState(false);
  const covered = materials.filter(isCovered);
  const shown = showCovered ? materials : materials.filter((line) => !isCovered(line));

  if (materials.length === 0 && exp.length === 0) {
    return <p className="text-sm text-muted-foreground">Nothing to farm. You&apos;ve already reached these targets.</p>;
  }

  return (
    <div>
      {view === "table" ? (
        // relative: the table's screen-reader-only labels are absolutely
        // positioned, and would otherwise widen the page on phones.
        // It can scroll sideways on phones, so it takes focus for keyboard scrolling.
        <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Materials table">
          <table className="ledger">
            <thead>
              <tr>
                <th scope="col" className="py-1.5 pr-2 text-left">Material</th>
                <th scope="col" className="px-2 py-1.5 text-right">Need</th>
                {/* Have is left out on phones, where it would push Missing out of view. */}
                <th scope="col" className="hidden px-2 py-1.5 text-right sm:table-cell">Have</th>
                <th scope="col" className="py-1.5 pl-2 text-right">Missing</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {exp.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="py-2 pr-2 text-left font-normal">
                    <span className="flex items-center gap-2.5">
                      <MaterialIcon materialKey={row.icon.key} rarity={row.icon.rarity} />
                      <span>
                        {row.label}
                        <span className="block text-xs text-muted-foreground">{expNote(row)}</span>
                      </span>
                    </span>
                  </th>
                  <td className="px-2 py-2 text-right">{n(row.line.need)}</td>
                  <td className="hidden px-2 py-2 text-right sm:table-cell">{n(row.line.have)}</td>
                  <MissingCell missing={row.line.missing} have={row.line.have} />
                </tr>
              ))}
              {shown.map((line) => (
                <tr key={line.key}>
                  <th scope="row" className="py-2 pr-2 text-left font-normal">
                    <span className="flex items-center gap-2.5">
                      <MaterialIcon materialKey={line.key} rarity={line.rarity} />
                      <span>
                        {line.name}
                        {line.have === null && (
                          <span className="block text-xs text-muted-foreground sm:hidden">Not in your export</span>
                        )}
                        <CraftNote line={line} hidden />
                      </span>
                    </span>
                  </th>
                  <td className="px-2 py-2 text-right">{n(line.need)}</td>
                  {line.have === null ? (
                    <td className="hidden px-2 py-2 text-right text-xs text-muted-foreground sm:table-cell">Not in your export</td>
                  ) : (
                    <td className="hidden px-2 py-2 text-right sm:table-cell">{n(line.have)}</td>
                  )}
                  <MissingCell missing={line.missing} have={line.have} craft={line.craft} note={craftText(line)} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="grid gap-x-6 gap-y-2.5 md:grid-cols-2">
          {exp.map((row) => (
            <BarRow
              key={row.label}
              icon={row.icon.key}
              rarity={row.icon.rarity}
              name={row.label}
              note={expNote(row)}
              need={row.line.need}
              have={row.line.have}
              missing={row.line.missing}
            />
          ))}
          {shown.map((line) => (
            <BarRow
              key={line.key}
              icon={line.key}
              rarity={line.rarity}
              name={line.name}
              need={line.need}
              have={line.have}
              missing={line.missing}
              line={line}
            />
          ))}
        </ul>
      )}
      {covered.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          {!showCovered && `${covered.length} more you already have enough of. `}
          <button
            type="button"
            onClick={() => setShowCovered((v) => !v)}
            aria-expanded={showCovered}
            className="font-semibold text-gold underline underline-offset-2 hover:text-foreground"
          >
            {showCovered ? "Hide the ones you have" : "Show them"}
          </button>
        </p>
      )}
    </div>
  );
}

function MissingCell({
  missing,
  have,
  craft = 0,
  note = "",
}: {
  missing: number;
  have: number | null;
  craft?: number;
  /** The crafting note, read here once for screen readers */
  note?: string;
}) {
  if (have === null) {
    return (
      <td className="py-2 pl-2 text-right text-muted-foreground">
        <span aria-hidden="true">–</span>
        <span className="sr-only">Unknown</span>
      </td>
    );
  }
  if (!missing && craft) {
    return (
      <td className="whitespace-nowrap py-2 pl-2 text-right font-extrabold text-gold">
        <span aria-hidden="true">⇡ </span>
        <span className="sr-only">None once you craft </span>
        {n(craft)}
        {note && <span className="sr-only">. {note}</span>}
      </td>
    );
  }
  return missing ? (
    <td className="py-2 pl-2 text-right font-bold text-foreground">
      {n(missing)}
      {note && <span className="sr-only">. {note}</span>}
    </td>
  ) : (
    <td className="py-2 pl-2 text-right font-semibold text-gold">
      <span aria-hidden="true">✓</span>
      <span className="sr-only">None</span>
    </td>
  );
}

function BarRow({
  icon,
  rarity,
  name,
  note,
  need,
  have,
  missing,
  line,
}: {
  icon: string;
  rarity: number | null;
  name: string;
  note?: string;
  need: number;
  have: number | null;
  missing: number;
  /** A material's plan line, for crafting (EXP rows have none) */
  line?: PlanLine;
}) {
  const percent = have === null ? 0 : Math.min(100, Math.round((have / need) * 100));
  const craft = line?.craft ?? 0;
  // What crafting adds, drawn striped after the solid part you have.
  const craftPercent = have === null || !craft ? 0 : Math.min(100, Math.round(((have + craft) / need) * 100)) - percent;
  return (
    <li className="flex min-w-0 items-center gap-2.5">
      <MaterialIcon materialKey={icon} rarity={rarity} />
      <div className="min-w-0 flex-1">
        {/* The numbers drop under the name when the row is too narrow for both. */}
        <div className="flex flex-wrap items-end justify-between gap-x-2 text-sm">
          <span className="min-w-0">
            {name}
            {note && <span className="block text-xs text-muted-foreground">{note}</span>}
            {line && <CraftNote line={line} />}
          </span>
          <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">
            {have === null ? (
              <>{n(need)} · not in your export</>
            ) : missing ? (
              <>
                {n(have)} / {n(need)} ·{" "}
                <span className="font-bold text-foreground">{n(missing)} missing</span>
              </>
            ) : craft ? (
              <>
                {n(have)} / {n(need)} ·{" "}
                <span className="font-extrabold text-gold">
                  <span aria-hidden="true">⇡ </span>craft {n(craft)}
                </span>
              </>
            ) : (
              <>
                {n(need)} ·{" "}
                <span className="font-bold text-gold">
                  <span aria-hidden="true">✓ </span>have {n(have)}
                </span>
              </>
            )}
          </span>
        </div>
        <div
          className="mt-1 h-1.5 overflow-hidden border border-line/55 bg-muted"
          role="presentation"
        >
          <div className="flex h-full">
            <div className="h-full bg-gold" style={{ width: `${percent}%` }} />
            {craftPercent > 0 && (
              <div
                className="h-full"
                style={{
                  width: `${craftPercent}%`,
                  backgroundImage: "repeating-linear-gradient(135deg, hsl(var(--gold)) 0 3px, transparent 3px 6px)",
                }}
              />
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

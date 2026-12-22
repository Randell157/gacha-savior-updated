"use client";

import { type ReactNode, useId, useMemo, useRef, useState } from "react";
import { FileUp } from "lucide-react";
import Image from "next/image";
import OfflineNote from "@/components/OfflineNote";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Segmented from "@/components/Segmented";
import { wishDate } from "@/components/WishStats";
import {
  addDays,
  CHARACTER_HARD_PITY,
  localDay,
  PATCH_DAYS,
  pullSavings,
  readSavings,
  SAVINGS_LIMITS,
  type IncomePer,
  type SavedPity,
  type SavingsInput,
  type SavingsResult,
} from "@/lib/genshin/pullSavings";
import { CURRENCY_FILE_MAX_BYTES, readCurrencyFile } from "@/lib/genshin/currencyFile";
import { byOrder, poolOf, poolStats, PRIMOGEMS_PER_WISH, type Pull } from "@/lib/genshin/wishes";
import { useOfflineLock } from "@/hooks/useOfflineLock";
import { OFFLINE_SAVINGS } from "@/lib/offline";
import { cn } from "@/lib/utils";

// The Pull savings view on the Wishes tab (Phase 10 step 7; layout A, answer 1
// from .mockups/pull-savings.html): what the player has and earns on the left,
// and on the right one sentence on how many Character Event wishes they'll have
// by a day they choose, a pity track, and the sum behind it. No odds. Step 8
// (picks A and 2) adds Starglitter and Stardust, in pairs with Primogems and
// fates, and "Fill from a scan" for Inventory Kamera's counts file.

/** How long the answer waits after the last change before screen readers hear it. */
const ANNOUNCE_DELAY = 1000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const count = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many: string) => `${count(n)} ${n === 1 ? one : many}`;

/** "Jan 3" this year, "Jan 3, 2027" in another. */
function dayWords(date: string, today: string) {
  const [y, m, d] = date.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}${date.slice(0, 4) === today.slice(0, 4) ? "" : `, ${y}`}`;
}

/** Character Event pity and guarantee from the history, and the newest such wish's day; null with none. */
function savedPity(pulls: Pull[]): (SavedPity & { newest: string }) | null {
  const character = pulls.filter((pull) => poolOf(pull.gachaType) === "character");
  if (character.length === 0) return null;
  const stats = poolStats(pulls, "character");
  const newest = character.reduce((a, b) => (byOrder(a, b) >= 0 ? a : b));
  return { pity: stats.pity5, guaranteed: !!stats.guaranteed, newest: wishDate(newest.time) };
}

/** Keeps the digits of what was typed (so "12,480" works), held at the cap so the field shows what's counted. */
function digits(text: string, max: number) {
  const kept = text.replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "");
  return kept && Number(kept) > max ? String(max) : kept;
}

export default function PullSavings({
  pulls,
  initial,
  onChange,
  saveError,
}: {
  pulls: Pull[];
  /** The inputs as saved, or null before the first save */
  initial: SavingsInput | null;
  /** Keeps the inputs; leave out to keep them only while the view is open (the signed-out sample) */
  onChange?: (input: SavingsInput) => void;
  saveError?: string | null;
}) {
  const id = useId();
  // Everything here works offline; it only isn't saved. The sample never is.
  const lock = useOfflineLock(!!onChange);
  const unsaved = lock.offline ? lock.id : undefined;
  const [today] = useState(() => localDay(new Date()));
  const [fields, setFields] = useState(() => {
    const saved = initial ? readSavings(initial) : null;
    const text = (n: number | undefined) => (n ? String(n) : "");
    return {
      primogems: text(saved?.primogems),
      fates: text(saved?.fates),
      starglitter: text(saved?.starglitter),
      stardust: text(saved?.stardust),
      income: text(saved?.income),
      per: (saved?.per ?? "day") as IncomePer,
      // A day that has gone by (set on an earlier visit) starts over at three weeks out.
      date: saved?.date && saved.date >= today ? saved.date : addDays(today, 21),
    };
  });
  const input: SavingsInput = useMemo(() => readSavings(fields), [fields]);
  const saved = useMemo(() => savedPity(pulls), [pulls]);
  const result = pullSavings(input, today, saved);

  // Screen readers hear the answer once typing pauses, not after every digit.
  const [announced, setAnnounced] = useState<{ result: SavingsResult; date: string } | null>(null);
  const announceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The newest fields, so two changes before a re-render (a click, then typing) both count.
  const latest = useRef<typeof fields | null>(null);

  // The last scan that filled the fields (its day, Acquaint Fates and the counts it couldn't read), and
  // why the last file was refused, if it was: a refusal keeps the filled scan's note, and each new
  // message remounts so it's announced again.
  const [scan, setScan] = useState<FilledScan | null>(null);
  const [refused, setRefused] = useState<Refusal | null>(null);
  const [reads, setReads] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const change = (next: Partial<typeof fields>) => {
    const merged = { ...(latest.current ?? fields), ...next };
    latest.current = merged;
    setFields(merged);
    const nextInput = readSavings(merged);
    onChange?.(nextInput);
    if (announceTimer.current) clearTimeout(announceTimer.current);
    announceTimer.current = setTimeout(
      () => setAnnounced({ result: pullSavings(nextInput, today, saved), date: merged.date }),
      ANNOUNCE_DELAY
    );
  };

  /** Typing in a filled count means the numbers are no longer just the scan's. */
  const typed = (next: Partial<typeof fields>) => {
    change(next);
    // A count typed in is no longer one the scan couldn't read.
    if (scan) setScan({ ...scan, edited: true, unread: scan.unread.filter((key) => !(key in next)) });
    setRefused(null);
  };

  const readScan = async (file: File | undefined) => {
    if (fileInput.current) fileInput.current.value = "";
    if (!file) return;
    let read = null;
    try {
      if (file.size <= CURRENCY_FILE_MAX_BYTES) read = readCurrencyFile(await file.text(), file.name);
    } catch {
      // The file couldn't be read (moved, or access lost): refused like any other.
    }
    const readNumber = reads + 1;
    setReads(readNumber);
    if (!read?.ok) {
      setRefused(read?.reason === "nothingRead" ? "nothingRead" : "notCounts");
      return;
    }
    setRefused(null);
    // A count the scan couldn't read (null) keeps the number already in its box.
    const counts: Record<CountKey, number | null> = {
      primogems: read.counts.primogems,
      fates: read.counts.intertwinedFate,
      starglitter: read.counts.starglitter,
      stardust: read.counts.stardust,
    };
    const filled: Partial<typeof fields> = {};
    const unread: CountKey[] = [];
    for (const key of COUNT_KEYS) {
      const n = counts[key];
      if (n === null) unread.push(key);
      else filled[key] = n ? String(n) : "";
    }
    change(filled);
    setScan({ id: readNumber, scannedOn: read.scannedOn, acquaint: read.counts.acquaintFate, edited: false, unread });
  };

  const numberField = (key: CountKey, label: string, icon: string, max: number) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${id}-${key}`} className="flex items-start gap-1.5 text-sm font-bold leading-tight text-ink-2">
        <Image src={`/material-icons/${icon}.webp`} alt="" width={20} height={20} className="h-5 w-5 shrink-0" />
        {label}
      </label>
      <Input
        id={`${id}-${key}`}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        maxLength={12}
        value={fields[key]}
        onChange={(e) => typed({ [key]: digits(e.target.value, max) })}
        // The gold line says why the box wasn't filled, for screen readers that reach it later.
        aria-describedby={[scan?.unread.includes(key) && `${id}-unread`, unsaved].filter(Boolean).join(" ") || undefined}
        // Dashed while it holds a number the last scan couldn't read.
        className={cn("mt-auto tabular-nums", scan?.unread.includes(key) && "border-dashed")}
      />
    </div>
  );

  return (
    <section aria-labelledby={`${id}-title`} className="border border-line bg-card p-5 max-sm:px-3.5 max-sm:py-4">
      <h2 id={`${id}-title`} className="font-display text-xl font-semibold tracking-[0.02em]">
        Pull savings
      </h2>
      <p className="mb-4 text-sm text-muted-foreground">
        How many Character Event wishes you&apos;ll have by a day you choose, and whether they reach hard pity.
      </p>
      <FromLine saved={saved} />
      <HowTo />

      <div className="grid grid-cols-1 md:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-3.5 border-b border-line pb-4 md:border-b-0 md:border-r md:pb-0 md:pr-5">
          <div className="flex flex-col items-start gap-1">
            <input
              ref={fileInput}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => void readScan(e.target.files?.[0])}
            />
            <Button type="button" size="sm" variant="outline" onClick={() => fileInput.current?.click()}>
              <FileUp aria-hidden="true" className="h-4 w-4" />
              Fill from a scan
            </Button>
            <ScanLine key={reads} scan={scan} refused={refused} today={today} />
          </div>
          {scan && scan.unread.length > 0 && (
            // Keyed to the scan that filled the boxes, so a refused file after it doesn't announce it again.
            <p key={scan.id} id={`${id}-unread`} role="status" className="flex items-start gap-1.5 text-xs font-bold text-gold">
              <span aria-hidden="true" className="mt-[5px] h-[7px] w-[7px] shrink-0 rotate-45 bg-gold" />
              <span>
                Your scan couldn&apos;t read {listWords(scan.unread.map((key) => COUNT_NAMES[key]))},{" "}
                {scan.unread.length === 1 ? "so it's left as it was." : "so they're left as they were."}
              </span>
            </p>
          )}
          <div className="grid grid-cols-2 gap-x-3 gap-y-3.5">
            {numberField("primogems", "Primogems", "primogem", SAVINGS_LIMITS.primogems)}
            {numberField("fates", "Intertwined Fates", "intertwinedfate", SAVINGS_LIMITS.fates)}
            {numberField("starglitter", "Masterless Starglitter", "masterlessstarglitter", SAVINGS_LIMITS.starglitter)}
            {numberField("stardust", "Masterless Stardust", "masterlessstardust", SAVINGS_LIMITS.stardust)}
          </div>
          {scan && scan.acquaint !== 0 && (
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Image src="/material-icons/acquaintfate.webp" alt="" width={16} height={16} className="h-4 w-4 shrink-0" />
              <span>
                {scan.acquaint === null
                  ? "Your scan couldn't read Acquaint Fates (Standard banner only, not counted)."
                  : `${plural(scan.acquaint, "Acquaint Fate", "Acquaint Fates")} from your scan: Standard banner only, not counted.`}
              </span>
            </p>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-income`} className="text-sm font-bold text-ink-2">
              Income, in Primogems
            </label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5">
              <Input
                id={`${id}-income`}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                maxLength={12}
                value={fields.income}
                onChange={(e) => change({ income: digits(e.target.value, SAVINGS_LIMITS.income) })}
                aria-describedby={unsaved}
                className="tabular-nums"
              />
              <Segmented
                label="Income per"
                value={fields.per}
                onChange={(per) => change({ per })}
                options={[
                  { value: "day", label: "a day" },
                  { value: "patch", label: "a patch" },
                ]}
              />
            </div>
            {fields.per === "patch" && <p className="text-xs text-muted-foreground">A patch is {PATCH_DAYS} days.</p>}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-date`} className="text-sm font-bold text-ink-2">
              Wish by
            </label>
            <Input
              id={`${id}-date`}
              type="date"
              min={today}
              value={fields.date}
              onChange={(e) => change({ date: e.target.value })}
              aria-describedby={unsaved}
              className="[color-scheme:light] dark:[color-scheme:dark]"
            />
            <div className="mt-0.5 flex flex-wrap gap-1.5">
              <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => change({ date: addDays(today, 21) })}>
                In 3 weeks
              </Button>
              <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => change({ date: addDays(today, PATCH_DAYS) })}>
                In a patch ({PATCH_DAYS} days)
              </Button>
            </div>
          </div>
          {lock.offline ? (
            <OfflineNote lock={lock} className="mt-0">
              {OFFLINE_SAVINGS}
            </OfflineNote>
          ) : (
            <p className="text-xs text-muted-foreground">
              {onChange ? "Kept with your account, so it's the same on every device." : "Log in to keep your numbers."}
            </p>
          )}
          {saveError && (
            <p role="alert" className="text-xs font-semibold text-danger-text">
              {saveError}
            </p>
          )}
        </div>

        <div className="pt-4 md:pl-6 md:pt-0">
          <p className="mb-3.5 text-xl font-semibold leading-snug max-sm:text-[1.0625rem]">
            <Sentence result={result} date={fields.date} today={today} />
          </p>
          <p aria-live="polite" aria-atomic="true" className="sr-only">
            {announced && <Sentence result={announced.result} date={announced.date} today={today} />}
          </p>
          {result.status === "ok" && (
            <>
              <PityTrack result={result} by={dayWords(fields.date, today)} />
              <Sum result={result} input={input} />
            </>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Counts wishes only: no odds. Primogems from events and other rewards aren&apos;t counted unless you add them.
          </p>
        </div>
      </div>
    </section>
  );
}

const HOW_TO_STEPS: [string, ReactNode][] = [
  [
    "Import your wish history",
    " on the History view. Your pity and 50/50 come from your newest Character Event wish in it, so import again after wishing to keep them current.",
  ],
  [
    "Type what you have now,",
    <>
      {" or fill it from a scan. Primogems and Intertwined Fates show at the top of the Wish screen in the game, and Masterless Starglitter and Stardust at its bottom left. "}
      <KameraLink /> 1.9.2 or later can write a counts file (genshinData_currency_….json), and &ldquo;Fill from a scan&rdquo; reads it.
    </>,
  ],
  [
    "Add what you earn.",
    " Daily commissions give about 60 Primogems a day, or 150 with the Blessing of the Welkin Moon, but that leaves out events, Spiral Abyss, Imaginarium Theater, update compensation and redeem codes, which often add up to more. For a truer number, switch to \u201ca patch\u201d and add up everything a patch gives.",
  ],
  ["Pick the day you'll wish,", " such as the day the banner you want starts. \u201cIn a patch\u201d adds 42 days."],
  [
    "Read the answer.",
    " It says whether your wishes reach hard pity (a 5\u2605 for sure) and a sure featured 5\u2605, which can take up to 180 wishes after a lost 50/50.",
  ],
];

const HOW_TO_WORDS: [string, string][] = [
  [
    "Starglitter and Stardust",
    "Paimon’s Bargains sells Intertwined Fates for 5 Masterless Starglitter each, with no limit, and for 75 Masterless Stardust each, 5 a month. Stardust counts only the months that start after today, since this month’s may already be bought.",
  ],
  ["Pity", "How many Character Event wishes you\u2019ve made since your last 5\u2605. It carries over from banner to banner."],
  ["Hard pity", "Your 90th wish since the last 5\u2605 is always a 5\u2605."],
  [
    "50/50",
    "When a 5\u2605 comes, it\u2019s the featured character or one of the standard ones. Lose it, and your next 5\u2605 is guaranteed to be featured.",
  ],
  [
    "Guaranteed",
    "You lost the last 50/50, so your next 5\u2605 is the featured character. Capturing Radiance can also win a 50/50 you would have lost, but it can\u2019t be counted on, so the answer leaves it out.",
  ],
];

type CountKey = "primogems" | "fates" | "starglitter" | "stardust";
const COUNT_KEYS: CountKey[] = ["primogems", "fates", "starglitter", "stardust"];
const COUNT_NAMES: Record<CountKey, string> = {
  primogems: "Primogems",
  fates: "Intertwined Fates",
  starglitter: "Masterless Starglitter",
  stardust: "Masterless Stardust",
};

/** "A", "A and B", "A, B and C". */
const listWords = (words: string[]) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

/** `acquaint` is null when the scan couldn't read it; `unread` lists the counts it couldn't read, until typed in. */
type FilledScan = { id: number; scannedOn: string | null; acquaint: number | null; edited: boolean; unread: CountKey[] };
type Refusal = "notCounts" | "nothingRead";

/** Under "Fill from a scan": what it reads, what the last file filled, or that the last file was refused. */
function ScanLine({ scan, refused, today }: { scan: FilledScan | null; refused: Refusal | null; today: string }) {
  if (refused)
    return (
      <p role="alert" className="text-xs font-semibold text-danger-text">
        {refused === "nothingRead"
          ? "That scan didn't read any numbers. Nothing changed."
          : "That isn't an Inventory Kamera counts file (genshinData_currency_….json). Nothing changed."}
      </p>
    );
  if (!scan)
    return (
      <p className="text-xs text-muted-foreground">
        A counts file from <KameraLink /> 1.9.2 or later (genshinData_currency_….json).
      </p>
    );
  const from = scan.scannedOn ? `your scan of ${dayWords(scan.scannedOn, today)}` : "your scan";
  return (
    <p role="status" className="text-xs text-muted-foreground">
      {scan.edited ? `Filled from ${from}, then changed by you.` : `Filled from ${from}.`}
    </p>
  );
}

/** The Inventory Kamera fork that writes the counts file, on its latest release. */
const KAMERA_URL = "https://github.com/Randell157/Inventory_Kamera_Fork/releases/latest";

function KameraLink() {
  return (
    <a href={KAMERA_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-gold underline underline-offset-2">
      Inventory Kamera
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** The closed "How to use" dropdown under the intro: five steps, then the words the answer uses. */
function HowTo() {
  return (
    <details className="mb-4 text-sm">
      <summary className="cursor-pointer font-bold text-gold">How to use Pull savings</summary>
      <div className="mt-2.5 border border-line bg-background px-3.5 py-3">
        <ol className="list-decimal space-y-1.5 pl-5 text-ink-2">
          {HOW_TO_STEPS.map(([lead, rest]) => (
            <li key={lead}>
              <b className="text-foreground">{lead}</b>
              {rest}
            </li>
          ))}
        </ol>
        <dl className="mt-3 space-y-1.5 border-t border-line pt-2.5">
          {HOW_TO_WORDS.map(([term, text]) => (
            <div key={term}>
              <dt className="font-bold text-foreground">{term}</dt>
              <dd className="text-ink-2">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </details>
  );
}

function FromLine({ saved }: { saved: ReturnType<typeof savedPity> }) {
  const box = "mb-4 border-l-[3px] border-gold bg-accent/60 px-2.5 py-2 text-sm text-ink-2";
  if (!saved)
    return (
      <p className={box}>
        Your wish history has no Character Event wishes yet, so this counts from <b className="text-foreground">0 pity on a 50/50</b>.
      </p>
    );
  return (
    <p className={box}>
      From your wish history (newest Character Event wish {saved.newest}): <b className="text-foreground">{saved.pity} pity</b>, and your
      next 5★ is{" "}
      {saved.guaranteed ? (
        <>
          <b className="text-foreground">guaranteed</b> to be the featured one.
        </>
      ) : (
        <>
          a <b className="text-foreground">50/50</b>.
        </>
      )}{" "}
      Wishes since then aren&apos;t counted until your next import. Capturing Radiance can turn a lost 50/50 into a win, so the answer
      plans for the loss.
    </p>
  );
}

function Sentence({ result, date, today }: { result: SavingsResult; date: string; today: string }) {
  if (result.status === "noDate") return <>Pick a day to see how many wishes you&apos;ll have.</>;
  if (result.status === "past") return <>That day has passed. Pick today or a later day.</>;
  const have = result.days === 0 ? "Today you have" : `By ${dayWords(date, today)} you'll have`;
  const n = <b className="tabular-nums text-gold">{plural(result.wishes, "wish", "wishes")}</b>;
  const num = (value: number, after = "") => (
    <b className="tabular-nums text-gold">
      {count(value)}
      {after}
    </b>
  );
  if (result.answer === "sure")
    return result.guaranteed ? (
      <>
        <span className="font-display text-gold">Yes.</span> {have} {n}: enough to reach hard pity, and your next 5★ is
        guaranteed to be the featured one, with {num(result.wishes - result.toSure)} to spare.
      </>
    ) : (
      <>
        <span className="font-display text-gold">Yes.</span> {have} {n}: enough for the featured 5★ even if you lose the
        50/50, with {num(result.wishes - result.toSure)} to spare.
      </>
    );
  if (result.answer === "hardPity")
    return (
      <>
        {have} {n}: enough to reach hard pity, so at least one 5★, but {num(result.toSure - result.wishes, " short")} of a sure
        featured 5★ if you lose the 50/50.
      </>
    );
  return (
    <>
      {have} {n}, {num(result.toHardPity - result.wishes, " short")} of hard pity.
    </>
  );
}

type OkResult = Extract<SavingsResult, { status: "ok" }>;

/** 0 to 180 wishes since the last 5★ (0 to 90 when guaranteed): pity so far, the wishes by then, and the marks. */
function PityTrack({ result, by }: { result: OkResult; by: string }) {
  const max = result.guaranteed ? CHARACTER_HARD_PITY : CHARACTER_HARD_PITY * 2;
  const pct = (value: number) => `${(Math.min(max, value) / max) * 100}%`;
  const reach = result.pity + result.wishes;
  const label =
    `${result.pity} pity now; ${plural(result.wishes, "wish", "wishes")} by ${by} would take it to ${count(reach)}. ` +
    `Hard pity is at ${CHARACTER_HARD_PITY}` +
    (result.guaranteed ? ", and your next 5★ is the featured one." : `, and a featured 5★ is sure by ${CHARACTER_HARD_PITY * 2}.`);
  const mark = "absolute -bottom-1.5 -top-1.5 w-0.5 bg-foreground";
  const text = "absolute whitespace-nowrap text-xs font-bold text-ink-2";
  return (
    <div className="mb-4">
      <div role="img" aria-label={label} className="relative mb-10 mt-8 h-[18px] border border-line bg-muted">
        <div className="absolute inset-y-0 left-0 bg-muted-foreground/55" style={{ width: pct(result.pity) }} />
        <div className="absolute inset-y-0 bg-gold" style={{ left: pct(result.pity), width: `calc(${pct(reach)} - ${pct(result.pity)})` }} />
        <div className={mark} style={{ left: 0 }}>
          <span className={`${text} -top-5 left-0`}>Now: {result.pity} pity</span>
        </div>
        <div className={mark} style={{ left: `calc(${pct(CHARACTER_HARD_PITY)} - 1px)` }}>
          <span className={`${text} top-7 ${result.guaranteed ? "right-0" : "left-0 -translate-x-1/2"}`}>
            {CHARACTER_HARD_PITY} · Hard pity, {result.guaranteed ? "featured 5★" : "a 5★"}
          </span>
        </div>
        {!result.guaranteed && (
          <div className={mark} style={{ left: "calc(100% - 2px)" }}>
            <span className={`${text} -top-5 right-0`}>{CHARACTER_HARD_PITY * 2} · Featured 5★ for sure</span>
          </div>
        )}
      </div>
      <div aria-hidden="true" className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-3 w-3 border border-line bg-muted-foreground/55" />
          Pity so far
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-3 w-3 border border-line bg-gold" />
          Wishes by {by}
          {reach > max && ` (${count(reach - max)} past the end)`}
        </span>
      </div>
    </div>
  );
}

/** A note under a number in the sum, such as "140 left over". */
const aside = "block text-xs font-semibold text-muted-foreground";

function Sum({ result, input }: { result: OkResult; input: SavingsInput }) {
  const income =
    result.days === 0
      ? "none before then"
      : input.per === "day"
        ? `${count(input.income)} a day × ${plural(result.days, "day", "days")}`
        : `${count(input.income)} a patch × ${plural(result.days, "day", "days")} ÷ ${PATCH_DAYS}`;
  const rows: [string, React.ReactNode, boolean?][] = [
    ["Primogems now", count(input.primogems)],
    [`Income: ${income}`, `+ ${count(result.earned)}`],
    [
      `Primogems by then, ÷ ${PRIMOGEMS_PER_WISH}`,
      <>
        {plural(result.fromPrimogems, "wish", "wishes")}
        {result.leftOver > 0 && <span className={aside}>{result.leftOver} left over</span>}
      </>,
    ],
    ["Intertwined Fates", `+ ${count(input.fates)}`],
    [
      "Masterless Starglitter ÷ 5",
      <>
        + {count(result.fromStarglitter)}
        {result.starglitterLeftOver > 0 && <span className={aside}>{result.starglitterLeftOver} left over</span>}
      </>,
    ],
    [
      "Masterless Stardust ÷ 75, at most 5 a month",
      <>
        + {count(result.fromStardust)}
        <span className={aside}>
          {result.resets === 0
            ? "no shop reset before then"
            : `${plural(result.resets, "shop reset", "shop resets")} after today` +
              (result.stardustFates > result.fromStardust
                ? `, ${count(result.stardustFates - result.fromStardust)} more need later resets`
                : "")}
        </span>
      </>,
    ],
    ["Wishes by then", count(result.wishes), true],
    [`To hard pity (${CHARACTER_HARD_PITY} − ${result.pity})`, count(result.toHardPity)],
    [
      "To a sure featured 5★",
      <>
        {count(result.toSure)}
        <span className={aside}>{result.guaranteed ? "guaranteed" : `${CHARACTER_HARD_PITY} more if the 50/50 is lost`}</span>
      </>,
    ],
  ];
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-sm">
      {rows.map(([term, value, total]) => (
        <div key={term} className="contents">
          <dt className={total ? "border-t border-line pt-1 font-extrabold" : "text-ink-2"}>{term}</dt>
          <dd className={`text-right font-bold tabular-nums ${total ? "border-t border-line pt-1 font-extrabold" : ""}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

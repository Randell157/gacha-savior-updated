"use client";

import { useMemo } from "react";
import Link from "next/link";
import AccountHistory from "@/components/AccountHistory";
import GenshinShell from "@/components/GenshinShell";
import Segmented from "@/components/Segmented";
import RequireAuth from "@/components/RequireAuth";
import SignedOutBanner, { EmptyList } from "@/components/SignedOutBanner";
import TimelineChart, { dateLabel, formatValue, type TimelineFiveStar } from "@/components/TimelineChart";
import { itemIcon } from "@/components/WishStats";
import { useGenshinData } from "@/hooks/useGenshinData";
import { useNow } from "@/hooks/useNow";
import { useRememberedState } from "@/hooks/useRememberedState";
import { useWishData } from "@/hooks/useWishData";
import { metricChange, pullDate, TIMELINE_METRICS, type TimelineMetric } from "@/lib/genshin/timeline";
import { POOLS, poolOf, uigfTimezone, type Pull } from "@/lib/genshin/wishes";
import { cn } from "@/lib/utils";

// The Timeline tab (Phase 9 step 5, picks 1B, 2X, 3-1, 4, 5a and 6 from
// .mockups/account-timeline.html): seven number tiles that pick what the chart
// shows, the chart with the wish history's 5★ pulls, and every upload as a table.

const NO_PULLS: Pull[] = [];
const monthYear = (d: Date) => d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
const link = "font-bold text-gold underline underline-offset-2";

export default function TimelinePage() {
  return (
    <RequireAuth skeleton="detail" signedOut={<SignedOutTimeline />}>
      <Timeline />
    </RequireAuth>
  );
}

function SignedOutTimeline() {
  return (
    <GenshinShell title="Timeline" panel="ground">
      <SignedOutBanner>Log in to see how your account grows with each upload, and when your 5★s arrived.</SignedOutBanner>
      <EmptyList>Your timeline will show up here.</EmptyList>
    </GenshinShell>
  );
}

function Timeline() {
  const { data, timeline, ownedDates, loadError } = useGenshinData();
  const { wishes, loading: wishesLoading } = useWishData();
  const now = useNow();
  const [chosen, setChosen] = useRememberedState<string>("timeline:metric", "characters");
  const [view, setView] = useRememberedState<"uploads" | "account">("timeline:view", "uploads");
  const metric = TIMELINE_METRICS.find((m) => m.key === chosen) ?? TIMELINE_METRICS[0];

  const fiveStars = useMemo<TimelineFiveStar[]>(() => {
    // Pull times are the server's local time; its offset comes from the game UID (none for paimon.moe files).
    const offset = wishes?.gameUid ? uigfTimezone(wishes.gameUid) : null;
    const marks: TimelineFiveStar[] = [];
    for (const p of wishes?.pulls ?? []) {
      if (p.rarity !== 5) continue;
      const date = pullDate(p.time, offset);
      if (!date) continue;
      marks.push({
        id: p.id,
        name: p.name,
        type: p.type,
        date,
        // The game's own date for the pull, as the Wishes tab shows it.
        day: dateLabel(new Date(Number(p.time.slice(0, 4)), Number(p.time.slice(5, 7)) - 1, Number(p.time.slice(8, 10)))),
        banner: POOLS.find((x) => x.pool === poolOf(p.gachaType))?.label ?? "Wish",
        icon: itemIcon(p),
      });
    }
    return marks.sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [wishes]);

  if (!data || timeline.length === 0) {
    return (
      <GenshinShell title="Timeline" panel="ground">
        <EmptyList>
          {loadError ? (
            `Your saved data couldn't be opened. ${loadError}`
          ) : data ? (
            "Your timeline is being set up. If it doesn't show up, check your connection and reload the page."
          ) : (
            <>
              Upload your export on the <Link href="/genshin" className={link}>Overview</Link> to start your timeline.
            </>
          )}
        </EmptyList>
      </GenshinShell>
    );
  }

  const last = timeline[timeline.length - 1];
  const changeText = (key: TimelineMetric, decimals: number) => {
    if (timeline.length < 2) return "First point";
    const d = metricChange(timeline, key);
    if (d === null) return "Needs two uploads with this";
    // Since the first upload that has this number (average Total CV is missing while nobody wears five pieces).
    const from = timeline.find((p) => p[key] !== null)!;
    return `${d >= 0 ? "+" : "−"}${formatValue(Math.abs(d), decimals)} since ${monthYear(new Date(from.at))}`;
  };
  const value = (v: number | null, decimals: number) => (v === null ? "—" : formatValue(v, decimals));
  const newest = [...timeline].reverse();

  return (
    <GenshinShell title="Timeline">
      <div className="mb-3 [&>div]:w-full sm:[&>div]:w-auto">
        <Segmented
          label="Timeline view"
          value={view}
          onChange={setView}
          options={[
            { value: "uploads", label: "Uploads" },
            { value: "account", label: "Your account" },
          ]}
        />
      </div>
      {view === "account" ? (
        <>
          <p className="mb-5 text-sm text-muted-foreground">
            When you got each character and weapon, from the Character Archive, your wish history and uploads.
          </p>
          <AccountHistory
            data={data}
            ownedDates={ownedDates}
            timeline={timeline}
            pulls={wishes?.pulls ?? NO_PULLS}
            gameUid={wishes?.gameUid ?? null}
            wishesLoading={wishesLoading}
            now={now}
          />
        </>
      ) : (
        <>
          <p className="mb-5 text-sm text-muted-foreground">
            How your account has grown, one point for each upload
            {fiveStars.length > 0 ? ", with your 5★ pulls from your wish history" : ""}.
          </p>

          <div role="group" aria-label="Number to show" className="mb-4 grid grid-cols-2 gap-1.5 sm:grid-cols-4 sm:gap-2 lg:grid-cols-7">
            {TIMELINE_METRICS.map((m) => {
              const on = m.key === metric.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setChosen(m.key)}
                  className={cn(
                    "flex flex-col gap-0.5 border px-2.5 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-3",
                    on ? "border-gold bg-card shadow-[inset_0_-3px_0_hsl(var(--gold))]" : "border-line bg-background hover:bg-card"
                  )}
                >
                  <span className="text-xs font-bold text-muted-foreground">{m.label}</span>
                  <span className={cn("font-display text-lg leading-tight sm:text-[22px]", on ? "text-gold" : "text-foreground")}>
                    {value(last[m.key], m.decimals)}
                  </span>
                  <span className="text-xs text-muted-foreground">{changeText(m.key, m.decimals)}</span>
                </button>
              );
            })}
          </div>

          <div className="-mx-3 sm:mx-0">
            <TimelineChart points={timeline} metric={metric} fiveStars={fiveStars} now={now} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-gold bg-card" />
              An upload
            </span>
            {fiveStars.length > 0 && (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rotate-45 bg-gold" />
                  5★ character
                </span>
                {fiveStars.some((f) => f.type === "Weapon") && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-2 rotate-45 border-[1.5px] border-gold" />
                    5★ weapon
                  </span>
                )}
              </>
            )}
          </div>
          {metric.key === "averageCv" && (
            <p className="mt-2 text-xs text-muted-foreground">
              Average Total CV of the characters wearing all five pieces.
              {last.averageCv === null ? " None of yours do in your latest upload." : ""}
            </p>
          )}

          {timeline.length === 1 && (
            <p className="mt-3 border border-dashed border-line bg-background px-3.5 py-2.5 text-sm text-ink-2">
              Your timeline starts with your upload of {dateLabel(new Date(last.at))}. Each time you upload a new export, a point
              is added here.
            </p>
          )}
          {!wishesLoading && fiveStars.length === 0 && (
            <p className="mt-3 border border-dashed border-line bg-background px-3.5 py-2.5 text-sm text-ink-2">
              Add your wish history on the <Link href="/genshin/wishes" className={link}>Wishes</Link> tab to see your 5★ pulls
              here.
            </p>
          )}

          <h2 className="section-title mb-3 mt-7">
            Every upload <small className="ml-1 font-sans text-[13px] font-semibold normal-case tracking-normal text-muted-foreground">newest first</small>
          </h2>
          <div
            role="region"
            aria-label="Every upload"
            tabIndex={0}
            className="overflow-x-auto border border-line/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <table className="w-full border-collapse text-[13px] tabular-nums">
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 bg-card px-2.5 py-2 text-left text-xs font-bold text-muted-foreground">
                    Upload
                  </th>
                  {TIMELINE_METRICS.map((m) => (
                    <th
                      key={m.key}
                      scope="col"
                      className={cn(
                        "whitespace-nowrap px-2.5 py-2 text-right text-xs font-bold text-muted-foreground",
                        m.key === metric.key && "bg-gold/10"
                      )}
                    >
                      {m.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {newest.map((p, i) => {
                  const prev = newest[i + 1];
                  return (
                    <tr key={p.at} className="border-t border-line/35">
                      <th scope="row" className="sticky left-0 whitespace-nowrap bg-card px-2.5 py-2 text-left font-bold">
                        {dateLabel(new Date(p.at))}
                        {p.seeded && <span className="font-normal text-muted-foreground"> · from before 1.4</span>}
                      </th>
                      {TIMELINE_METRICS.map((m) => {
                        const v = p[m.key];
                        const before = prev?.[m.key];
                        const d = v !== null && before !== null && before !== undefined ? Number((v - before).toFixed(m.decimals)) : 0;
                        return (
                          <td
                            key={m.key}
                            className={cn("whitespace-nowrap px-2.5 py-2 text-right", m.key === metric.key && "bg-gold/10")}
                          >
                            {value(v, m.decimals)}
                            {d !== 0 && (
                              <span className="ml-1 text-xs text-muted-foreground">
                                {d > 0 ? "+" : "−"}
                                {formatValue(Math.abs(d), m.decimals)}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </GenshinShell>
  );
}

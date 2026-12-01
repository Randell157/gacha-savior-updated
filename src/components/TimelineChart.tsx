"use client";

import { useEffect, useRef, useState } from "react";
import { axisTicks, laneRows, timelineSpan, type TimelinePoint } from "@/lib/genshin/timeline";
import { cn } from "@/lib/utils";

// The Timeline tab's chart (picks 2X, 3-1 and 5a from .mockups/account-timeline.html):
// the chosen number as steps that hold until the next upload and run on to
// today, with the wish history's 5★ pulls as diamonds in a lane under the
// dates (characters filled, weapons hollow). Drawn at the box's measured width;
// below 560 px the y labels move inside the plot so it gets the full width.

export interface TimelineFiveStar {
  /** Pull id, unique */
  id: string;
  name: string;
  type: "Character" | "Weapon";
  /** When it was pulled, for its place on the axis */
  date: Date;
  /** The day as the game shows it (the server's date), for the labels */
  day: string;
  /** The banner's name, for the hover card */
  banner: string;
  icon: string | null;
}

type Props = {
  points: TimelinePoint[];
  metric: { key: Exclude<keyof TimelinePoint, "at" | "seeded">; label: string; decimals: number };
  fiveStars: TimelineFiveStar[];
  now: Date;
};

type Tip = { x: number; y: number; body: React.ReactNode };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dateLabel = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
export const formatValue = (v: number, decimals: number) =>
  v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

export default function TimelineChart({ points, metric, fiveStars, now }: Props) {
  const [width, setWidth] = useState(0);
  const [tip, setTip] = useState<Tip | null>(null);
  // The 5★ lane is one tab stop; the arrow keys move along it (a roving tabindex).
  const [activeMark, setActiveMark] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const marks = useRef<(SVGGElement | null)[]>([]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const narrow = width < 560;
  const height = narrow ? 270 : 300;
  // The lane: a row of diamonds under the dates, extra rows below it when they crowd, then "+N earlier".
  const maxRows = narrow ? 3 : 2;
  const laneH = narrow ? 50 : 42;
  const L = narrow ? 10 : 46, R = narrow ? 10 : 12, T = narrow ? 22 : 10, B = 22 + laneH;
  const { start, end } = timelineSpan(points, now);
  const t0 = start.getTime(), t1 = end.getTime();
  const x = (t: number) => L + ((t - t0) / (t1 - t0)) * (width - L - R);
  const yb = height - B;

  const values = points.map((p) => p[metric.key]).filter((v): v is number => v !== null);
  const axis = axisTicks(
    values.length ? Math.min(...values) : 0,
    values.length ? Math.max(...values) : 0,
    narrow ? 3 : 4,
    metric.decimals
  );
  const y = (v: number) => T + (1 - (v - axis.from) / (axis.to - axis.from)) * (yb - T);
  const yTicks = axis.values;
  const tickDecimals = axis.decimals;

  // Dates: the smallest month step that leaves 40 px a label; on narrow screens long spans show years.
  const months = (t1 - t0) / (30.44 * 864e5);
  const monthStep = [1, 2, 3, 4, 6, 12].find((k) => k * ((width - L - R) / months) >= 40) ?? 12;
  const xTicks: { t: number; label: string }[] = [];
  for (let d = new Date(start.getFullYear(), start.getMonth() + 1, 1); d.getTime() <= t1; d.setMonth(d.getMonth() + 1)) {
    const m = d.getMonth();
    if (monthStep === 12 ? m !== 0 : m % monthStep !== 0) continue;
    if (narrow && monthStep >= 6 && m !== 0 && months > 14) continue;
    const xx = x(d.getTime());
    if (xx < L + 10 || xx > width - R - 10) continue;
    xTicks.push({ t: d.getTime(), label: m === 0 ? String(d.getFullYear()) : MONTHS[m] });
  }

  // The line: steps through the points that have this number, holding the last one to today.
  const drawn = points
    .map((p) => ({ p, v: p[metric.key] }))
    .filter((d): d is { p: TimelinePoint; v: number } => d.v !== null)
    .map((d) => ({ ...d, px: x(Date.parse(d.p.at)), py: y(d.v) }));
  let line = "";
  drawn.forEach((d, i) => {
    line += i === 0 ? `M${d.px},${d.py}` : ` H${d.px} V${d.py}`;
  });
  if (drawn.length) line += ` H${x(t1)}`;
  const area = drawn.length > 1 ? `${line} V${yb} H${drawn[0].px} Z` : "";

  // 5★ marks in the span (one from the last minute, ahead of the page's clock, sits at today),
  // with the earlier ones counted.
  const inSpan = fiveStars.filter((f) => f.date.getTime() >= t0);
  const markX = (f: TimelineFiveStar) => x(Math.min(f.date.getTime(), t1));
  const earlier = fiveStars.length - inSpan.length;
  const laneY = yb + 28;
  const rows = laneRows(inSpan.map(markX), narrow ? 9 : 10, maxRows);
  const current = Math.min(activeMark, Math.max(0, inSpan.length - 1));
  const moveMark = (e: React.KeyboardEvent, i: number) => {
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? i + 1
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? i - 1
      : e.key === "Home" ? 0
      : e.key === "End" ? inSpan.length - 1
      : null;
    if (next === null) return;
    e.preventDefault();
    const to = Math.min(Math.max(next, 0), inSpan.length - 1);
    setActiveMark(to);
    marks.current[to]?.focus();
  };
  const r = narrow ? 4.5 : 5.5;

  const show = (px: number, py: number, body: React.ReactNode) => setTip({ x: px, y: py, body });
  const hide = () => setTip(null);
  const change = (i: number) => {
    const v = drawn[i].v;
    if (i === 0) return drawn[i].p.seeded ? "First point, from your upload before 1.4" : "First upload";
    const d = Number((v - drawn[i - 1].v).toFixed(metric.decimals));
    return `${d >= 0 ? "+" : "−"}${formatValue(Math.abs(d), metric.decimals)} since ${dateLabel(new Date(drawn[i - 1].p.at))}`;
  };

  return (
    <div ref={box} className="relative" onMouseLeave={hide}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block overflow-visible"
          role="group"
          aria-label={`${metric.label} over time, ${points.length} upload${points.length === 1 ? "" : "s"}${
            fiveStars.length ? `, with ${inSpan.length} 5★ pull${inSpan.length === 1 ? "" : "s"}` : ""
          }. Every number is in the table below.`}
        >
          {yTicks.map((v, i) => (
            <g key={v}>
              <line x1={L} x2={width - R} y1={y(v)} y2={y(v)} strokeWidth={1} className="stroke-line/35" />
              {narrow ? (
                i > 0 && (
                  <text x={L} y={y(v) - 4} className="fill-muted-foreground text-[11px] tabular-nums">
                    {formatValue(v, tickDecimals)}
                  </text>
                )
              ) : (
                <text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
                  {formatValue(v, tickDecimals)}
                </text>
              )}
            </g>
          ))}
          <line x1={L} x2={width - R} y1={yb} y2={yb} strokeWidth={1} className="stroke-line" />
          {xTicks.map(({ t, label }) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={yb} y2={yb + 4} strokeWidth={1} className="stroke-line" />
              <text x={x(t)} y={yb + 16} textAnchor="middle" className="fill-muted-foreground text-[11px]">
                {label}
              </text>
            </g>
          ))}

          {area && <path d={area} className="fill-gold/15" />}
          {line && <path d={line} fill="none" strokeWidth={2.5} strokeLinejoin="round" className="stroke-gold" />}
          {drawn.map((d, i) => (
            <g
              key={d.p.at}
              tabIndex={0}
              role="img"
              aria-label={`${dateLabel(new Date(d.p.at))}: ${formatValue(d.v, metric.decimals)}. ${change(i)}`}
              className="group cursor-default outline-none"
              onMouseEnter={() => show(d.px, d.py - 10, pointTip(d.v, d.p, i))}
              onMouseLeave={hide}
              onFocus={() => show(d.px, d.py - 10, pointTip(d.v, d.p, i))}
              onBlur={hide}
            >
              <circle cx={d.px} cy={d.py} r={12} fill="transparent" />
              <circle
                cx={d.px}
                cy={d.py}
                r={5}
                strokeWidth={2.5}
                className="fill-card stroke-gold group-hover:stroke-foreground group-focus-visible:stroke-foreground"
              />
            </g>
          ))}

          {fiveStars.length > 0 && !narrow && (
            <text x={L - 6} y={laneY + 4} textAnchor="end" className="fill-muted-foreground text-[11px] font-bold">
              5★
            </text>
          )}
          {inSpan.map((f, i) => {
            const fx = markX(f);
            const fy = laneY + rows[i] * 9;
            const body = (
              <span className="flex items-center gap-2.5">
                {f.icon && (
                  // eslint-disable-next-line @next/next/no-img-element -- a 36 px icon inside a hover card
                  <img src={f.icon} alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-full bg-muted object-cover" />
                )}
                <span>
                  <span className="block text-[13px] font-semibold">{f.name}</span>
                  <span className="block">{f.day}</span>
                  <span className="block opacity-80">{f.banner}</span>
                </span>
              </span>
            );
            return (
              <g
                key={f.id}
                ref={(el) => {
                  marks.current[i] = el;
                }}
                tabIndex={i === current ? 0 : -1}
                role="img"
                aria-label={`${f.name}, 5★ ${f.type.toLowerCase()}, ${f.day}, ${f.banner}${
                  i === current ? `. ${i + 1} of ${inSpan.length} 5★ pulls; the arrow keys move between them` : ""
                }`}
                className="group cursor-default outline-none"
                onMouseEnter={() => show(fx, fy - 8, body)}
                onMouseLeave={hide}
                onFocus={() => {
                  setActiveMark(i);
                  show(fx, fy - 8, body);
                }}
                onBlur={hide}
                onKeyDown={(e) => moveMark(e, i)}
              >
                <rect x={fx - 7} y={fy - 7} width={14} height={14} fill="transparent" />
                <rect
                  x={fx - r}
                  y={fy - r}
                  width={r * 2}
                  height={r * 2}
                  transform={`rotate(45 ${fx} ${fy})`}
                  strokeWidth={f.type === "Weapon" ? 1.8 : 1.5}
                  className={cn(
                    "group-hover:stroke-foreground group-focus-visible:stroke-foreground",
                    f.type === "Weapon" ? "fill-card stroke-gold" : "fill-gold stroke-card"
                  )}
                />
              </g>
            );
          })}
          {earlier > 0 && (
            <text x={L} y={laneY + (maxRows - 1) * 9 + 16} className="fill-gold text-[11px] font-bold">
              +{earlier} earlier
            </text>
          )}
        </svg>
      )}
      {tip && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 -translate-y-full whitespace-nowrap border border-rail-line bg-rail px-2.5 py-2 text-xs text-rail-foreground shadow-pop"
          style={{ left: Math.min(Math.max(0, tip.x - 80), Math.max(0, width - 200)), top: tip.y }}
        >
          {tip.body}
        </div>
      )}
    </div>
  );

  function pointTip(v: number, p: TimelinePoint, i: number) {
    return (
      <>
        <span className="block text-[13px] font-semibold">
          {formatValue(v, metric.decimals)} · {metric.label}
        </span>
        <span className="block">{dateLabel(new Date(p.at))} upload</span>
        <span className="block opacity-80">{change(i)}</span>
      </>
    );
  }
}

import { DAY, type axisTicks } from "@/lib/genshin/timeline";
import { MONTHS } from "@/lib/months";

/** A number as the Timeline shows it, with that many decimals. */
export const formatValue = (v: number, decimals: number) =>
  v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** A change with its sign: "+3" or "−1.5". */
export const formatChange = (d: number, decimals: number) => `${d >= 0 ? "+" : "−"}${formatValue(Math.abs(d), decimals)}`;

/**
 * The grid of the Timeline tab's two charts: the numbers' lines and labels
 * (inside the plot on narrow screens), the base line, and the dates under it.
 */
export default function ChartAxes({
  axis,
  x,
  y,
  from,
  to,
  left,
  right,
  base,
  narrow,
  monthGap,
  yearsOnly = false,
}: {
  axis: ReturnType<typeof axisTicks>;
  /** Where a moment and a number go, in pixels */
  x: (t: number) => number;
  y: (v: number) => number;
  /** The chart's first and last moment */
  from: number;
  to: number;
  /** The plot's edges */
  left: number;
  right: number;
  base: number;
  narrow: boolean;
  /** Pixels a date label needs */
  monthGap: number;
  /** On a span over 14 months whose labels are at least 6 months apart, show only the years */
  yearsOnly?: boolean;
}) {
  // Dates: the smallest month step that leaves room for a label.
  const months = (to - from) / (30.44 * DAY);
  const monthStep = [1, 2, 3, 4, 6, 12].find((k) => k * ((right - left) / months) >= monthGap) ?? 12;
  const xTicks: { t: number; label: string }[] = [];
  const start = new Date(from);
  for (let d = new Date(start.getFullYear(), start.getMonth() + 1, 1); d.getTime() <= to; d.setMonth(d.getMonth() + 1)) {
    const m = d.getMonth();
    if (monthStep === 12 ? m !== 0 : m % monthStep !== 0) continue;
    if (yearsOnly && monthStep >= 6 && m !== 0 && months > 14) continue;
    const xx = x(d.getTime());
    if (xx < left + 10 || xx > right - 10) continue;
    xTicks.push({ t: d.getTime(), label: m === 0 ? String(d.getFullYear()) : MONTHS[m] });
  }

  return (
    <>
      {axis.values.map((v, i) => (
        <g key={v}>
          <line x1={left} x2={right} y1={y(v)} y2={y(v)} strokeWidth={1} className="stroke-line/35" />
          {narrow ? (
            i > 0 && (
              <text x={left} y={y(v) - 4} className="fill-muted-foreground text-[11px] tabular-nums">
                {formatValue(v, axis.decimals)}
              </text>
            )
          ) : (
            <text x={left - 6} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
              {formatValue(v, axis.decimals)}
            </text>
          )}
        </g>
      ))}
      <line x1={left} x2={right} y1={base} y2={base} strokeWidth={1} className="stroke-line" />
      {xTicks.map(({ t, label }) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={base} y2={base + 4} strokeWidth={1} className="stroke-line" />
          <text x={x(t)} y={base + 16} textAnchor="middle" className="fill-muted-foreground text-[11px]">
            {label}
          </text>
        </g>
      ))}
    </>
  );
}

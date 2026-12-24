// Days as the site keeps them ("YYYY-MM-DD") and a date as it writes them. No `@/` imports, so tested files can use it.

export const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const dayText = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** A date's `YYYY-MM-DD` in the local calendar. */
export const localDay = (date: Date) => dayText(date.getFullYear(), date.getMonth(), date.getDate());

/** The same in UTC. For a server's day, shift the date by the server's offset first. */
export const utcDay = (date: Date) => dayText(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

/** Days since 1970 for a `YYYY-MM-DD` date, or NaN if it isn't a real date. */
export function dayNumber(date: string): number {
  const match = DAY_PATTERN.exec(date);
  if (!match) return NaN;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(y, m - 1, d);
  const back = new Date(time);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return NaN;
  return time / 86_400_000;
}

/** "Mar 5, 2026", in the local calendar */
export const dateLabel = (date: Date) => date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

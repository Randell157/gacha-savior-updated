/** A small plain tag for a fact, such as "3 copies", on a character's and a weapon's own page. */
export default function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-sm border border-line px-2 py-px text-[13px] text-ink-2">{children}</span>;
}

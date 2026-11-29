/**
 * Label/value rows separated by faint gold lines, as on the Profile page:
 * muted labels on the left, values and actions on the right (stacked on phones).
 */
export function DetailRows({ children }: { children: React.ReactNode }) {
  return <dl className="divide-y divide-line/45">{children}</dl>;
}

export function DetailRow({
  label,
  children,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="px-4 py-3.5 sm:grid sm:grid-cols-[13rem_1fr] sm:items-center sm:gap-4 sm:px-6">
      <dt className="text-[13px] font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm sm:mt-0">{children}</dd>
    </div>
  );
}

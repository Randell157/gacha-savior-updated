import { CenteredPage } from "@/components/PageShell";
import { cn } from "@/lib/utils";

/** A page that's only a message: a mark in a diamond, a heading, a line of text and a button (`children`). */
export default function StatusCard({
  mark,
  danger = false,
  title,
  text,
  children,
}: {
  mark: "?" | "!";
  /** Red instead of gold, when something went wrong */
  danger?: boolean;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <CenteredPage>
      <div className="frame w-full max-w-md px-6 py-8 text-center sm:px-8">
        <span
          aria-hidden="true"
          className={cn(
            "mx-auto mb-5 mt-1 grid h-11 w-11 rotate-45 place-items-center border-[1.5px]",
            danger ? "border-danger-text" : "border-gold"
          )}
        >
          <span
            className={cn("-rotate-45 font-display text-base font-semibold", danger ? "text-danger-text" : "text-gold")}
          >
            {mark}
          </span>
        </span>
        <h1 className="font-display text-[1.75rem] font-semibold tracking-[0.03em]">{title}</h1>
        <p className="mt-2 text-ink-2">{text}</p>
        {children}
      </div>
    </CenteredPage>
  );
}

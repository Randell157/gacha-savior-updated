import Link from "next/link";
import { cn } from "@/lib/utils";

const VIEWS = [
  { href: "/genshin/characters", label: "Roster" },
  { href: "/genshin/characters/collection", label: "Collection" },
] as const;

/**
 * The Roster / Collection switch beside the Characters title (option 1A from
 * `.mockups/collection-progress.html`). Two links drawn like `Segmented`, since
 * each view is its own page.
 */
export default function CharactersViewSwitch({ current }: { current: "Roster" | "Collection" }) {
  return (
    <nav aria-label="Characters views" className="inline-flex rounded-md border border-input p-0.5">
      {VIEWS.map(({ href, label }) => {
        const chosen = label === current;
        return (
          <Link
            key={href}
            href={href}
            aria-current={chosen ? "page" : undefined}
            className={cn(
              // after:-inset-y-1.5 makes each 32 px link 44 px tall to tap, as in Segmented.
              "press relative rounded-sm px-3 py-1.5 text-sm font-semibold after:absolute after:inset-x-0 after:-inset-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              chosen ? "bg-primary text-primary-foreground" : "text-ink-2 hover:bg-accent"
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

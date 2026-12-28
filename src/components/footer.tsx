import Link from "next/link";
import type { NavLink } from "@/lib/games";

const LINKS: NavLink[] = [
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/about#credits", label: "Credits" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export default function Footer() {
  return (
    <footer className="w-full border-t border-line">
      <div className="mx-auto flex max-w-page flex-col items-start gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 lg:px-[30px]">
        <p>© {new Date().getFullYear()} Gacha Savior. An unofficial fan project, not affiliated with HoYoverse.</p>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-3 gap-y-0">
          {LINKS.map((link, i) => (
            <span key={link.href} className="inline-flex items-center gap-3">
              {i > 0 && <span aria-hidden className="ornament h-1 w-1 shrink-0 rotate-45 bg-line" />}
              <Link
                href={link.href}
                className="inline-flex min-h-11 items-center underline-offset-2 hover:text-foreground hover:underline sm:min-h-0 sm:py-1"
              >
                {link.label}
              </Link>
            </span>
          ))}
        </nav>
      </div>
    </footer>
  );
}

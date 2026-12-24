import { Fragment } from "react";
import Link from "next/link";
import type { NavLink } from "@/lib/games";

const LINKS: NavLink[] = [
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/about#credits", label: "Credits" },
];

export default function Footer() {
  return (
    <footer className="w-full border-t border-line">
      <div className="mx-auto flex max-w-page flex-col items-start gap-3 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-5 lg:px-[30px]">
        <p>© {new Date().getFullYear()} Gacha Savior. An unofficial fan project, not affiliated with HoYoverse.</p>
        <nav aria-label="Footer" className="flex items-center gap-3.5">
          {LINKS.map((link, i) => (
            <Fragment key={link.href}>
              {i > 0 && <span aria-hidden className="ornament h-1 w-1 rotate-45 bg-line" />}
              <Link href={link.href} className="-my-2 py-2 underline-offset-2 hover:text-foreground hover:underline">
                {link.label}
              </Link>
            </Fragment>
          ))}
        </nav>
      </div>
    </footer>
  );
}

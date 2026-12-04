"use client";

import { usePathname } from "next/navigation";
import PageShell, { type PageShellProps } from "@/components/PageShell";
import SideArt from "@/components/SideArt";
import { useAuth } from "@/contexts/AuthContext";

/**
 * PageShell for every page under /genshin, with a breadcrumb back to the games
 * hub (the home page when signed out). The Overview page is the section's top, so it only links back to "Your
 * games". The section's pages are in the top bar (the `sections` of Genshin
 * in src/lib/games.ts). On wide screens the showcase's characters stand in the sides (`SideArt`), except
 * where `sideArt` is false: a character's own page, which already shows their art.
 */
export default function GenshinShell({ sideArt = true, ...props }: Omit<PageShellProps, "breadcrumbs" | "backdrop"> & { sideArt?: boolean }) {
  const pathname = usePathname();
  const isOverview = pathname === "/genshin";
  // Signed out there's no hub, so the first crumb is the home page, as in the top bar's game menu.
  // While sign-in is still loading, the first crumb waits, so it doesn't flip from "Home" to "Your games".
  const { user, loading } = useAuth();
  const top = loading ? [] : [user ? { label: "Your games", href: "/dashboard" } : { label: "Home", href: "/" }];
  return (
    <PageShell
      {...props}
      backdrop={sideArt ? <SideArt /> : undefined}
      breadcrumbs={[
        ...top,
        ...(isOverview ? [] : [{ label: "Genshin Impact", href: "/genshin" }]),
      ]}
    />
  );
}

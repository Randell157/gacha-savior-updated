import type { Metadata } from "next";

// The template repeats the parent's, because a plain string title would stop [key] from inheriting it.
export const metadata: Metadata = {
  title: { default: "Weapons", template: "%s · Genshin · Gacha Savior" },
  description:
    "Browse every Genshin Impact weapon you own, check refinements and spare copies, and see who has each one equipped.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

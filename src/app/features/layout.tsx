import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Features",
  description:
    "See what Gacha Savior does for Genshin Impact players: builds, Crit Value cleanup, wish pity, Pull savings, material plans and endgame checks.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

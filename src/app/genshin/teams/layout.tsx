import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My teams",
  description:
    "Build 4-character Genshin Impact teams and group them into Spiral Abyss or Stygian Onslaught lineups to check for repeats and missing gear.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

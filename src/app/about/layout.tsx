import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description:
    "About Gacha Savior, an unofficial fan project for organizing your Genshin Impact account, with credits for the game data and tools it uses.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

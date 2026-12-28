import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms",
  description: "The short, plain rules for using Gacha Savior, a free and unofficial Genshin Impact account tracker made by a fan.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

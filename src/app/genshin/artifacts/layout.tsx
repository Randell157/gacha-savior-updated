import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Artifacts",
  description:
    "Browse your Genshin Impact artifacts, check their Crit Value scores and find unlocked fodder (spare pieces) to clean up.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

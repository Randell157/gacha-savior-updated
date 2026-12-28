import type { Metadata } from "next";

// The template repeats the parent's, because a plain string title would stop year/ from inheriting it.
export const metadata: Metadata = {
  title: { default: "Wishes", template: "%s · Genshin · Gacha Savior" },
  description:
    "Track your Genshin Impact wish history, 5★ pity, 50/50 record, past banners and Pull savings, all in one place.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

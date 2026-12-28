import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Timeline",
  description:
    "See how your Genshin Impact account has grown over time across uploads, owned dates and wish milestones.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

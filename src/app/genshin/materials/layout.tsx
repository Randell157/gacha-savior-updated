import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Materials",
  description:
    "Check every Genshin Impact material in your bag, browse local specialties by region and see which characters or weapons need them.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

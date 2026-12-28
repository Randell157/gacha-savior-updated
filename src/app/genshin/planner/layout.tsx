import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Planner",
  description:
    "Plan Genshin Impact character and weapon upgrades, check missing materials and see which domains are open today.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

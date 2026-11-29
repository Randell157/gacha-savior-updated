import type { Metadata } from "next";

// The design system page is for development only: not linked anywhere, never indexed.
export const metadata: Metadata = { title: "Design system", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

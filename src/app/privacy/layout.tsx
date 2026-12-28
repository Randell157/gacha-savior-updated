import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "What Gacha Savior saves about your account and Genshin Impact uploads, what stays in your browser and how to delete your data.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

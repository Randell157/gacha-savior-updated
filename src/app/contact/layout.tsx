import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact Gacha Savior with a question, idea or bug report about the Genshin Impact tracker. Use the form, email or GitHub Issues.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

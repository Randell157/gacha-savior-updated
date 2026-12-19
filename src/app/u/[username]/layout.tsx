import type { Metadata } from "next";
import { loadPublicProfileTitle } from "@/lib/publicProfileMeta";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const name = await loadPublicProfileTitle(username);
  const title = name ? `${name}'s showcase` : "Public profile";
  const description = name
    ? `View ${name}'s Genshin Impact showcase on Gacha Savior.`
    : "Genshin Impact showcase on Gacha Savior.";
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title: `${title} · Gacha Savior`,
      description,
    },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

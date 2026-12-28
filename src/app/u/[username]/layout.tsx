import type { Metadata, ResolvingMetadata } from "next";
import { loadPublicProfileTitle } from "@/lib/publicProfileMeta";

export async function generateMetadata(
  { params }: { params: Promise<{ username: string }> },
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { username } = await params;
  const [name, previous] = await Promise.all([loadPublicProfileTitle(username), parent]);
  const title = name ? `${name}'s showcase` : "Public profile";
  const description = name
    ? `View ${name}'s Genshin Impact showcase on Gacha Savior.`
    : "Genshin Impact showcase on Gacha Savior.";
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: "Gacha Savior",
      title: `${title} · Gacha Savior`,
      description,
      images: previous.openGraph?.images,
    },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

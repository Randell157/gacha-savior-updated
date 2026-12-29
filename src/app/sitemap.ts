import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteUrl";

const PUBLIC_PATHS: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/features", priority: 0.9, changeFrequency: "monthly" },
  { path: "/genshin/characters", priority: 0.8, changeFrequency: "weekly" },
  { path: "/genshin/endgame", priority: 0.8, changeFrequency: "weekly" },
  { path: "/genshin/teams", priority: 0.7, changeFrequency: "monthly" },
  { path: "/genshin/wishes", priority: 0.7, changeFrequency: "monthly" },
  { path: "/genshin/artifacts", priority: 0.7, changeFrequency: "monthly" },
  { path: "/genshin/planner", priority: 0.7, changeFrequency: "monthly" },
  { path: "/genshin/weapons", priority: 0.6, changeFrequency: "monthly" },
  { path: "/genshin/materials", priority: 0.6, changeFrequency: "monthly" },
  { path: "/genshin/timeline", priority: 0.6, changeFrequency: "monthly" },
  { path: "/about", priority: 0.6, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.4, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.4, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map(({ path, priority, changeFrequency }) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency,
    priority,
  }));
}

import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteUrl";

/**
 * Allows public pages to be indexed and points search engines to the sitemap.
 * Public profiles (`/u/*`), `/offline` and `/dev/design` are intentionally NOT
 * disallowed here so crawlers can read their `noindex` meta tags.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/dashboard", "/profile", "/login", "/create-account", "/forgot-password"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

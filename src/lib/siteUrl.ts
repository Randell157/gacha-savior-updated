const DEFAULT_SITE_URL = "https://gacha-savior-updated.vercel.app";

/** Canonical site origin used for metadataBase, robots.txt and sitemap.xml. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, "");

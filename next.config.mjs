import packageJson from "./package.json" with { type: "json" };

const isDev = process.env.NODE_ENV === "development";
const useEmulators = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";

// Content-Security-Policy: the site loads only from itself, plus the Firebase
// addresses the browser really talks to (Auth's sign-in and token refresh,
// Firestore). Fonts and images are served by the site; profile pictures and
// the saved card images are data: and blob: URLs. Inline scripts and styles
// stay allowed because Next.js's static pages need them without a nonce (a
// nonce would make every page render on each visit). When the site starts
// using a new outside address, add it here (see docs/ARCHITECTURE.md).
const firebaseOrigins = [
  "https://identitytoolkit.googleapis.com",
  "https://securetoken.googleapis.com",
  "https://firestore.googleapis.com",
];
// The emulators (dev:emu and the end-to-end tests) answer on local ports.
const emulatorOrigins = useEmulators ? ["http://127.0.0.1:9099", "http://127.0.0.1:8080"] : [];

const contentSecurityPolicy = [
  "default-src 'self'",
  // The dev server needs eval for React's debugging; production doesn't.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' data: blob: ${[...firebaseOrigins, ...emulatorOrigins].join(" ")}`,
  "frame-src 'none'",
  "object-src 'none'",
  // The service worker, public/sw.js.
  "worker-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Turn off Next.js upgrade reminders and its managed AGENTS.md upgrade block;
  // package updates in this repo run only when the owner asks.
  experimental: {
    agentUpgrade: false,
  },
  // A new value for each build, written into the site's scripts: it's in the
  // service worker's address, so each deploy replaces the pages the last one saved.
  // SITE_VERSION is for the UIGF download: a page that imports package.json
  // sends the whole file, dependency list and all, to the browser.
  env: { SITE_BUILD: Date.now().toString(36), SITE_VERSION: packageJson.version },
  // The Genshin pages moved under /genshin when the games hub was added.
  // Keep the old addresses working for bookmarks and links.
  async redirects() {
    return [
      { source: "/characters", destination: "/genshin/characters", permanent: true },
      { source: "/characters/:key", destination: "/genshin/characters/:key", permanent: true },
      { source: "/weapons", destination: "/genshin/weapons", permanent: true },
      { source: "/artifacts", destination: "/genshin/artifacts", permanent: true },
    ];
  },
  // Browser protections for every page. Vercel adds HTTPS-only (HSTS) itself.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Other sites can't show the site inside a frame (clickjacking).
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      // Browsers always ask whether the service worker changed.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;

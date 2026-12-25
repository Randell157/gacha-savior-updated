// The service worker: keeps the pages a player has opened, so they still open
// with no connection. Hand-written, no packages. See "Offline" in
// docs/ARCHITECTURE.md; src/lib/sw.test.ts runs this file against a fake browser.
//
// It's registered as /sw.js?v={build} (src/components/ServiceWorker.tsx), in
// production builds only. Each build has its own address, so a deploy installs a
// new worker, which takes over at once and deletes the caches of the old one.
const VERSION = new URL(self.location.href).searchParams.get("v") || "none";
/** The HTML of pages the player opened. Logging out deletes it (src/lib/savedPages.ts). */
const PAGES = `gs-pages-${VERSION}`;
/** Scripts, styles, fonts and images, and the pages in ALWAYS. */
const ASSETS = `gs-assets-${VERSION}`;
/** Saved when the worker installs: they have to open even if they were never visited. None holds anything personal. */
const ALWAYS = ["/offline", "/login", "/create-account", "/forgot-password"];
/** The most files ASSETS keeps; the oldest go first. */
const MAX_ASSETS = 1500;

const sameOrigin = (url) => url.origin === self.location.origin;

/** Files that are safe to keep: never /api/ or another site's, nor a public profile, whose name may end in ".png". */
function isAsset(url) {
  return (
    sameOrigin(url) &&
    (url.pathname.startsWith("/_next/static/") ||
      url.pathname === "/_next/image" ||
      url.pathname.startsWith("/sample-data/test-account/") ||
      (!url.pathname.startsWith("/u/") && /\.(png|webp|jpe?g|svg|woff2?|webmanifest)$/.test(url.pathname)))
  );
}

/** What the router asks for when moving inside the site: page data, never a file to keep. */
const isPageData = (request, url) => url.searchParams.has("_rsc") || request.headers.has("rsc");

/** Only an answer that says it's a file: a page or page data under a file's address isn't kept. */
const isFile = (response) =>
  /^((image|font|application)\/|text\/(css|javascript))/.test(response.headers.get("content-type") || "");

/** Hashed names: the content behind one never changes, so there's nothing to check for. */
const isHashed = (url) => url.pathname.startsWith("/_next/static/");

/**
 * Only a plain, finished page. The home page's redirect to /dashboard
 * (src/proxy.ts) and error pages are never kept.
 */
function isSavablePage(response) {
  return (
    response.ok &&
    response.type === "basic" &&
    !response.redirected &&
    (response.headers.get("content-type") || "").includes("text/html")
  );
}

/** The scripts, styles and fonts a page's HTML names. */
function assetsIn(html) {
  return [...new Set(html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) || [])];
}

// Pages are kept by path alone (their HTML is the same whatever the ?query says),
// and `ignoreVary` because Next.js varies them on headers a saved copy doesn't have.
const lookUp = async (cacheName, key) => (await caches.open(cacheName)).match(key, { ignoreVary: true });
const savedPage = async (path) => (await lookUp(PAGES, path)) || lookUp(ASSETS, path);

/** Keeps files that aren't kept yet. One that fails is skipped, and fetched when it's next needed, unless `all` must be there. */
async function saveAssets(addresses, all = false) {
  const cache = await caches.open(ASSETS);
  await Promise.all(
    addresses.map(async (address) => {
      try {
        const url = new URL(address, self.location.origin);
        if (!isAsset(url) || (await cache.match(url.href, { ignoreVary: true }))) return;
        // Without this Next.js sends pictures as JPEG, and a portrait's see-through part turns black.
        const response = await fetch(url.href, { headers: { accept: "image/webp,*/*" } });
        if (!response.ok || !isFile(response)) throw new Error(`${url.pathname}: ${response.status}`);
        await cache.put(url.href, response);
      } catch (error) {
        // Offline, or the file is gone.
        if (all) throw error;
      }
    })
  );
}

/** Fetches a page and keeps it with the files it names; `all` as in saveAssets. */
async function savePage(path, cacheName, all = false) {
  const response = await fetch(path, { redirect: "manual", cache: "no-cache" });
  if (!isSavablePage(response)) return false;
  const html = await response.clone().text();
  await (await caches.open(cacheName)).put(path, response);
  await saveAssets(assetsIn(html), all);
  return true;
}

async function trimAssets() {
  const cache = await caches.open(ASSETS);
  const keys = await cache.keys();
  // Scripts, styles, fonts and the ALWAYS pages stay; images are what piles up.
  const images = keys.filter((request) => {
    const url = new URL(request.url);
    return !isHashed(url) && !ALWAYS.includes(url.pathname);
  });
  await Promise.all(images.slice(0, Math.max(0, keys.length - MAX_ASSETS)).map((request) => cache.delete(request)));
}

/** Network first, so a new deploy shows on the next visit; the saved copy only when there's no connection. */
async function openPage(event, url) {
  let response;
  try {
    response = await fetch(event.request);
  } catch {
    return openSavedPage(url);
  }
  if (isSavablePage(response)) {
    const copy = response.clone();
    event.waitUntil(caches.open(PAGES).then((cache) => cache.put(url.pathname, copy)));
  } else if (url.pathname === "/" && response.type === "opaqueredirect") {
    // Signed in: the home page now leads to the dashboard, so a copy from before logging in is wrong.
    event.waitUntil(caches.open(PAGES).then((cache) => cache.delete("/")));
  }
  return response;
}

async function openSavedPage(url) {
  const saved = await savedPage(url.pathname);
  if (saved) return saved;
  // The installed app opens at "/", which leads signed-in players to the dashboard.
  if (url.pathname === "/" && (await savedPage("/dashboard"))) return Response.redirect("/dashboard", 302);
  if (url.pathname === "/offline") return Response.error();
  // A redirect, not the page itself in place: the page would show under another
  // page's address, and React would find the wrong links in the top bar.
  return Response.redirect(`/offline?from=${encodeURIComponent(url.pathname + url.search)}`, 302);
}

/** Files already checked for a newer one since the worker started: once is enough, however many pages show them. */
const checked = new Set();

/** The kept file at once, checked for a newer one in the background (stale-while-revalidate). */
async function openAsset(event, url) {
  const cache = await caches.open(ASSETS);
  const saved = await cache.match(url.href, { ignoreVary: true });
  if (saved && (isHashed(url) || checked.has(url.href))) return saved;
  // Not `event.request`, which the browser cancels when the player leaves the page: the file would
  // never be kept. Next.js picks an image's format from Accept, so that goes along.
  const accept = event.request.headers.get("accept") || "*/*";
  const fresh = fetch(url.href, { headers: { accept } }).then(async (response) => {
    if (response.status === 200 && response.type === "basic" && isFile(response)) {
      await cache.put(url.href, response.clone());
      if (saved) checked.add(url.href);
    }
    return response;
  });
  event.waitUntil(fresh.catch(() => {}));
  if (!saved) {
    // A picture that never came into view: the site's own stand-in, rather than a broken image.
    // By address, since saving a card as an image fetches its pictures itself.
    if (url.pathname !== "/_next/image" && !/\.(png|webp|jpe?g|svg)$/.test(url.pathname)) return fresh;
    return fresh.catch(async (error) => {
      const placeholder = await cache.match("/placeholder.svg", { ignoreVary: true });
      if (placeholder) return placeholder;
      throw error;
    });
  }
  return saved;
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  // All of it or nothing: a worker that installed with half its files would take over from a complete
  // one and delete what that one kept. If this fails, the old one stays and the browser tries again later.
  event.waitUntil(
    Promise.all([...ALWAYS.map((path) => savePage(path, ASSETS, true)), saveAssets(["/placeholder.svg"], true)]).then((saved) => {
      if (saved.includes(false)) throw new Error("The offline pages couldn't be saved.");
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => name.startsWith("gs-") && name !== PAGES && name !== ASSETS).map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (!sameOrigin(url) || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") event.respondWith(openPage(event, url));
  else if (!isPageData(request, url) && isAsset(url)) event.respondWith(openAsset(event, url));
});

// The page says which one it is after each move inside the site, since those
// don't load any HTML, and on a first visit, before this worker was in charge.
self.addEventListener("message", (event) => {
  const { type, path, assets } = event.data || {};
  if (type !== "save-page" || typeof path !== "string") return;
  const url = new URL(path, self.location.origin);
  if (!sameOrigin(url) || url.pathname.startsWith("/api/")) return;
  event.waitUntil(
    (async () => {
      if (!(await savedPage(url.pathname))) await savePage(url.pathname, PAGES).catch(() => {});
      if (Array.isArray(assets)) await saveAssets(assets.filter((a) => typeof a === "string"));
      await trimAssets();
    })()
  );
});

// The pages the service worker (public/sw.js) keeps for offline use, seen from
// the page's side. The cache names start with "gs-" there too.

const hasCaches = () => typeof window !== "undefined" && "caches" in window;

async function deleteCaches(prefix: string) {
  if (!hasCaches()) return;
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(prefix)).map((name) => caches.delete(name)));
}

/** Logging out: the pages that were opened go. The scripts and images stay; they hold nothing personal. */
export async function clearSavedPages() {
  try {
    await deleteCaches("gs-pages-");
  } catch (error) {
    console.error("Clearing the saved pages failed:", error);
  }
}

export async function isPageSaved(path: string): Promise<boolean> {
  if (!hasCaches()) return false;
  try {
    return !!(await caches.match(path, { ignoreVary: true }));
  } catch {
    return false;
  }
}

/**
 * Takes the service worker and everything it kept off this address. A
 * production build tried on localhost:3000 leaves its worker there, and it would
 * hand old files to a later `npm run dev`.
 */
export async function removeServiceWorker() {
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
    await deleteCaches("gs-");
  } catch (error) {
    console.error("Removing the service worker failed:", error);
  }
}

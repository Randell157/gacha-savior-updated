import { isOffline } from "./connection";

/**
 * Offline, moves with a full page load, which the service worker answers with the
 * saved page or /offline. The router would first ask the server for page data and
 * log an error, and could open a page whose scripts were never saved. False (and
 * nothing done) when online or with no worker, so the caller uses the router.
 */
export function loadSavedPage(path: string, { replace = false } = {}): boolean {
  if (!isOffline() || !navigator.serviceWorker?.controller) return false;
  if (replace) window.location.replace(path);
  else window.location.assign(path);
  return true;
}

/** Does the same for a pressed link. For a capturing listener on the document, before Next.js sees the press. */
export function openLinkOffline(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  if (!link?.href || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
  const url = new URL(link.href);
  if (url.origin !== window.location.origin) return;
  // A jump within the page needs no page load.
  if (url.hash && url.pathname === window.location.pathname && url.search === window.location.search) return;
  if (loadSavedPage(url.href)) event.preventDefault();
}

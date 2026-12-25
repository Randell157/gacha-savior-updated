// A hint, not a login: "this browser was signed in last time". The proxy
// (src/proxy.ts) reads it to send signed-in visitors from the home page
// straight to /dashboard on the server, so the home page doesn't flash
// while Firebase reads the saved login. It holds no account data, and
// every page still checks the real login (RequireAuth).
export const SIGNED_IN_COOKIE = "gs_signed_in";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Whether this browser was signed in last time. */
export function hasSignedInCookie() {
  return typeof document !== "undefined" && document.cookie.split("; ").includes(`${SIGNED_IN_COOKIE}=1`);
}

/** Called by AuthContext each time Firebase reports who is signed in, and by endSession right after signing out. */
export function setSignedInCookie(signedIn: boolean) {
  if (typeof document === "undefined") return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = signedIn
    ? `${SIGNED_IN_COOKIE}=1; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax${secure}`
    : `${SIGNED_IN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}

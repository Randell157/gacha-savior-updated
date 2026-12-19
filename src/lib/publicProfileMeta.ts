import "server-only";

import { canBePublicProfileId } from "@/lib/genshin/publicProfile";
import { usernameProblem } from "@/lib/usernames";
import { safeDecode } from "@/lib/utils";

/**
 * Server-side lookup of a public profile's display name for link previews
 * (Open Graph / `<title>`). Returns null when missing, invalid or unreachable
 * so the page falls back to a generic title.
 */
export async function loadPublicProfileTitle(rawUsername: string): Promise<string | null> {
  const name = safeDecode(rawUsername).trim();
  if (!canBePublicProfileId(name)) return null;
  try {
    const { adminDb } = await import("@/lib/firebaseAdmin");
    const snap = await adminDb.collection("publicProfiles").doc(name.toLowerCase()).get();
    if (!snap.exists) return null;
    const shown = snap.data()?.username;
    return typeof shown === "string" && !usernameProblem(shown.trim()) ? shown.trim() : null;
  } catch {
    return null;
  }
}

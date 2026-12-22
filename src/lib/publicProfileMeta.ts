import "server-only";

import { canBePublicProfileId } from "@/lib/genshin/publicProfile";
import { TitleCache } from "@/lib/titleCache";
import { usernameProblem } from "@/lib/usernames";
import { safeDecode } from "@/lib/utils";

/** Repeat visits and link-preview bots are answered from here, so they don't use up Firestore's free daily reads. */
const titles = new TitleCache();

/**
 * Server-side lookup of a public profile's display name for link previews
 * (Open Graph / `<title>`). Returns null when missing, invalid or unreachable
 * so the page falls back to a generic title. Remembered for a minute, so a
 * profile just renamed or switched off can keep its name in the title that long.
 */
export async function loadPublicProfileTitle(rawUsername: string): Promise<string | null> {
  const name = safeDecode(rawUsername).trim();
  if (!canBePublicProfileId(name)) return null;
  const id = name.toLowerCase();
  return titles.get(id, Date.now(), async () => {
    const { adminDb } = await import("@/lib/firebaseAdmin");
    const shown = (await adminDb.collection("publicProfiles").doc(id).get()).data()?.username;
    return typeof shown === "string" && !usernameProblem(shown.trim()) ? shown.trim() : null;
  });
}

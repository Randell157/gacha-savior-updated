import {
  doc,
  runTransaction,
  serverTimestamp,
  writeBatch,
  type DocumentData,
  type DocumentReference,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { readDoc } from "@/lib/readDoc";
import { saveWhenOnline, untilSaved } from "@/lib/savedData";
import { loadGenshin, saveShown, type ShownChange, type StoredGenshin } from "@/lib/genshin/firestoreStore";
import {
  canBePublicProfileId,
  parsePublicProfile,
  publicShowcase,
  type PublicProfileData,
} from "@/lib/genshin/publicProfile";

// publicProfiles/{lowercased username}: the copy of a player's showcases that
// anyone with the link can read. It exists only while users/{uid}.publicProfile
// is true, which firestore.rules checks on every write. Each change is part of
// the batch or transaction that saves the private data, so both are saved or
// neither is. Renaming and deleting an account move and delete it in their API
// routes.

/** The profile picture fields, the same ones as in users/{uid} */
export interface PublicPicture {
  avatar: string | null;
  avatarImage: string | null;
}

/** Whose copy it is. No uid or email: anyone can read the document. */
export interface PublicOwner extends PublicPicture {
  /** As typed; its lowercase form is the document's name */
  username: string;
}

const publicRef = (username: string) => doc(db, "publicProfiles", username.toLowerCase());

/** Whose copy it is, from users/{uid} */
const ownerOf = ({ username, avatar, avatarImage }: DocumentData): PublicOwner => ({
  username,
  avatar: avatar ?? null,
  avatarImage: avatarImage ?? null,
});

/** The parts of a saved upload the copy is made from */
type Shown = Pick<StoredGenshin, "data" | "showcases" | "showcaseOptions" | "travelerElement">;

/** Adds writing the whole copy to a batch or transaction. */
export function writePublicCopy(
  writer: { set: (ref: DocumentReference, data: DocumentData) => unknown },
  { username, avatar, avatarImage }: PublicOwner,
  { data, showcases, showcaseOptions, travelerElement }: Shown
) {
  writer.set(publicRef(username), {
    username,
    avatar,
    avatarImage,
    ...publicShowcase(data, showcases, showcaseOptions, travelerElement),
    updatedAt: serverTimestamp(),
  });
}

/** Adds switching the profile off, and deleting the copy, to a batch or transaction. */
export function removePublicCopy(
  writer: {
    update: (ref: DocumentReference, data: { publicProfile: boolean }) => unknown;
    delete: (ref: DocumentReference) => unknown;
  },
  uid: string,
  username: string
) {
  writer.update(doc(db, "users", uid), { publicProfile: false });
  writer.delete(publicRef(username));
}

/** Publishes the upload as saved now, which may be newer than what this tab loaded. */
export async function turnOnPublicProfile(uid: string) {
  await untilSaved(
    runTransaction(db, async (transaction) => {
      const profileRef = doc(db, "users", uid);
      const [saved, profile] = await Promise.all([
        loadGenshin(uid, (ref) => transaction.get(ref)),
        transaction.get(profileRef),
      ]);
      if (!saved || !profile.exists()) throw new Error("There's no upload to show.");
      transaction.update(profileRef, { publicProfile: true });
      writePublicCopy(transaction, ownerOf(profile.data()), saved);
    })
  );
}

/**
 * Saves a showcase change and the public copy together. The name and picture
 * come from the account as it is now, so an edit that waited can't bring back a
 * picture removed meanwhile, and nothing is published if the profile was
 * switched off.
 */
export function saveShownPublicly(uid: string, change: ShownChange) {
  return saveShown(uid, change, (transaction, saved, profile) => {
    if (profile.publicProfile === true) writePublicCopy(transaction, ownerOf(profile), saved);
  });
}

export async function turnOffPublicProfile(uid: string, username: string) {
  const batch = writeBatch(db);
  removePublicCopy(batch, uid, username);
  await batch.commit();
}

/**
 * Saves the profile picture, in the public copy too while the public profile is
 * on. That's read with the save, since another tab may have just switched it.
 * The copy's date stays: it says how current the builds are.
 */
export async function savePicture(uid: string, picture: PublicPicture) {
  await saveWhenOnline(() =>
    runTransaction(db, async (transaction) => {
      const profileRef = doc(db, "users", uid);
      const profile = (await transaction.get(profileRef)).data();
      if (!profile) throw new Error("The account has no profile.");
      transaction.update(profileRef, { ...picture });
      if (profile.publicProfile === true) transaction.update(publicRef(profile.username), { ...picture });
    })
  );
}

export type PublicProfileLoad =
  | { status: "ok"; profile: PublicProfileData }
  | { status: "missing" }
  | { status: "error" };

/**
 * Reads a public profile by username (any capitals). Returns "missing" for
 * unknown, unpublished, invalid or malformed profiles so the page gives the
 * same answer either way.
 */
export async function loadPublicProfile(rawUsername: string): Promise<PublicProfileLoad> {
  const trimmed = rawUsername.trim();
  if (!canBePublicProfileId(trimmed)) return { status: "missing" };
  try {
    const snapshot = await readDoc(publicRef(trimmed));
    if (!snapshot.exists()) return { status: "missing" };
    const profile = parsePublicProfile(snapshot.data());
    return profile ? { status: "ok", profile } : { status: "missing" };
  } catch (error) {
    console.error("Loading public profile failed:", error);
    return { status: "error" };
  }
}

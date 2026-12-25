"use client";

import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FirebaseError } from "firebase/app";
import { useAuth } from "@/contexts/AuthContext";
import { useReconnects } from "@/hooks/useConnection";
import { untilSaved } from "@/lib/savedData";
import { isOffline } from "@/lib/connection";
import { loadFromServer } from "@/lib/readDoc";
import {
  addTimelinePoints,
  deleteGenshin,
  emptyShowcase,
  loadGenshin,
  saveGenshin,
  saveShown,
  savePlans,
  saveFarmingTicks,
  saveKeepMarks,
  saveCharacterNotes,
  saveFavorites,
  saveOwnedDates,
  type ShownChange,
  type Showcase,
  type NamedShowcase,
  DEFAULT_SHOWCASE_TITLE,
  defaultShowcases,
  type ShowcaseOptions,
  DEFAULT_SHOWCASE_OPTIONS,
  type StoredGenshin,
} from "@/lib/genshin/firestoreStore";
import { parseGoodText } from "@/lib/genshin/parseGood";
import type { GenshinData } from "@/lib/genshin/types";
import { snapshotBuilds, type BuildSnapshot } from "@/lib/genshin/showcaseBuild";
import type { SavedPlan } from "@/lib/genshin/materialPlanner";
import type { FarmingTicks } from "@/lib/genshin/farming";
import { matchKeepMarks, type KeepMark } from "@/lib/genshin/artifactCleanup";
import { alignTravelerFavorite, alignTravelerNote, type CharacterNotes } from "@/lib/genshin/characterNotes";
import { datesFromCharacters, mergeOwnedDates, type OwnedDates } from "@/lib/genshin/ownedDates";
import { summarize, type TimelinePoint } from "@/lib/genshin/timeline";
import { getCharacterRarity } from "@/lib/genshinCharacters";
import {
  removePublicCopy,
  saveShownPublicly,
  turnOffPublicProfile,
  turnOnPublicProfile,
  writePublicCopy,
} from "@/lib/publicProfileStore";

// Loads the signed-in user's Genshin upload from Firestore once per login, and
// again each time the connection comes back, and shares it with every page. Read
// it through useGenshinData(). Offline it's the copy this browser saved, and
// nothing here writes: the pages switch their controls off (useOfflineLock), and
// each setter refuses too, so a change can't show and then vanish.

export interface GenshinDataContextValue {
  data: GenshinData | null;
  /** The first showcase's slots, for the Your games card */
  showcase: Showcase;
  showcases: NamedShowcase[];
  /** The previous upload's builds, for "Since your last upload" */
  previousBuilds: BuildSnapshot | null;
  travelerElement: string | null;
  /** The showcase's display settings (element colors, CV on each piece) */
  showcaseOptions: ShowcaseOptions;
  /** The Planner tab's saved plans */
  plans: SavedPlan[];
  /** Today's farming list's ticks as saved; `currentTicks` clears ones from an earlier game day */
  farmingTicks: FarmingTicks | null;
  /** Artifacts marked Keep; `matchKeepMarks` finds which pieces they are */
  keepMarks: KeepMark[];
  /** Keep marks the last upload in this session couldn't match to a piece, so they were removed */
  droppedKeepMarks: number;
  /** True until auth has settled and the user's data has been fetched */
  loading: boolean;
  /** Set when saved data exists but couldn't be loaded */
  loadError: string | null;
  lastUploadedAt: Date | null;
  /** True right after data saved in this browser's localStorage was moved to the account */
  migratedFromLocal: boolean;
  /** Replaces the saved upload (keeps the showcases, settings, Traveler element, plans, Keep marks, character notes and owned dates) and adds a timeline point */
  save: (data: GenshinData) => Promise<void>;
  /** Deletes the saved upload; rejects with a message for the player if it can't */
  deleteUpload: () => Promise<void>;
  setShowcases: (showcases: NamedShowcase[]) => Promise<void>;
  setTravelerElement: (element: string) => Promise<void>;
  /** The last change to the showcases, their options or the Traveler's element couldn't be saved and was put back */
  shownSaveFailed: boolean;
  setShowcaseOptions: (options: ShowcaseOptions) => Promise<void>;
  /** Saves the plans; resolves false (and puts the old ones back) if the write fails */
  setPlans: (plans: SavedPlan[]) => Promise<boolean>;
  /** Saves the farming list's ticks; puts the old ones back if the write fails */
  setFarmingTicks: (ticks: FarmingTicks) => Promise<void>;
  /**
   * Saves the Keep marks. Resolves false when the write failed and the last
   * saved marks were put back; a failed write that a later save replaces
   * resolves true, since the later one carries the change
   */
  setKeepMarks: (marks: KeepMark[]) => Promise<boolean>;
  /** The player's own note and tags on each character */
  characterNotes: CharacterNotes;
  /** Saves every character's notes and tags; resolves false (and puts the old ones back) if the write fails */
  setCharacterNotes: (notes: CharacterNotes) => Promise<boolean>;
  /** Export keys of the characters starred as favorites */
  favorites: string[];
  /** Saves the favorites; resolves false (and puts the old ones back) if the write fails */
  setFavorites: (favorites: string[]) => Promise<boolean>;
  /** When each character was got, from the Character Archive (the Traveler under "Traveler") */
  ownedDates: OwnedDates;
  /** Adds a dates-only file's dates to the saved ones; rejects with a message for the player if it can't */
  addOwnedDates: (dates: OwnedDates) => Promise<void>;
  /** The Timeline tab's points, one per upload, oldest first */
  timeline: TimelinePoint[];
  /**
   * Switches the public profile on (publishing the showcases and their builds
   * under the username) or off (deleting that copy). Resolves false if it
   * couldn't. `publicProfile` in useAuth() says which it is now.
   */
  setPublicProfile: (on: boolean) => Promise<boolean>;
}

const NO_PLANS: SavedPlan[] = [];
const NO_MARKS: KeepMark[] = [];
const NO_NOTES: CharacterNotes = {};
const NO_FAVORITES: string[] = [];
const NO_DATES: OwnedDates = {};
const NO_POINTS: TimelinePoint[] = [];

/** The point an upload saved before the timeline existed gets, dated to that upload. */
function seedPoint(stored: StoredGenshin): TimelinePoint {
  return summarize(stored.data, stored.uploadedAt ?? new Date(), getCharacterRarity, true);
}

export const GenshinDataContext = createContext<GenshinDataContextValue | null>(null);

interface LoadedState {
  uid: string;
  stored: StoredGenshin | null;
  error: string | null;
  migratedFromLocal: boolean;
  /** Keep marks the last upload couldn't match, shown once on the cleanup view */
  droppedKeepMarks?: number;
}

// Before Firestore storage, uploads lived only in this browser's localStorage.
const legacyDataKey = (uid: string) => `genshinData_${uid}`;
const legacyShowcaseKey = (uid: string) => `genshinShowcase_${uid}`;

function readLegacyUpload(uid: string): { data: GenshinData; showcase: Showcase } | null {
  try {
    const raw = localStorage.getItem(legacyDataKey(uid));
    if (!raw) return null;
    const parsed = parseGoodText(raw);
    if (!parsed.ok) return null;
    const storedShowcase = JSON.parse(localStorage.getItem(legacyShowcaseKey(uid)) ?? "null");
    const showcase =
      Array.isArray(storedShowcase) && storedShowcase.length === emptyShowcase().length
        ? storedShowcase.map((k: unknown) => (typeof k === "string" ? k : null))
        : emptyShowcase();
    return { data: parsed.data, showcase };
  } catch {
    return null;
  }
}

function clearLegacyUpload(uid: string) {
  try {
    localStorage.removeItem(legacyDataKey(uid));
    localStorage.removeItem(legacyShowcaseKey(uid));
  } catch {
    /* storage unavailable */
  }
}

/** What the player can do about a Firestore failure; the details go to the console. */
function describeError(error: unknown) {
  if (error instanceof FirebaseError && error.code === "permission-denied") {
    return "Log out, log back in, and try again.";
  }
  return "Check your connection and try again.";
}

export function GenshinDataProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading, username, avatar, avatarImage, publicProfile } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<LoadedState | null>(null);
  /** The account whose last showcase change was put back */
  const [shownSaveFailed, setShownSaveFailed] = useState<string | null>(null);
  const reconnects = useReconnects();
  /** Counts the changes made here, so a reload can tell one was made while it was reading. */
  const edits = useRef(0);

  // While the public profile is on, each save reads the upload first, so quick changes
  // wait their turn: otherwise an earlier one could finish last and win.
  const shownSaves = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    (async () => {
      const reloading = reconnects > 0 && !isOffline();
      try {
        let stored: StoredGenshin | null;
        let before: number;
        do {
          if (reloading) await shownSaves.current;
          before = edits.current;
          stored = reloading ? await loadFromServer((get) => loadGenshin(uid, get)) : await loadGenshin(uid);
          // Read again if something changed meanwhile, or the change would leave the screen.
        } while (reloading && !cancelled && before !== edits.current);
        if (cancelled) return;
        let migratedFromLocal = false;
        // Offline, "no upload" only means none was saved here.
        if (!stored && !isOffline()) {
          const legacy = readLegacyUpload(uid);
          if (legacy) {
            stored = await saveGenshin(uid, legacy.data, [{ title: DEFAULT_SHOWCASE_TITLE, picks: legacy.showcase }], 0);
            clearLegacyUpload(uid);
            migratedFromLocal = true;
          }
        }
        if (!cancelled) {
          setState((s) => ({
            uid,
            stored,
            error: null,
            // Messages already on screen stay through a reload.
            migratedFromLocal: migratedFromLocal || (s?.uid === uid && s.migratedFromLocal),
            droppedKeepMarks: s?.uid === uid ? s.droppedKeepMarks : undefined,
          }));
        }
        // An upload from before 1.4 has no timeline: give it one point from the saved data.
        // If this write fails, the next upload adds the seeded point with its own.
        if (stored && stored.timeline.length === 0 && !cancelled && !isOffline()) {
          const seed = seedPoint(stored);
          try {
            await addTimelinePoints(uid, [seed]);
            if (!cancelled) {
              setState((s) =>
                s && s.uid === uid && s.stored && s.stored.timeline.length === 0
                  ? { ...s, stored: { ...s.stored, timeline: [seed] } }
                  : s
              );
            }
          } catch (error) {
            console.error("Seeding the timeline failed:", error);
          }
        }
      } catch (error) {
        console.error("Loading Genshin data failed:", error);
        if (!cancelled) {
          setState((s) =>
            // A reload that fails leaves what's on screen.
            reloading && s?.uid === uid && !s.error
              ? s
              : { uid, stored: null, error: describeError(error), migratedFromLocal: false }
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, reconnects]);

  // Ignore state left over from a previous login.
  const current = uid && state?.uid === uid ? state : null;

  // Whose public copy to keep up to date; null while the public profile is off.
  const publicOwner = useMemo(
    () => (publicProfile && username ? { username, avatar, avatarImage } : null),
    [publicProfile, username, avatar, avatarImage]
  );

  const saveShownChange = useCallback(
    (uid: string, change: ShownChange) => {
      if (!publicOwner) return saveShown(uid, change);
      const saving = untilSaved(shownSaves.current.then(() => saveShownPublicly(uid, change)));
      shownSaves.current = saving.catch(() => {});
      return saving;
    },
    [publicOwner]
  );

  const loadFailed = !!current?.error;
  const save = useCallback(
    async (data: GenshinData) => {
      if (!uid) throw new Error("Not signed in");
      if (isOffline()) throw new Error(describeError(null));
      // Without what's saved now, the showcases, plans and notes would be replaced by empty ones.
      if (loadFailed) throw new Error("Your saved data couldn't be opened, so nothing was replaced. Reload the page and try again.");
      edits.current++;
      const previous = current?.stored;
      const showcases = previous?.showcases ?? defaultShowcases();
      const travelerElement = previous?.travelerElement ?? null;
      const showcaseOptions = previous?.showcaseOptions ?? DEFAULT_SHOWCASE_OPTIONS;
      // Marks follow their pieces into the new upload; ones that can't be found are dropped.
      const keep = matchKeepMarks(previous?.keepMarks ?? [], data.artifacts);
      // This upload's timeline point, after the previous upload's seeded one if the timeline has none yet.
      const timeline = previous?.timeline ?? [];
      // The weapon table loads only here, so it stays out of every page's first load.
      // If it can't load, every new weapon is kept rather than none.
      const weaponRarity = await import("@/lib/genshin/weapons").then(
        ({ getWeapon }) => (key: string) => getWeapon(key)?.rarity,
        () => () => 5
      );
      const newPoints = [
        ...(previous && timeline.length === 0 ? [seedPoint(previous)] : []),
        summarize(data, new Date(), getCharacterRarity, false, previous?.data ?? null, weaponRarity),
      ];
      try {
        const stored = await saveGenshin(
          uid,
          data,
          showcases,
          previous?.artifactChunkCount ?? 0,
          travelerElement,
          showcaseOptions,
          // Kept so the showcase can say what changed since this upload.
          previous ? snapshotBuilds(previous.data) : null,
          previous?.plans ?? [],
          previous?.farmingTicks ?? null,
          keep.marks,
          alignTravelerNote(
            previous?.characterNotes ?? {},
            data.characters.map((c) => c.key)
          ),
          [...alignTravelerFavorite(previous?.favorites ?? [], data.characters.map((c) => c.key))],
          // Dates are kept through an upload without them; a newer read replaces a character's date.
          mergeOwnedDates(previous?.ownedDates ?? {}, datesFromCharacters(data.characters)),
          timeline,
          newPoints,
          !previous,
          publicOwner
            ? (batch) => writePublicCopy(batch, publicOwner, { data, showcases, travelerElement, showcaseOptions })
            : undefined
        );
        setState({ uid, stored, error: null, migratedFromLocal: false, droppedKeepMarks: keep.dropped });
        setShownSaveFailed(null);
      } catch (error) {
        console.error("Saving Genshin data failed:", error);
        throw new Error(describeError(error));
      }
    },
    [uid, current?.stored, loadFailed, publicOwner]
  );

  const deleteUpload = useCallback(async () => {
    const stored = current?.stored;
    if (!uid) throw new Error("Not signed in");
    if (isOffline()) throw new Error(describeError(null));
    edits.current++;
    try {
      // With nothing left to show, the public profile goes too, and stays off after the next upload.
      // Whether it's on comes from the account: another tab may have just switched it.
      await deleteGenshin(uid, stored?.artifactChunkCount ?? 0, (transaction, profile) => {
        if (profile.publicProfile === true) removePublicCopy(transaction, uid, profile.username);
      });
      setState({ uid, stored: null, error: null, migratedFromLocal: false });
    } catch (error) {
      console.error("Deleting Genshin data failed:", error);
      throw new Error(describeError(error));
    }
  }, [uid, current?.stored]);

  const setPublicProfile = useCallback(
    async (on: boolean) => {
      if (!uid || !username || isOffline()) return false;
      try {
        if (on) await turnOnPublicProfile(uid);
        else await turnOffPublicProfile(uid, username);
        return true;
      } catch (error) {
        console.error("Switching the public profile failed:", error);
        return false;
      }
    },
    [uid, username]
  );

  const setShowcases = useCallback(
    async (showcases: NamedShowcase[]) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return;
      edits.current++;
      setShownSaveFailed(null);
      // Update the screen right away, and undo it if the write fails.
      setState((s) => (s && s.stored ? { ...s, stored: { ...s.stored, showcases } } : s));
      try {
        await saveShownChange(uid, { showcases });
      } catch (error) {
        console.error("Saving showcases failed:", error);
        setShownSaveFailed(uid);
        // Only while the screen still shows this change: a reload may have replaced it.
        setState((s) =>
          s && s.stored && s.stored.showcases === showcases
            ? { ...s, stored: { ...s.stored, showcases: stored.showcases } }
            : s
        );
      }
    },
    [uid, current?.stored, saveShownChange]
  );

  const setTravelerElement = useCallback(
    async (travelerElement: string) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return;
      edits.current++;
      setShownSaveFailed(null);
      // Update the screen right away, and undo it if the write fails.
      setState((s) => (s && s.stored ? { ...s, stored: { ...s.stored, travelerElement } } : s));
      try {
        await saveShownChange(uid, { travelerElement });
      } catch (error) {
        console.error("Saving Traveler element failed:", error);
        setShownSaveFailed(uid);
        // Only while the screen still shows this change: a reload may have replaced it.
        setState((s) =>
          s && s.stored && s.stored.travelerElement === travelerElement
            ? { ...s, stored: { ...s.stored, travelerElement: stored.travelerElement } }
            : s
        );
      }
    },
    [uid, current?.stored, saveShownChange]
  );

  const setShowcaseOptions = useCallback(
    async (showcaseOptions: ShowcaseOptions) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return;
      edits.current++;
      setShownSaveFailed(null);
      // Update the screen right away, and undo it if the write fails.
      setState((s) => (s && s.stored ? { ...s, stored: { ...s.stored, showcaseOptions } } : s));
      try {
        await saveShownChange(uid, { showcaseOptions });
      } catch (error) {
        console.error("Saving showcase settings failed:", error);
        setShownSaveFailed(uid);
        // Only while the screen still shows this change: a reload may have replaced it.
        setState((s) =>
          s && s.stored && s.stored.showcaseOptions === showcaseOptions
            ? { ...s, stored: { ...s.stored, showcaseOptions: stored.showcaseOptions } }
            : s
        );
      }
    },
    [uid, current?.stored, saveShownChange]
  );

  const setPlans = useCallback(
    async (plans: SavedPlan[]) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return false;
      edits.current++;
      // Update the screen right away, and undo it if the write fails.
      setState((s) => (s && s.stored ? { ...s, stored: { ...s.stored, plans } } : s));
      try {
        await savePlans(uid, plans);
        return true;
      } catch (error) {
        console.error("Saving plans failed:", error);
        setState((s) =>
          s && s.stored && s.stored.plans === plans ? { ...s, stored: { ...s.stored, plans: stored.plans } } : s
        );
        return false;
      }
    },
    [uid, current?.stored]
  );

  const setFarmingTicks = useCallback(
    async (farmingTicks: FarmingTicks) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return;
      edits.current++;
      // Update the screen right away, and undo it if the write fails.
      setState((s) => (s && s.stored ? { ...s, stored: { ...s.stored, farmingTicks } } : s));
      try {
        await saveFarmingTicks(uid, farmingTicks);
      } catch (error) {
        console.error("Saving farming ticks failed:", error);
        setState((s) =>
          s && s.stored && s.stored.farmingTicks === farmingTicks
            ? { ...s, stored: { ...s.stored, farmingTicks: stored.farmingTicks } }
            : s
        );
      }
    },
    [uid, current?.stored]
  );

  // Keep is pressed in quick runs, so several saves can be in flight at once.
  const keepWrites = useRef({ latest: 0, inFlight: 0, saved: [] as KeepMark[] });
  const setKeepMarks = useCallback(
    async (keepMarks: KeepMark[]) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return false;
      edits.current++;
      const w = keepWrites.current;
      // With nothing in flight, the marks on screen are the saved ones.
      if (w.inFlight === 0) w.saved = stored.keepMarks;
      const write = ++w.latest;
      w.inFlight++;
      // Update the screen right away.
      setState((s) => (s && s.stored ? { ...s, stored: { ...s.stored, keepMarks } } : s));
      try {
        await saveKeepMarks(uid, keepMarks);
        w.saved = keepMarks;
        return true;
      } catch (error) {
        console.error("Saving Keep marks failed:", error);
        // A later save carries this change too (it was made from these marks),
        // so only the latest one puts back the last marks that were saved.
        if (write !== w.latest) return true;
        // Only while the screen still shows these marks for this account: an
        // upload in the meantime has matched and saved marks of its own.
        const saved = w.saved;
        setState((s) =>
          s && s.uid === uid && s.stored && s.stored.keepMarks === keepMarks
            ? { ...s, stored: { ...s.stored, keepMarks: saved } }
            : s
        );
        return false;
      } finally {
        w.inFlight--;
      }
    },
    [uid, current?.stored]
  );

  // What was last saved for sure, so a failed write goes back to that and not to a
  // change made just before it whose own write also failed. Reset while nothing is in flight.
  const notesWrites = useRef({ inFlight: 0, saved: NO_NOTES });
  const setCharacterNotes = useCallback(
    async (characterNotes: CharacterNotes) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return false;
      edits.current++;
      const w = notesWrites.current;
      if (w.inFlight === 0) w.saved = stored.characterNotes;
      w.inFlight++;
      // Update the screen right away, and undo it if the write fails.
      setState((s) => (s && s.uid === uid && s.stored ? { ...s, stored: { ...s.stored, characterNotes } } : s));
      try {
        await saveCharacterNotes(uid, characterNotes);
        w.saved = characterNotes;
        return true;
      } catch (error) {
        console.error("Saving character notes failed:", error);
        // Only while the screen still shows these notes for this account.
        const saved = w.saved;
        setState((s) =>
          s && s.uid === uid && s.stored && s.stored.characterNotes === characterNotes
            ? { ...s, stored: { ...s.stored, characterNotes: saved } }
            : s
        );
        return false;
      } finally {
        w.inFlight--;
      }
    },
    [uid, current?.stored]
  );

  // Stars are pressed in quick runs; as with the notes, a failure goes back to what was last saved.
  const favoriteWrites = useRef({ inFlight: 0, saved: NO_FAVORITES });
  const setFavorites = useCallback(
    async (favorites: string[]) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return false;
      edits.current++;
      const w = favoriteWrites.current;
      if (w.inFlight === 0) w.saved = stored.favorites;
      w.inFlight++;
      // Update the screen right away, and undo it if the write fails.
      setState((s) => (s && s.uid === uid && s.stored ? { ...s, stored: { ...s.stored, favorites } } : s));
      try {
        await saveFavorites(uid, favorites);
        w.saved = favorites;
        return true;
      } catch (error) {
        console.error("Saving favorites failed:", error);
        // Only while the screen still shows this list: a later press carries its own change.
        const saved = w.saved;
        setState((s) =>
          s && s.uid === uid && s.stored && s.stored.favorites === favorites
            ? { ...s, stored: { ...s.stored, favorites: saved } }
            : s
        );
        return false;
      } finally {
        w.inFlight--;
      }
    },
    [uid, current?.stored]
  );

  const addOwnedDates = useCallback(
    async (dates: OwnedDates) => {
      const stored = current?.stored;
      if (!uid) throw new Error("Not signed in");
      if (!stored) throw new Error("Upload a GOOD export first. The dates are added to the characters in it.");
      if (isOffline()) throw new Error(describeError(null));
      edits.current++;
      const ownedDates = mergeOwnedDates(stored.ownedDates, dates);
      try {
        await saveOwnedDates(uid, ownedDates);
      } catch (error) {
        console.error("Saving owned dates failed:", error);
        throw new Error(describeError(error));
      }
      setState((s) => (s && s.uid === uid && s.stored ? { ...s, stored: { ...s.stored, ownedDates } } : s));
    },
    [uid, current?.stored]
  );

  const value: GenshinDataContextValue = {
    data: current?.stored?.data ?? null,
    showcase: current?.stored?.showcases[0]?.picks ?? emptyShowcase(),
    showcases: current?.stored?.showcases ?? defaultShowcases(),
    previousBuilds: current?.stored?.previousBuilds ?? null,
    travelerElement: current?.stored?.travelerElement ?? null,
    showcaseOptions: current?.stored?.showcaseOptions ?? DEFAULT_SHOWCASE_OPTIONS,
    plans: current?.stored?.plans ?? NO_PLANS,
    farmingTicks: current?.stored?.farmingTicks ?? null,
    keepMarks: current?.stored?.keepMarks ?? NO_MARKS,
    characterNotes: current?.stored?.characterNotes ?? NO_NOTES,
    favorites: current?.stored?.favorites ?? NO_FAVORITES,
    ownedDates: current?.stored?.ownedDates ?? NO_DATES,
    timeline: current?.stored?.timeline ?? NO_POINTS,
    droppedKeepMarks: current?.droppedKeepMarks ?? 0,
    loading: authLoading || (!!uid && !current),
    loadError: current?.error ?? null,
    lastUploadedAt: current?.stored?.uploadedAt ?? null,
    migratedFromLocal: current?.migratedFromLocal ?? false,
    save,
    deleteUpload,
    setShowcases,
    setTravelerElement,
    shownSaveFailed: !!uid && shownSaveFailed === uid,
    setShowcaseOptions,
    setPlans,
    setFarmingTicks,
    setKeepMarks,
    setCharacterNotes,
    setFavorites,
    addOwnedDates,
    setPublicProfile,
  };

  return <GenshinDataContext.Provider value={value}>{children}</GenshinDataContext.Provider>;
}

"use client";

import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useReconnects } from "@/hooks/useConnection";
import { untilSaved } from "@/lib/savedData";
import { describeError } from "@/lib/accountErrors";
import { isOffline } from "@/lib/connection";
import { loadFromServer } from "@/lib/readDoc";
import {
  addTimelinePoints,
  deleteGenshin,
  emptyShowcase,
  loadGenshin,
  nothingKept,
  saveGenshin,
  savePrivate,
  saveShown,
  type PrivateChange,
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
import { alignTravelerTeams, type SavedLineup, type SavedTeam } from "@/lib/genshin/teams";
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
  /** Saved private 4-character teams (up to 20) */
  teams: SavedTeam[];
  /** Saves the teams list; resolves false (and puts the old ones back) if the write fails */
  setTeams: (teams: SavedTeam[]) => Promise<boolean>;
  /** Saved private endgame lineups (up to 10) */
  lineups: SavedLineup[];
  /** Saves the lineups list; resolves false (and puts the old ones back) if the write fails */
  setLineups: (lineups: SavedLineup[]) => Promise<boolean>;
  /** Saves both teams and lineups in one Firestore write (e.g., deleting a team clears its lineup slots) */
  setTeamsAndLineups: (teams: SavedTeam[], lineups: SavedLineup[]) => Promise<boolean>;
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
const NO_TEAMS: SavedTeam[] = [];
const NO_LINEUPS: SavedLineup[] = [];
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

/** The state with `change` made to the upload on screen, or as it was when there's no upload. */
function withStored(s: LoadedState | null, change: Partial<StoredGenshin>): LoadedState | null {
  return s && s.stored ? { ...s, stored: { ...s.stored, ...change } } : s;
}

/** The notes and stars, which are changed in quick runs. */
type RunKey = "characterNotes" | "favorites";
type RunWrites = { [K in RunKey]: { inFlight: number; saved: StoredGenshin[K] } };

/** The My teams lists, which can be saved together. */
type SquadLists = Pick<StoredGenshin, "teams" | "lineups">;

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
            stored = await saveGenshin(uid, legacy.data, {
              ...nothingKept(),
              showcases: [{ title: DEFAULT_SHOWCASE_TITLE, picks: legacy.showcase }],
            });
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
                s?.uid === uid && s.stored?.timeline.length === 0 ? withStored(s, { timeline: [seed] }) : s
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
      const kept = previous ?? nothingKept();
      const { showcases, travelerElement, showcaseOptions, timeline } = kept;
      // Marks follow their pieces into the new upload; ones that can't be found are dropped.
      const keep = matchKeepMarks(kept.keepMarks, data.artifacts);
      // The weapon table loads only here, so it stays out of every page's first load.
      // If it can't load, every new weapon is kept rather than none.
      const weaponRarity = await import("@/lib/genshin/weapons").then(
        ({ getWeapon }) => (key: string) => getWeapon(key)?.rarity,
        () => () => 5
      );
      // This upload's timeline point, after the previous upload's seeded one if the timeline has none yet.
      const newPoints = [
        ...(previous && timeline.length === 0 ? [seedPoint(previous)] : []),
        summarize(data, new Date(), getCharacterRarity, false, previous?.data ?? null, weaponRarity),
      ];
      try {
        const characterKeys = data.characters.map((c) => c.key);
        const stored = await saveGenshin(
          uid,
          data,
          {
            showcases,
            travelerElement,
            showcaseOptions,
            // Kept so the showcase can say what changed since this upload.
            previousBuilds: previous ? snapshotBuilds(previous.data) : null,
            plans: kept.plans,
            farmingTicks: kept.farmingTicks,
            keepMarks: keep.marks,
            characterNotes: alignTravelerNote(kept.characterNotes, characterKeys),
            favorites: [...alignTravelerFavorite(kept.favorites, characterKeys)],
            // Dates are kept through an upload without them; a newer read replaces a character's date.
            ownedDates: mergeOwnedDates(kept.ownedDates, datesFromCharacters(data.characters)),
            teams: alignTravelerTeams(kept.teams, characterKeys),
            lineups: kept.lineups,
            timeline,
          },
          {
            previousChunkCount: previous?.artifactChunkCount,
            newPoints,
            firstUpload: !previous,
            alsoWrite: publicOwner
              ? (batch) => writePublicCopy(batch, publicOwner, { data, showcases, travelerElement, showcaseOptions })
              : undefined,
          }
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

  /**
   * Updates the screen right away, saves, and undoes it if the write fails. Resolves
   * false when it isn't saved. What the public profile shows goes through
   * saveShownChange, and `shownSaveFailed` tells the page it was put back.
   */
  const changeField = useCallback(
    async <K extends keyof ShownChange | "plans" | "farmingTicks">(
      key: K,
      value: StoredGenshin[K],
      name: string
    ) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return false;
      const change = { [key]: value } as ShownChange & PrivateChange;
      const shown = key !== "plans" && key !== "farmingTicks";
      edits.current++;
      if (shown) setShownSaveFailed(null);
      setState((s) => withStored(s, change));
      try {
        await (shown ? saveShownChange(uid, change) : savePrivate(uid, change));
        return true;
      } catch (error) {
        console.error(`Saving ${name} failed:`, error);
        if (shown) setShownSaveFailed(uid);
        // Only while the screen still shows this change for this account: a reload may have replaced it.
        setState((s) => (s?.uid === uid && s.stored?.[key] === value ? withStored(s, { [key]: stored[key] }) : s));
        return false;
      }
    },
    [uid, current?.stored, saveShownChange]
  );

  const setShowcases = useCallback(
    async (showcases: NamedShowcase[]) => void (await changeField("showcases", showcases, "showcases")),
    [changeField]
  );
  const setTravelerElement = useCallback(
    async (element: string) => void (await changeField("travelerElement", element, "Traveler element")),
    [changeField]
  );
  const setShowcaseOptions = useCallback(
    async (options: ShowcaseOptions) =>
      void (await changeField("showcaseOptions", options, "showcase settings")),
    [changeField]
  );
  const setPlans = useCallback((plans: SavedPlan[]) => changeField("plans", plans, "plans"), [changeField]);
  const setFarmingTicks = useCallback(
    async (ticks: FarmingTicks) => void (await changeField("farmingTicks", ticks, "farming ticks")),
    [changeField]
  );

  // A dialog can be closed while its save is on the way, so two saves can overlap. A failed
  // one goes back to the lists last saved for sure, not to a change whose own write failed too.
  const squadWrites = useRef<{ inFlight: number; failed: boolean; saved: SquadLists }>({
    inFlight: 0,
    failed: false,
    saved: { teams: NO_TEAMS, lineups: NO_LINEUPS },
  });
  const changeSquads = useCallback(
    async (asked: Partial<SquadLists>) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return false;
      edits.current++;
      const w = squadWrites.current;
      // With nothing in flight, the lists on screen are the saved ones.
      if (w.inFlight === 0) {
        w.saved = { teams: stored.teams, lineups: stored.lineups };
        w.failed = false;
      }
      // A lineup can hold a team whose own save is still on its way: send the teams along, so it
      // can't end up pointing at one that was never saved.
      const change = w.inFlight > 0 && asked.lineups && !asked.teams ? { ...asked, teams: stored.teams } : asked;
      w.inFlight++;
      setState((s) => (s?.uid === uid ? withStored(s, change) : s));
      try {
        await savePrivate(uid, change);
        w.saved = { ...w.saved, ...change };
        return true;
      } catch (error) {
        console.error("Saving teams or lineups failed:", error);
        w.failed = true;
        const saved = w.saved;
        // Only the lists still showing this change: a later one carries its own.
        setState((s) => {
          if (s?.uid !== uid || !s.stored) return s;
          const back: Partial<SquadLists> = {};
          if (change.teams && s.stored.teams === change.teams) back.teams = saved.teams;
          if (change.lineups && s.stored.lineups === change.lineups) back.lineups = saved.lineups;
          return withStored(s, back);
        });
        return false;
      } finally {
        w.inFlight--;
        // After a failure among several, a later save may have stored what the failed one took off the screen.
        if (w.inFlight === 0 && w.failed) {
          const saved = w.saved;
          setState((s) => (s?.uid === uid ? withStored(s, saved) : s));
        }
      }
    },
    [uid, current?.stored]
  );
  const setTeams = useCallback((teams: SavedTeam[]) => changeSquads({ teams }), [changeSquads]);
  const setLineups = useCallback((lineups: SavedLineup[]) => changeSquads({ lineups }), [changeSquads]);
  const setTeamsAndLineups = useCallback(
    (teams: SavedTeam[], lineups: SavedLineup[]) => changeSquads({ teams, lineups }),
    [changeSquads]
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
      setState((s) => withStored(s, { keepMarks }));
      try {
        await savePrivate(uid, { keepMarks });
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
          s?.uid === uid && s.stored?.keepMarks === keepMarks ? withStored(s, { keepMarks: saved }) : s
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
  const runWrites = useRef<RunWrites>({
    characterNotes: { inFlight: 0, saved: NO_NOTES },
    favorites: { inFlight: 0, saved: NO_FAVORITES },
  });
  const changeInRun = useCallback(
    async <K extends RunKey>(key: K, value: StoredGenshin[K], name: string) => {
      const stored = current?.stored;
      if (!uid || !stored || isOffline()) return false;
      const change = { [key]: value } as PrivateChange;
      edits.current++;
      const w = runWrites.current[key];
      if (w.inFlight === 0) w.saved = stored[key];
      w.inFlight++;
      // Update the screen right away, and undo it if the write fails.
      setState((s) => (s?.uid === uid ? withStored(s, change) : s));
      try {
        await savePrivate(uid, change);
        w.saved = value;
        return true;
      } catch (error) {
        console.error(`Saving ${name} failed:`, error);
        // Only while the screen still shows this change for this account: a later one carries its own.
        const saved = w.saved;
        setState((s) => (s?.uid === uid && s.stored?.[key] === value ? withStored(s, { [key]: saved }) : s));
        return false;
      } finally {
        w.inFlight--;
      }
    },
    [uid, current?.stored]
  );

  const setCharacterNotes = useCallback(
    (notes: CharacterNotes) => changeInRun("characterNotes", notes, "character notes"),
    [changeInRun]
  );
  const setFavorites = useCallback(
    (favorites: string[]) => changeInRun("favorites", favorites, "favorites"),
    [changeInRun]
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
        await savePrivate(uid, { ownedDates });
      } catch (error) {
        console.error("Saving owned dates failed:", error);
        throw new Error(describeError(error));
      }
      setState((s) => (s?.uid === uid ? withStored(s, { ownedDates }) : s));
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
    teams: current?.stored?.teams ?? NO_TEAMS,
    lineups: current?.stored?.lineups ?? NO_LINEUPS,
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
    setTeams,
    setLineups,
    setTeamsAndLineups,
    setPublicProfile,
  };

  return <GenshinDataContext.Provider value={value}>{children}</GenshinDataContext.Provider>;
}

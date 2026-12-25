"use client";

import React, { createContext, useCallback, useEffect, useRef, useState } from "react";
import { FirebaseError } from "firebase/app";
import { useAuth } from "@/contexts/AuthContext";
import { useReconnects } from "@/hooks/useConnection";
import { isOffline } from "@/lib/connection";
import { loadFromServer } from "@/lib/readDoc";
import { deleteWishes, loadSavings, loadWishes, saveSavings, saveWishes, type StoredWishes } from "@/lib/genshin/wishStore";
import type { SavingsInput } from "@/lib/genshin/pullSavings";
import { mergePulls, type Pull } from "@/lib/genshin/wishes";

// Loads the signed-in user's wish history once per login, and again each time the
// connection comes back, and shares it. Read it through useWishData(). Offline
// it's the copy this browser saved, and nothing here writes. It's kept apart from the GOOD upload (GenshinDataContext):
// deleting or replacing an upload leaves it alone.

export interface ImportResult {
  added: number;
  inFile: number;
  total: number;
}

export interface WishDataContextValue {
  wishes: StoredWishes | null;
  /** True until auth has settled and the history has been fetched */
  loading: boolean;
  /** Set when saved history exists but couldn't be loaded */
  loadError: string | null;
  /**
   * Merges an import into the saved history and saves it. `gameUid` is "" for a
   * paimon.moe file, which doesn't say. Rejects with a message for the player.
   */
  importPulls: (gameUid: string, pulls: Pull[]) => Promise<ImportResult>;
  /** Deletes the whole history; rejects with a message for the player */
  deleteHistory: () => Promise<void>;
  /** The Pull savings inputs as last saved, or null before the first save */
  savings: SavingsInput | null;
  /**
   * Keeps new Pull savings inputs: in memory at once, and in Firestore once
   * typing has paused for a moment (see SAVE_DELAY).
   */
  updateSavings: (input: SavingsInput) => void;
  /** Set when the last savings save failed, with what to do next */
  savingsError: string | null;
  /**
   * Goes up when the inputs on screen should start again from the saved ones:
   * numbers tried offline aren't saved, and the connection is back.
   */
  savingsVersion: number;
}

/** How long Pull savings waits after the last change before saving it. */
const SAVE_DELAY = 800;

export const WishDataContext = createContext<WishDataContextValue | null>(null);

interface LoadedState {
  uid: string;
  wishes: StoredWishes | null;
  error: string | null;
  savings: SavingsInput | null;
  savingsVersion: number;
}

function describeError(error: unknown) {
  if (error instanceof FirebaseError && error.code === "permission-denied") {
    return "Log out, log back in, and try again.";
  }
  return "Check your connection and try again.";
}

export function WishDataProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState<LoadedState | null>(null);
  const reconnects = useReconnects();
  /** Counts the changes made here, so a reload can tell one was made while it was reading. */
  const edits = useRef(0);
  /** Pull savings numbers were tried while offline. */
  const triedOffline = useRef(false);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    const reloading = reconnects > 0 && !isOffline();
    // The savings inputs are a nicety: if they can't be read, the view starts empty.
    const nicety = (load: Promise<SavingsInput | null>) =>
      load.catch((error) => {
        // Offline, inputs that were never saved aren't in this browser's copy either.
        if (!isOffline()) console.error("Loading pull savings failed:", error);
        return null;
      });
    const load = () =>
      reloading
        ? loadFromServer((get) => Promise.all([loadWishes(uid, get), loadSavings(uid, get)]))
        : Promise.all([loadWishes(uid), nicety(loadSavings(uid))]);
    (async () => {
      try {
        let before: number;
        let loaded: [StoredWishes | null, SavingsInput | null];
        do {
          before = edits.current;
          loaded = await load();
          // Read again if something changed meanwhile, or the change would leave the screen.
        } while (reloading && !cancelled && before !== edits.current);
        if (cancelled) return;
        const [wishes, savings] = loaded;
        const startAgain = reloading && triedOffline.current;
        if (startAgain) triedOffline.current = false;
        setState((s) => ({
          uid,
          wishes,
          error: null,
          savings,
          savingsVersion: (s?.savingsVersion ?? 0) + (startAgain ? 1 : 0),
        }));
      } catch (error) {
        console.error("Loading wish history failed:", error);
        if (cancelled) return;
        setState((s) =>
          // A reload that fails leaves what's on screen.
          reloading && s?.uid === uid && !s.error
            ? s
            : { uid, wishes: null, error: describeError(error), savings: null, savingsVersion: 0 }
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, reconnects]);

  // Ignore state left over from a previous login.
  const current = uid && state?.uid === uid ? state : null;

  const importPulls = useCallback(
    async (gameUid: string, pulls: Pull[]): Promise<ImportResult> => {
      if (!uid) throw new Error("Not signed in");
      if (isOffline()) throw new Error(describeError(null));
      // Without the saved wishes to add to, the file would replace them.
      if (current?.error) throw new Error("Your saved wishes couldn't be opened, so nothing was replaced. Reload the page and try again.");
      edits.current++;
      const saved = current?.wishes;
      if (saved?.gameUid && gameUid && saved.gameUid !== gameUid) {
        throw new Error(
          `This file is for UID ${gameUid}, but your saved wish history is for UID ${saved.gameUid}. Only one account's wishes can be kept for now. To switch, delete your wish history on your Profile first.`
        );
      }
      const merged = mergePulls(saved?.pulls ?? [], pulls);
      try {
        const stored = await saveWishes(uid, saved?.gameUid || gameUid, merged.pulls, saved?.chunks);
        setState((before) => ({
          uid,
          wishes: stored,
          error: null,
          savings: before?.uid === uid ? before.savings : null,
          savingsVersion: before?.savingsVersion ?? 0,
        }));
      } catch (error) {
        console.error("Saving wish history failed:", error);
        throw new Error(`Your file was read, but it couldn't be saved. ${describeError(error)}`);
      }
      return { added: merged.added, inFile: pulls.length, total: merged.pulls.length };
    },
    [uid, current?.wishes, current?.error]
  );

  const [savingsError, setSavingsError] = useState<{ uid: string; message: string } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The inputs waiting for SAVE_DELAY, so leaving the page can still save them. */
  const pendingSave = useRef<{ uid: string; input: SavingsInput } | null>(null);

  const cancelSave = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    pendingSave.current = null;
  };

  const flushSave = useCallback(() => {
    const pending = pendingSave.current;
    cancelSave();
    if (!pending) return;
    saveSavings(pending.uid, pending.input).then(
      () => setSavingsError(null),
      (error) => {
        console.error("Saving pull savings failed:", error);
        setSavingsError({ uid: pending.uid, message: `Your numbers couldn't be saved. ${describeError(error)}` });
      }
    );
  }, []);

  // A save still waiting goes out when the tab is hidden or closed, and is dropped
  // when the player logs out (the old account can no longer be written).
  useEffect(() => {
    window.addEventListener("pagehide", flushSave);
    return () => {
      window.removeEventListener("pagehide", flushSave);
      cancelSave();
    };
  }, [uid, flushSave]);

  const deleteHistory = useCallback(async () => {
    const saved = current?.wishes;
    if (!uid) throw new Error("Not signed in");
    if (isOffline()) throw new Error(describeError(null));
    edits.current++;
    cancelSave();
    setSavingsError(null);
    try {
      await deleteWishes(uid, saved?.chunks ?? {});
      setState((s) => ({ uid, wishes: null, error: null, savings: null, savingsVersion: s?.savingsVersion ?? 0 }));
    } catch (error) {
      console.error("Deleting wish history failed:", error);
      throw new Error(describeError(error));
    }
  }, [uid, current?.wishes]);

  const updateSavings = useCallback(
    (input: SavingsInput) => {
      if (!uid) return;
      // The view says numbers tried offline aren't saved.
      if (isOffline()) {
        triedOffline.current = true;
        return;
      }
      edits.current++;
      setState((before) => (before?.uid === uid ? { ...before, savings: input } : before));
      if (saveTimer.current) clearTimeout(saveTimer.current);
      pendingSave.current = { uid, input };
      saveTimer.current = setTimeout(flushSave, SAVE_DELAY);
    },
    [uid, flushSave]
  );

  const value: WishDataContextValue = {
    wishes: current?.wishes ?? null,
    loading: authLoading || (!!uid && !current),
    loadError: current?.error ?? null,
    importPulls,
    deleteHistory,
    savings: current?.savings ?? null,
    updateSavings,
    savingsError: savingsError && savingsError.uid === uid ? savingsError.message : null,
    savingsVersion: current?.savingsVersion ?? 0,
  };

  return <WishDataContext.Provider value={value}>{children}</WishDataContext.Provider>;
}

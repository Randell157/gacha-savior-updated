"use client";

import React, { createContext, useCallback, useEffect, useRef, useState } from "react";
import { FirebaseError } from "firebase/app";
import { useAuth } from "@/contexts/AuthContext";
import { deleteWishes, loadSavings, loadWishes, saveSavings, saveWishes, type StoredWishes } from "@/lib/genshin/wishStore";
import type { SavingsInput } from "@/lib/genshin/pullSavings";
import { mergePulls, type Pull } from "@/lib/genshin/wishes";

// Loads the signed-in user's wish history once per login and shares it. Read it
// through useWishData(). It's kept apart from the GOOD upload (GenshinDataContext):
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
}

/** How long Pull savings waits after the last change before saving it. */
const SAVE_DELAY = 800;

export const WishDataContext = createContext<WishDataContextValue | null>(null);

interface LoadedState {
  uid: string;
  wishes: StoredWishes | null;
  error: string | null;
  savings: SavingsInput | null;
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

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    // The savings inputs are a nicety: if they can't be read, the view starts empty.
    const savings = loadSavings(uid).catch((error) => {
      console.error("Loading pull savings failed:", error);
      return null;
    });
    Promise.all([loadWishes(uid), savings]).then(
      ([wishes, savings]) => {
        if (!cancelled) setState({ uid, wishes, error: null, savings });
      },
      (error) => {
        console.error("Loading wish history failed:", error);
        if (!cancelled) setState({ uid, wishes: null, error: describeError(error), savings: null });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [uid]);

  // Ignore state left over from a previous login.
  const current = uid && state?.uid === uid ? state : null;

  const importPulls = useCallback(
    async (gameUid: string, pulls: Pull[]): Promise<ImportResult> => {
      if (!uid) throw new Error("Not signed in");
      const saved = current?.wishes;
      if (saved?.gameUid && gameUid && saved.gameUid !== gameUid) {
        throw new Error(
          `This file is for UID ${gameUid}, but your saved wish history is for UID ${saved.gameUid}. Only one account's wishes can be kept for now. To switch, delete your wish history on your Profile first.`
        );
      }
      const merged = mergePulls(saved?.pulls ?? [], pulls);
      try {
        const stored = await saveWishes(uid, saved?.gameUid || gameUid, merged.pulls, saved?.chunks);
        setState((before) => ({ uid, wishes: stored, error: null, savings: before?.uid === uid ? before.savings : null }));
      } catch (error) {
        console.error("Saving wish history failed:", error);
        throw new Error(`Your file was read, but it couldn't be saved. ${describeError(error)}`);
      }
      return { added: merged.added, inFile: pulls.length, total: merged.pulls.length };
    },
    [uid, current?.wishes]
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
    cancelSave();
    setSavingsError(null);
    try {
      await deleteWishes(uid, saved?.chunks ?? {});
      setState({ uid, wishes: null, error: null, savings: null });
    } catch (error) {
      console.error("Deleting wish history failed:", error);
      throw new Error(describeError(error));
    }
  }, [uid, current?.wishes]);

  const updateSavings = useCallback(
    (input: SavingsInput) => {
      if (!uid) return;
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
  };

  return <WishDataContext.Provider value={value}>{children}</WishDataContext.Provider>;
}

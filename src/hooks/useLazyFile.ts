"use client";

import { useEffect, useState } from "react";

/** A big data file fetched when first needed, then kept for the rest of the visit. */
export interface LazyFile<T> {
  /** The file, once it has been loaded */
  loaded: () => T | null;
  load: () => Promise<T>;
  /** For the console, if it can't be loaded */
  failure: string;
}

/** `read` holds the `import()` with the file's own path written out, so the bundler can find it. */
export function lazyFile<T>(read: () => Promise<T>, failure: string): LazyFile<T> {
  let file: T | null = null;
  return { loaded: () => file, load: async () => (file = await read()), failure };
}

/** The file, or null until it's there; `failed` is set if it couldn't be loaded. With `enabled` false it waits. */
export function useLazyFile<T>(source: LazyFile<T>, enabled = true): { file: T | null; failed: boolean } {
  const [file, setFile] = useState(source.loaded);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (file || !enabled) return;
    let current = true;
    source
      .load()
      .then((loaded) => {
        if (current) setFile(loaded);
      })
      .catch((error) => {
        console.error(source.failure, error);
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [file, enabled, source]);

  return { file, failed };
}

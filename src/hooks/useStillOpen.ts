"use client";

import { useEffect, useRef } from "react";

/** False once a dialog's content is gone, so a save that finishes late can't touch a dialog opened since. */
export function useStillOpen() {
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  return open;
}

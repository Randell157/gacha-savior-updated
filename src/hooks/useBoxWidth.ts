"use client";

import { useEffect, useRef, useState } from "react";

/** A box's width in whole pixels, kept current as it changes, for charts drawn at their real size; 0 until it's measured. */
export function useBoxWidth() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { box, width };
}

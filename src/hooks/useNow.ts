"use client";

import { useEffect, useState } from "react";

/**
 * The clock, moved on at the start of every minute, so the countdown stays
 * exact and the list turns over at 4 AM without a reload. It also moves on
 * when a hidden tab comes back, since browsers slow timers in the background.
 */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    // A little past the minute, so a timer firing early still lands on the new one.
    const schedule = () => {
      timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    const tick = () => {
      setNow(new Date());
      schedule();
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timer);
      tick();
    };
    schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return now;
}

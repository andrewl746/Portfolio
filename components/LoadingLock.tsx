"use client";

import { useEffect } from "react";
import { startLoadingLock } from "@/lib/loading-lock";

/**
 * Two things the page needs from script, on the scene's root (.coast in
 * app/page.tsx). It draws nothing.
 *
 * It keeps anything done while the first screen loads from counting once it
 * has opened (lib/loading-lock.ts).
 *
 * And it tells the styles how wide the page is without its scrollbar
 * (--page-w). The scrollbar always shows and 100vw counts its room, so rows
 * sized from 100vw would run past the right edge that the bar, the first
 * screen and the footer keep.
 */
export default function LoadingLock() {
  useEffect(() => {
    const coast = document.querySelector<HTMLElement>(".coast");
    if (!coast) return;
    const stop = startLoadingLock(coast);
    const setWidth = () => coast.style.setProperty("--page-w", `${coast.clientWidth}px`);
    setWidth();
    const watch = new ResizeObserver(setWidth);
    watch.observe(coast);
    return () => {
      stop();
      watch.disconnect();
      coast.style.removeProperty("--page-w");
    };
  }, []);
  return null;
}

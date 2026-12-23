"use client";

import { useEffect, useRef } from "react";
import ProjectShot from "@/components/ProjectShot";
import { ahead, load } from "@/lib/recordings";

// Wider than it is shown, on purpose. A picture is drawn sharpest from a copy
// about one and a half times its size, and this has a browser take the 480
// for an ordinary screen and the 800 for one with twice the pixels.
const SIZES = "(min-width: 560px) 354px, 122px";

/**
 * A project's small picture in the Overview. With a mouse on its tile (.m-tile)
 * its recording plays, from the picture it starts on, and goes back to it
 * after.
 *
 * Both come at two sizes, `src` and -480 or -800. A recording made for a card
 * breaks up at this size, since a browser drops most of its pixels.
 *
 * It has to move at once, or it looks broken. So the recordings are fetched
 * before a mouse gets here, and one that starts on a standstill is played
 * `from` where something moves in it, s.
 */
export default function TilePicture({ src, moves, from = 0 }: { src: string; moves: boolean; from?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const box = ref.current;
    const tile = box?.closest<HTMLElement>(".m-tile");
    const v = box?.querySelector("video");
    if (!box || !tile || !v) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let over = false;
    let rewind = 0;
    // The size the browser took for the picture, so the one turns into the
    // other with nothing getting softer.
    const file = () => `${src}-${box.querySelector("img")?.currentSrc.includes("-800.") ? 800 : 480}.mp4`;
    ahead(file);
    const shown = () => {
      if (over) box.dataset.playing = "1";
    };
    const enter = () => {
      over = true;
      window.clearTimeout(rewind);
      load(v, file()).then(() => {
        if (!over) return;
        if (v.currentTime < from) v.currentTime = from;
        // Off a tile and straight back on, it still plays from before, and
        // says "playing" only as it goes round again. This says so either way.
        v.play().then(shown, () => {});
      });
    };
    const leave = () => {
      over = false;
      delete box.dataset.playing;
      // Once the picture is back over it (styles).
      rewind = window.setTimeout(() => {
        v.pause();
        v.currentTime = from;
      }, 220);
    };
    tile.addEventListener("pointerenter", enter);
    tile.addEventListener("pointerleave", leave);
    v.addEventListener("playing", shown);
    return () => {
      window.clearTimeout(rewind);
      tile.removeEventListener("pointerenter", enter);
      tile.removeEventListener("pointerleave", leave);
      v.removeEventListener("playing", shown);
    };
  }, [src, from]);

  return (
    <span ref={ref} className="m-tile-in">
      <ProjectShot src={`${src}-800.webp`} srcSet={`${src}-480.webp 480w, ${src}-800.webp 800w`} sizes={SIZES} alt="" />
      {moves && <video muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />}
    </span>
  );
}

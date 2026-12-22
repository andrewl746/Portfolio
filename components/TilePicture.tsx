"use client";

import { useEffect, useRef } from "react";
import ProjectShot from "@/components/ProjectShot";
import { load } from "@/lib/recordings";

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
 */
export default function TilePicture({ src, moves }: { src: string; moves: boolean }) {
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
    const enter = () => {
      over = true;
      window.clearTimeout(rewind);
      // The size the browser took for the picture, so the one turns into the
      // other with nothing getting softer.
      const wide = box.querySelector("img")?.currentSrc.includes("-800.");
      load(v, `${src}-${wide ? 800 : 480}.mp4`).then(() => {
        if (over) v.play().catch(() => {});
      });
    };
    const leave = () => {
      over = false;
      delete box.dataset.playing;
      // Once the picture is back over it (styles).
      rewind = window.setTimeout(() => {
        v.pause();
        v.currentTime = 0;
      }, 220);
    };
    const shown = () => {
      if (over) box.dataset.playing = "1";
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
  }, [src]);

  return (
    <span ref={ref} className="m-tile-in">
      <ProjectShot src={`${src}-800.webp`} srcSet={`${src}-480.webp 480w, ${src}-800.webp 800w`} sizes={SIZES} alt="" />
      {moves && <video muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />}
    </span>
  );
}

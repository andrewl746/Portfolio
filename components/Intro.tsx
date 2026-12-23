"use client";

import { useEffect, useRef } from "react";
import { EARLY, ROLL } from "@/lib/intro/early";
import { theFlight } from "@/lib/intro/gate";

// Fetched as soon as this file is read, ahead of the page's own start, by the
// visits that open with the film.
const player = theFlight.holds ? import("@/lib/intro/reel") : null;
player?.catch(() => {});

/**
 * How the page opens: a film of a flight from a desk in Toronto with LynxSat
 * on it, out through the window, up over the street and the city, to the first
 * screen's Earth (lib/intro). Its first moment is here as a picture, already
 * pulling back from the desk, and the film starts under that as soon as enough
 * of it has come in. As it arrives the name comes up over it.
 *
 * It lies over the whole page, and only its own button takes it away early.
 * A visit without it never sees any of this (lib/intro/early.ts says which,
 * before anything is drawn).
 */
export default function Intro() {
  const hostRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !player || !theFlight.holds) return;
    let gone = false;
    let stop: (() => void) | undefined;
    player
      .then(({ play }) => {
        if (!gone) stop = play(host, theFlight);
      })
      .catch((err) => {
        console.error("The opening film could not be loaded.", err);
        theFlight.giveUp();
      });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: EARLY }} />
      <section ref={hostRef} aria-label="Intro" className="intro">
        <div className="intro-reel">
          <div>
            <video muted playsInline preload="none" disablePictureInPicture disableRemotePlayback tabIndex={-1} aria-hidden="true" suppressHydrationWarning />
            <picture>
              <source media="(orientation: portrait)" type="image/avif" srcSet="/intro/film-first.avif" />
              <source media="(orientation: portrait)" srcSet="/intro/film-first.webp" />
              <source media="(min-aspect-ratio: 7/5)" type="image/avif" srcSet="/intro/film-first-wide.avif" />
              <source media="(min-aspect-ratio: 7/5)" srcSet="/intro/film-first-wide.webp" />
              <source type="image/avif" srcSet="/intro/film-first-square.avif" />
              <img
                src="/intro/film-first-square.webp"
                alt="Andrew's desk late at night, with LynxSat in the lamplight"
                loading="lazy" // only for the visits that show it, which have asked for it already
                draggable={false}
              />
            </picture>
          </div>
        </div>
        <div aria-hidden="true" className="intro-rise">
          <p>Andrew Li</p>
        </div>
        <p className="intro-name">Andrew Li</p>
        <p className="intro-credit">Contains information licensed under the Open Government Licence – Toronto</p>
        <button type="button" className="intro-skip" onClick={() => theFlight.giveUp()}>
          Skip intro
        </button>
      </section>
      <script dangerouslySetInnerHTML={{ __html: ROLL }} />
    </>
  );
}

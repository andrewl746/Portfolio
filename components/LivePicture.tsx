"use client";

import { useEffect, useRef, useState } from "react";
import ProjectShot from "@/components/ProjectShot";
import type { Picture } from "@/lib/content";
import { ahead, load } from "@/lib/recordings";

/**
 * A project's picture as a link to its app. Where there is a recording of the
 * app, it plays in place of the picture while that is in view.
 *
 * A recording starts and ends on the picture, so nothing jumps when it takes
 * over. It is there before anybody gets to it, plays only while the picture is
 * on screen, and for anyone who has asked for less motion or less data it is
 * neither fetched nor started by itself. The button stops and starts it.
 */
export default function LivePicture({
  picture: { src, alt, recording, credit },
  href,
  host,
  name,
}: {
  picture: Picture;
  href: string;
  /** Where the link goes, as it is said on the picture. */
  host: string;
  /** The project's name. */
  name: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  // Stopped or started by hand: that choice stands from then on.
  const hand = useRef<"play" | "pause" | null>(null);
  const sync = useRef(() => {});
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = box.current;
    const v = video.current;
    if (!el || !v || !recording) return;
    const shy =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    if (!shy) ahead(() => recording);
    let near = false;
    let seen = false;
    let asked = false;
    const run = () => {
      const allowed = hand.current === "play" || (hand.current === null && !shy);
      if (near && allowed && !asked) {
        asked = true;
        load(v, recording).then(run);
      }
      if (seen && allowed && !document.hidden && v.getAttribute("src")) v.play().catch(() => {});
      else v.pause();
    };
    sync.current = run;
    const coming = new IntersectionObserver(
      (entries) => {
        near = near || entries.some((entry) => entry.isIntersecting);
        if (near) coming.disconnect();
        run();
      },
      { rootMargin: "700px 0px" },
    );
    const looking = new IntersectionObserver(
      (entries) => {
        const now = entries[entries.length - 1];
        seen = now.isIntersecting && now.intersectionRatio >= 0.4;
        run();
      },
      { threshold: [0, 0.4, 0.6] },
    );
    coming.observe(el);
    looking.observe(el);
    // The recording shows from its first frame on, over the picture (styles).
    const shown = () => {
      el.dataset.playing = "1";
      setPlaying(true);
    };
    const halted = () => setPlaying(false);
    v.addEventListener("playing", shown);
    v.addEventListener("pause", halted);
    document.addEventListener("visibilitychange", run);
    return () => {
      coming.disconnect();
      looking.disconnect();
      v.removeEventListener("playing", shown);
      v.removeEventListener("pause", halted);
      document.removeEventListener("visibilitychange", run);
      v.pause();
    };
  }, [recording]);

  return (
    <div ref={box} className="m-live" data-credit={credit ? "" : undefined}>
      <a className="m-live-link" data-drag={name} href={href} target="_blank" rel="noopener noreferrer">
        <ProjectShot src={src} alt={alt} />
        {recording && (
          <video
            ref={video}
            className="m-live-video"
            muted
            loop
            playsInline
            preload="none"
            aria-hidden="true"
            tabIndex={-1}
          />
        )}
        {typeof credit === "string" && <span className="m-live-credit">{credit}</span>}
        <span className="m-live-open">Open {host}</span>
      </a>
      {recording && (
        <button
          type="button"
          className="m-live-stop"
          aria-label={playing ? `Pause the ${name} recording` : `Play the ${name} recording`}
          onClick={() => {
            hand.current = playing ? "pause" : "play";
            sync.current();
          }}
        >
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            {playing ? <path d="M2.5 1.5h2.2v9H2.5zM7.3 1.5h2.2v9H7.3z" /> : <path d="M3 1.2 10.6 6 3 10.8z" />}
          </svg>
        </button>
      )}
    </div>
  );
}

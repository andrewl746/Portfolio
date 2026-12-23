"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { EARTH_DESKTOP, EARTH_MOBILE, type EarthFrame } from "@/lib/earth-scene";
import { startCoast } from "@/lib/earth/coast";
import { theFlight } from "@/lib/intro/gate";

// Landscape screens get the wide finale render; portrait ones (phones,
// portrait tablets) get the tall one. Keep in sync with the .scene-plate
// rules in globals.css and finaleFrame() in lib/earth/view.ts.
const WIDE = "(orientation: landscape)";
const LAYERS = ["surface", "lights", "atmosphere"] as const;

// The two renders' shapes, for the frame the image fills (.scene-plate-frame).
const RATIOS = {
  "--plate-wide": `${EARTH_DESKTOP.width} / ${EARTH_DESKTOP.height}`,
  "--plate-tall": `${EARTH_MOBILE.width} / ${EARTH_MOBILE.height}`,
} as CSSProperties;

const srcSet = (frame: EarthFrame, layer: string, format: "avif" | "webp") =>
  frame.widths.map((w) => `/earth/earth-${frame.name}-${layer}-${w}.${format} ${w}w`).join(", ");

/**
 * The Earth the whole page is built around (lib/earth): the
 * live planet drawn over the page, its satellites on a canvas over that, and
 * the rendered Contact finale image
 * (scripts/render-earth.py) that the live Earth's last frame hands over to.
 * Over that last view the Contact pass is drawn on a canvas of its own:
 * Waterloo's pin and name, and the link to the satellite passing over it.
 *
 * It finds the page's own elements by their data-scene attributes, inside
 * the nearest .coast (app/page.tsx).
 */
export default function EarthScene() {
  const earthRef = useRef<HTMLCanvasElement>(null);
  const faceRef = useRef<HTMLCanvasElement>(null);
  const contactRef = useRef<HTMLCanvasElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  // The finale image is put in as the scene starts, not sent with the page:
  // the scene has asked for the Earth's maps by then, so they are fetched
  // first. The opening waits for it with everything else the page shows.
  const [plateWanted, setPlateWanted] = useState(false);

  useEffect(() => {
    const earth = earthRef.current;
    const face = faceRef.current;
    const contact = contactRef.current;
    const plate = plateRef.current;
    const root = earth?.closest<HTMLElement>(".coast");
    if (!earth || !face || !contact || !plate || !root) return;
    return startCoast({ root, earth, face, contact, plate, needPlate: () => setPlateWanted(true), flight: theFlight });
  }, []);

  return (
    <>
      <canvas ref={earthRef} aria-hidden="true" className="scene-layer scene-earth" />
      <div ref={plateRef} aria-hidden="true" className="scene-plate">
        <div className="scene-plate-frame" style={RATIOS}>
        {plateWanted &&
          LAYERS.map((layer) => (
            <picture key={layer}>
              <source media={WIDE} type="image/avif" srcSet={srcSet(EARTH_DESKTOP, layer, "avif")} sizes="100vw" />
              <source media={WIDE} type="image/webp" srcSet={srcSet(EARTH_DESKTOP, layer, "webp")} sizes="100vw" />
              <source type="image/avif" srcSet={srcSet(EARTH_MOBILE, layer, "avif")} sizes="100vw" />
              <img
                src={`/earth/earth-mobile-${layer}-${EARTH_MOBILE.widths[0]}.webp`}
                srcSet={srcSet(EARTH_MOBILE, layer, "webp")}
                sizes="100vw"
                alt=""
                decoding="async"
                // It fills the window, which a browser takes for urgent. It
                // isn't seen until the last screen; the maps go first.
                fetchPriority="low"
                draggable={false}
              />
            </picture>
          ))}
        </div>
      </div>
      <canvas ref={faceRef} aria-hidden="true" className="scene-layer scene-face" />
      <canvas ref={contactRef} aria-hidden="true" className="scene-layer m-scene-layer" />
      {/* Shows only when the first screen takes a while to load. */}
      <div aria-hidden="true" className="scene-loading">
        <span className="scene-loading-line">
          <span />
        </span>
        <span className="scene-loading-text">
          <span data-load="what">Loading</span>
          <span data-load="pct">0%</span>
        </span>
      </div>
    </>
  );
}

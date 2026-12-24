// The Contact pass: what the last screen draws over the finale's Earth. A
// ring stands on Waterloo's lights with its name beside it. While the ember
// satellite is above Waterloo's horizon its signal runs down to Waterloo as a
// stream of short pulses along the line of sight, the way a ground station
// hears a satellite, and for as long as that link stands the viewfinder
// brackets lock onto the satellite and its height and speed show beside it.
//
// It has a canvas of its own, above everything else the scene draws and the
// shade under the footer, and under the footer's own words. The stage calls
// it once a frame with the frame's camera and where the ember satellite is
// (stage.ts), so everything here is placed with the Earth's own projection.
import { MU } from "@/lib/earth-scene";
import { thousands } from "@/lib/thousands";
import { lift, litAt } from "./first-light";
import { DEG, RE, dot, ecef, len, smoothstep, unit, type Vec3 } from "./math";
import type { Dawn } from "./renderer";
import { BRASS, EMBER, orbitPoint, rgba, type Rgb, type Ring } from "./satellites";
import { see, type Camera, type Seen } from "./view";

const INK: Rgb = [236, 238, 244];
/** The page's own dark. */
const VOID = "rgb(7,8,13)";
/** Waterloo, Ontario, where the finale's render has it (scripts/render-earth.py). */
const WATERLOO = ecef(43.4643, -80.5204, RE);
const PLACE = "Waterloo";
/** A ground station hears a satellite once it is this far above the horizon, degrees. */
const MASK = 5;
/** The brackets close on the satellite in this long, ms. */
const CLOSE = 260;
/** The signal's pulses: how fast they run down the line of sight, px a
 *  second, how far apart they come, px, and the length of each one's fading
 *  tail, px. The same on every screen, so a longer link carries more of them. */
const PULSE_SPEED = 120;
const PULSE_GAP = 26;
const PULSE_TAIL = 9;
const PULSE_STEPS = 5;

/** One frame, as the stage has it. */
export type PassFrame = {
  /** The window's width, and its height at its tallest. */
  W: number;
  H: number;
  /** The bottom edge of the bar. */
  top: number;
  /** How far into the last screen's view the page is, 0 to 1. The pass belongs
   *  to that view and is drawn that strongly. */
  show: number;
  /** The light coming up as the page opens, while it does (first-light.ts). */
  dawn?: Dawn;
  cam: Camera;
  /** The same view with the Earth unturned (`rest` in Shot), and how far to
   *  either side the pointer can turn it, in radians. */
  rest: Camera;
  most: number;
  /** The ember satellite's orbit and where on it the satellite is, on a frame
   *  it was drawn. */
  ember: { orbit: Ring; u: number } | null;
  /** How far the satellites have faded in since the opening, 0 to 1. */
  alpha: number;
};

export type ContactPass = {
  draw(f: PassFrame): void;
  destroy(): void;
};

/** Somewhere on the canvas, in px from its top left corner. */
type Box = { x0: number; y0: number; x1: number; y1: number };
/** A place for Waterloo's name beside its pin, with the leader line that ties
 *  the two together where the name stands off from it (from and to, in px
 *  from the pin). */
type Spot = { align: "left" | "right"; x: number; y: number; leader: [number, number, number, number] | null };

/**
 * Sets the pass up on its canvas, inside `root` (the element around the
 * whole page). With reduced motion nothing in it runs off the clock: the
 * scene only repaints when something changes, so a closing bracket or a
 * fading word could be left stuck half way.
 */
export function createContactPass({
  root,
  canvas,
  reduced,
}: {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  reduced: boolean;
}): ContactPass | null {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const c: CanvasRenderingContext2D = context;

  // The page's two typefaces, read once: asking the page for them on every
  // frame of a pass is work for nothing.
  const families: Record<string, string> = {};
  const family = (name: string, fallback: string) =>
    (families[name] ??= getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback);
  const mono = () => family("--font-jbmono", "monospace");
  const serif = () => family("--font-fraunces", "serif");

  // --- The canvas ---------------------------------------------------------------------
  // As large as the stage's own, and sized again only when the window changes.
  let sized = "";
  let scale = 1; // device px per CSS px
  let painted = false; // something is on the canvas from the last frame
  function fit(W: number, H: number) {
    scale = Math.min(2, window.devicePixelRatio || 1);
    const key = `${W}x${H}@${scale}`;
    if (key !== sized) {
      sized = key;
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      canvas.width = Math.round(W * scale);
      canvas.height = Math.round(H * scale);
      painted = false; // a resized canvas starts clear
    }
    c.setTransform(scale, 0, 0, scale, 0, 0);
  }

  // --- The page's own words near the pin ----------------------------------------------
  // The finale's caption and the footer: on a phone they stand right by
  // Waterloo. Lines pass behind them and the names keep clear of them, and the
  // satellite's readout of the words over the Earth as well. They move with
  // the page, so they are read again a few times a second.
  let busy: Box[] = [];
  let over: Box[] = [];
  let busyAt = -1e9;
  function written(now: number) {
    if (now - busyAt < 250) return busy;
    busyAt = now;
    const origin = canvas.getBoundingClientRect();
    const boxes = (selector: string) =>
      [...root.querySelectorAll(selector)]
        .flatMap((el) => [...el.getClientRects()])
        .filter((r) => r.width > 0 && r.height > 0)
        .map((r) => ({ x0: r.left - origin.left, y0: r.top - origin.top, x1: r.right - origin.left, y1: r.bottom - origin.top }));
    busy = boxes(".end-caption span, .end-foot footer span");
    over = boxes("#contact > h2, #contact > div > p, #contact > div a");
    return busy;
  }

  // --- Lock-on ------------------------------------------------------------------------
  let lockedAt = 0; // when the brackets started closing on this pass, ms; 0 before that
  let side = 0; // where the readout stands: to the satellite's right (1), to its left (-1) or, with no room, nowhere
  let sideAt = 0; // since when, ms

  function brackets(x: number, y: number, half: number, arm: number, alpha: number) {
    c.strokeStyle = rgba(EMBER, alpha);
    c.lineWidth = 1.5;
    c.lineCap = "butt";
    c.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      c.moveTo(x + sx * half, y + sy * (half - arm));
      c.lineTo(x + sx * half, y + sy * half);
      c.lineTo(x + sx * (half - arm), y + sy * half);
    }
    c.stroke();
  }

  // The pass's words as small pictures, each drawn once and then slid along
  // with what it belongs to: the satellite, or Waterloo as the Earth turns.
  // Words drawn straight onto a moving spot do not glide: the browser sets
  // each letter on the pixel grid, so beside something that moves under half
  // a pixel a frame they hop a whole pixel at a time, up and down and
  // unevenly sideways, while the brackets and the ring move smoothly. A
  // picture can be placed between pixels.
  type Label = { key: string; picture: HTMLCanvasElement; w: number; h: number };
  const labels: Record<string, Label & { text: number }> = {};
  /** The words at Waterloo. `text` is how wide they are, without the picture's
   *  own margins (LABEL). They have to be as sharp with the Earth at rest as
   *  the page's own words, wherever between the pixels it comes to rest, so
   *  they are drawn half as large again as they will show. */
  const LABEL = { side: 7, base: 15, h: 22 };
  function label(line: string, font: string, ink: string) {
    const key = `${line}|${font}|${scale}`;
    const old = labels[font];
    if (old?.key === key) return old;
    const picture = old?.picture ?? document.createElement("canvas");
    const g = picture.getContext("2d");
    if (!g) return null;
    const grain = scale * 1.5;
    g.font = font;
    const text = g.measureText(line).width;
    picture.width = Math.ceil((text + 2 * LABEL.side) * grain); // (which clears it, too)
    picture.height = Math.ceil(LABEL.h * grain);
    g.setTransform(grain, 0, 0, grain, 0, 0);
    g.font = font;
    g.fillStyle = ink;
    g.fillText(line, LABEL.side, LABEL.base);
    return (labels[font] = { key, picture, text, w: picture.width / grain, h: picture.height / grain });
  }
  /** Sets one down with its words starting, or ending, at x and standing on y. */
  function set(l: { picture: HTMLCanvasElement; text: number; w: number; h: number }, align: "left" | "right", x: number, y: number, alpha: number) {
    c.globalAlpha = alpha;
    c.drawImage(l.picture, x - LABEL.side - (align === "right" ? l.text : 0), y - LABEL.base, l.w, l.h);
    c.globalAlpha = 1;
  }

  // The readout, on a plate of its own.
  let tag: Label | null = null;
  function readout(line: string) {
    const font = `11px ${mono()}`;
    const key = `${line}|${font}|${scale}`;
    if (tag && tag.key === key) return tag;
    const picture = document.createElement("canvas");
    const g = picture.getContext("2d");
    if (!g) return null;
    g.font = font;
    // Whole device pixels, so that standing on the grid it is drawn one for one.
    picture.width = Math.ceil((g.measureText(line).width + 14) * scale);
    picture.height = Math.ceil(20 * scale);
    const w = picture.width / scale;
    const h = picture.height / scale;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    // A plate of the page's own dark, because the satellite crosses the
    // Earth and the page's text as well as sky: against the sky the plate
    // can't be seen.
    g.fillStyle = VOID;
    g.fillRect(0, 0, w, h);
    // A hairline in the brackets' ember makes it a tag where it crosses
    // something, and not a strip cut out of it.
    g.strokeStyle = rgba(EMBER, 0.4);
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, w - 1, h - 1);
    g.font = font;
    g.textBaseline = "middle";
    g.textAlign = "left";
    g.fillStyle = rgba(INK, 0.95);
    g.fillText(line, 7, h / 2 + 0.5);
    tag = { key, picture, w, h };
    return tag;
  }
  // Drawn before the typeface arrived, it would keep the stand-in's letters.
  const onFonts = () => {
    tag = null;
    for (const font of Object.keys(labels)) delete labels[font];
  };
  document.fonts?.addEventListener("loadingdone", onFonts);

  /** Is the satellite on screen, clear of the Earth and of the window's edges? */
  const inFrame = (f: PassFrame, sat: Seen) => {
    const bottom = Math.min(f.H, window.innerHeight);
    return sat.z > 0 && sat.clearance > 0 && sat.x > 16 && sat.x < f.W - 16 && sat.y > f.top + 8 && sat.y < bottom - 16;
  };

  /** The brackets and the readout, at the link's own strength: they fall away
   *  with its line as the satellite sinks to Waterloo's horizon, and with no
   *  link there is no lock-on at all. */
  function lockOn(f: PassFrame, sat: Seen | null, now: number, strength: number) {
    if (!(strength > 0) || !f.ember || !sat || !inFrame(f, sat)) {
      lockedAt = 0;
      side = 0;
      return;
    }
    if (!lockedAt) lockedAt = now;
    // As dim as the satellite itself where it rises through the air at the Earth's edge.
    const seen = f.alpha * smoothstep(-2, 45, sat.clearance) * strength;
    // The brackets close in over a quarter of a second and flash as they
    // settle, as the ones round a project screenshot do.
    const t = reduced ? 1 : Math.min(1, (now - lockedAt) / CLOSE);
    const ease = 1 - Math.pow(1 - t, 3);
    const half = 13 + (1 - ease) * 16;
    const flash = reduced ? 0 : t >= 1 ? Math.exp(-(now - lockedAt - CLOSE) / 220) : 0;
    brackets(sat.x, sat.y, half, 6, (0.55 + 0.45 * flash) * seen);
    if (t < 1) return;
    // One line, the same on every pass and every screen.
    const r = f.ember.orbit.radius;
    const plate = readout(`${Math.round(r - RE)} km up, ${Math.sqrt(MU / r).toFixed(2)} km/s`);
    if (!plate) return;
    // To the satellite's right, or else to its left. It stays on the one side
    // for as long as there is room, gone by the time it would touch the window's
    // edge or anything written, and only then comes up on the other: it never
    // lies on the page's words, and never jumps across the satellite.
    const left = (to: number) => (to > 0 ? sat.x + 22 : sat.x - 22 - plate.w);
    const room = (to: number) => {
      const x0 = left(to);
      const x1 = x0 + plate.w;
      const y0 = sat.y - plate.h / 2;
      const y1 = y0 + plate.h;
      let gap = Math.min(x0 - 8, f.W - 8 - x1);
      for (const r of [...busy, ...over]) gap = Math.min(gap, Math.max(r.x0 - x1, x0 - r.x1, r.y0 - y1, y0 - r.y1));
      return smoothstep(2, 12, gap);
    };
    if (!side || !room(side)) {
      const next = room(1) ? 1 : room(-1) ? -1 : 0;
      if (next !== side) sideAt = now;
      side = next;
    }
    if (!side) return;
    const clear = room(side);
    // (With less motion nothing moves on from a half faded label.)
    const fade = reduced ? Math.round(clear) : clear * Math.min(1, (now - Math.max(sideAt, lockedAt + CLOSE)) / 180);
    c.globalAlpha = seen * fade;
    c.drawImage(plate.picture, left(side), sat.y - plate.h / 2, plate.w, plate.h);
    c.globalAlpha = 1;
  }

  // --- The link -----------------------------------------------------------------------
  let linked = false;
  let linkedAt = 0;
  let linkUp = 0; // how firmly the link stands, 0 to 1: the strength its line is drawn at

  /** The pin and its name, and the link while the satellite is in contact.
   *  `at` is where the satellite is, and `sat` how the camera sees it. */
  function pass(f: PassFrame, at: Vec3 | null, sat: Seen | null, now: number) {
    const show = f.show;
    const pin = show < 0.02 ? null : see(f.cam, WATERLOO);
    if (!pin || pin.z <= 0) {
      linked = false;
      linkUp = 0;
      return;
    }
    const narrow = f.W < 768;
    // Elevation of the satellite above Waterloo's horizon, and how far away it is.
    let up = -90;
    let range = 0;
    if (at) {
      const to: Vec3 = [at[0] - WATERLOO[0], at[1] - WATERLOO[1], at[2] - WATERLOO[2]];
      range = len(to);
      up = Math.asin(dot(unit(to), unit(WATERLOO))) / DEG;
    }
    // Shown only while the satellite is on screen: it is in range a little
    // before it comes into the window, and a line running off the bottom edge
    // reads as a mistake.
    const onScreen = !!sat && sat.z > 0 && sat.x > -10 && sat.x < f.W + 10 && sat.y > f.top && sat.y < f.H - 4;
    const inContact = onScreen && up > MASK;
    if (inContact && !linked) linkedAt = now;
    linked = inContact;
    linkUp = inContact ? Math.min(1, (up - MASK) / 6) * show : 0;

    // Lines pass behind the page's own words: those are cut out of what gets stroked.
    const words = written(now);
    const behindWords = (stroke: () => void) => {
      c.save();
      c.beginPath();
      c.rect(0, 0, f.W, f.H);
      for (const r of words) c.rect(r.x0 - 4, r.y0 + 1, r.x1 - r.x0 + 8, r.y1 - r.y0 - 2);
      c.clip("evenodd");
      stroke();
      c.restore();
    };

    // The link: the satellite's signal, short ember pulses running straight
    // down the line of sight to Waterloo. A radio link is straight, and a
    // stream of pulses stays apart from the orbit's own line, which on a
    // phone runs almost alongside it.
    if (inContact && sat) {
      const dx = pin.x - sat.x;
      const dy = pin.y - sat.y;
      const L = Math.hypot(dx, dy);
      if (L > 12) {
        const ux = dx / L;
        const uy = dy / L;
        // The stream spans the whole line from the start, since a signal
        // arrives at once: as the link forms it runs out from the satellite to
        // Waterloo in the time the brackets take to close, then flows on. The
        // pulses are spaced from Waterloo's end (`run` counts from L), so they
        // reach it at a steady beat however the satellite moves. With reduced
        // motion the stream stands still.
        const reach = reduced ? L : L * (1 - Math.pow(1 - Math.min(1, (now - linkedAt) / CLOSE), 3));
        const run = L + PULSE_GAP / 2 + (reduced ? 0 : ((now - linkedAt) / 1000) * PULSE_SPEED);
        const skip = Math.ceil((run - L) / PULSE_GAP);
        behindWords(() => {
          c.lineWidth = 1.5;
          c.lineCap = "round";
          for (let d = run - skip * PULSE_GAP; d >= 0; d -= PULSE_GAP) {
            // While the link forms, the stream ends where it has reached.
            const head = Math.min(d, reach);
            const tail = Math.max(0, d - PULSE_TAIL);
            if (head - tail < 0.5) continue;
            // Each pulse comes out of the satellite's glow and sinks into Waterloo's ring.
            const a = 0.9 * linkUp * smoothstep(0, 14, head) * smoothstep(0, 12, L - head);
            if (a < 0.01) continue;
            // It fades out along its tail, in steps too small to tell.
            for (let i = 0; i < PULSE_STEPS; i++) {
              const from = tail + ((head - tail) * i) / PULSE_STEPS;
              c.strokeStyle = rgba(EMBER, lift((a * Math.max(0, i - 0.5)) / PULSE_STEPS, (a * (i + 0.5)) / PULSE_STEPS));
              c.beginPath();
              c.moveTo(sat.x + ux * from, sat.y + uy * from);
              c.lineTo(sat.x + ux * head, sat.y + uy * head);
              c.stroke();
            }
          }
        });
      }
    }

    // The pin: a ring on Waterloo's lights. As a link forms, a second ring
    // runs out from it once.
    const sinceLink = (now - linkedAt) / 1000;
    if (!reduced && inContact && sinceLink < 0.9) {
      const k = sinceLink / 0.9;
      c.strokeStyle = rgba(EMBER, 0.7 * (1 - k) * show);
      c.lineWidth = 1;
      c.beginPath();
      c.arc(pin.x, pin.y, 4 + 16 * k, 0, Math.PI * 2);
      c.stroke();
    }
    c.strokeStyle = rgba(EMBER, show);
    c.lineWidth = 1;
    c.beginPath();
    c.arc(pin.x, pin.y, 3.5, 0, Math.PI * 2);
    c.stroke();

    // Its name goes up and to the left of the pin, into the dark over Lake
    // Huron, unless the page's own caption or footer is there (they are on a
    // phone). Then it takes the first spot beside the pin that is clear. The
    // spot is chosen for where Waterloo is with the Earth unturned, clear for
    // as far as the pointer can take it to either side (and a sixth of that up
    // and down), so the name never changes sides as the Earth turns.
    const home = f.most ? see(f.rest, WATERLOO) : pin;
    const sway = f.most ? Math.max(0, (RE * f.most * f.rest.f) / home.distance - 6) : 0;
    const free = (x0: number, y0: number, x1: number, y1: number) =>
      x0 - sway >= 8 &&
      x1 + sway <= f.W - 8 &&
      !words.some(
        (r) => x0 - sway < r.x1 + 6 && x1 + sway > r.x0 - 6 && y0 - sway / 6 < r.y1 && y1 + sway / 6 > r.y0,
      );
    const fits = (align: Spot["align"], x: number, y: number, w: number, rise: number) =>
      align === "right" ? free(x - w, y - rise, x, y + 3) : free(x, y - rise, x + w, y + 3);
    const spots: Spot[] = [
      { align: "right", x: home.x - 20, y: home.y - 12, leader: [-5, -4, -16, -12.5] },
      { align: "right", x: home.x - 11, y: home.y + 5, leader: null },
      { align: "left", x: home.x + 11, y: home.y + 5, leader: null },
      { align: "left", x: home.x + 20, y: home.y - 12, leader: [5, -4, 16, -12.5] },
      { align: "right", x: home.x - 24, y: home.y - 38, leader: [-4, -5, -19, -35] },
    ];
    // The place name is a caption, and captions are brass.
    const place = label(PLACE, `italic 16px ${serif()}`, rgba(BRASS, 1));
    if (!place) return;
    const spot = spots.find((s) => fits(s.align, s.x, s.y, place.text, 13)) || spots[0];
    const leader = spot.leader;
    if (leader) {
      behindWords(() => {
        c.strokeStyle = rgba(EMBER, 0.6 * show);
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(pin.x + leader[0], pin.y + leader[1]);
        c.lineTo(pin.x + leader[2], pin.y + leader[3]);
        c.stroke();
      });
    }
    set(place, spot.align, spot.x + pin.x - home.x, spot.y + pin.y - home.y, show);
    // On a phone there is no room for more on Waterloo's line, and stacked
    // over its name it reads as clutter: the link says it alone there.
    if (!inContact || narrow) return;

    // "In contact" and how far: on the name's line beyond it, else above it,
    // else below it. If none of those is clear the link itself says it.
    const report = label(`In contact, ${thousands(Math.round(range))} km away`, `12px ${mono()}`, rgba(INK, 1));
    if (!report) return;
    const out = spot.align === "right" ? -1 : 1;
    const where = [
      [spot.x + out * (place.text + 14), spot.y],
      [spot.x, spot.y - 18],
      [spot.x, spot.y + 17],
    ].find(([x, y]) => fits(spot.align, x, y, report.text, 10));
    if (!where) return;
    const on = (reduced ? 1 : Math.min(1, sinceLink / 0.25)) * linkUp;
    set(report, spot.align, where[0] + pin.x - home.x, where[1] + pin.y - home.y, 0.95 * on);
  }

  return {
    draw(frame) {
      // What is written at Waterloo comes up with its lights.
      const f = { ...frame, show: frame.show * litAt(WATERLOO, frame.cam.C, frame.dawn) };
      fit(f.W, f.H);
      const now = performance.now();
      const at = f.ember ? orbitPoint(f.ember.orbit, f.ember.u) : null;
      const sat = at ? see(f.cam, at) : null;
      // The canvas is touched only while there is something on it, or
      // something to take off it. Wiped on every frame it would be a
      // full-screen picture for the browser to put together again each time,
      // with nothing on it for most of the page.
      if (painted) c.clearRect(0, 0, f.W, f.H);
      painted = f.show >= 0.02;
      pass(f, at, sat, now);
      lockOn(f, sat, now, linked ? linkUp : 0);
    },
    destroy() {
      document.fonts?.removeEventListener("loadingdone", onFonts);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}

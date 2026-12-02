// The Contact pass: what the last screen draws over the finale's Earth. A
// ring stands on Waterloo's lights with its name beside it. While the ember
// satellite is above Waterloo's horizon a line links the two, the way a
// ground station holds a satellite, and for as long as that link stands the
// viewfinder brackets lock onto the satellite and its height and speed show
// beside it.
//
// It has a canvas of its own, above everything else the scene draws and the
// shade under the footer, and under the footer's own words. The stage calls
// it once a frame with the frame's camera and where the ember satellite is
// (stage.ts), so everything here is placed with the Earth's own projection.
import { MU } from "@/lib/earth-scene";
import { DEG, RE, dot, ecef, len, smoothstep, unit, type Vec3 } from "./math";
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
/** Where the link would run along the orbit's own line, its middle stands
 *  this far off it, px. */
const CLEAR = 22;
/** The brackets close on the satellite in this long, ms, and the link's line
 *  runs out to it in the same time. */
const CLOSE = 260;

/** One frame, as the stage has it. */
export type PassFrame = {
  /** The window's width, and its height at its tallest. */
  W: number;
  H: number;
  /** The bottom edge of the bar. */
  top: number;
  /** How much of the finale image shows over the live Earth, 0 to 1. The pass
   *  belongs to that view and is drawn as strongly as it shows. */
  show: number;
  cam: Camera;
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
  // Waterloo. Lines pass behind them and the names keep clear of them. They
  // move with the page, so they are read again a few times a second.
  let busy: Box[] = [];
  let busyAt = -1e9;
  function written(now: number) {
    if (now - busyAt < 250) return busy;
    busyAt = now;
    const origin = canvas.getBoundingClientRect();
    busy = [];
    for (const el of root.querySelectorAll(".end-caption span, .end-foot footer span")) {
      for (const r of el.getClientRects()) {
        if (r.width > 0 && r.height > 0) {
          busy.push({ x0: r.left - origin.left, y0: r.top - origin.top, x1: r.right - origin.left, y1: r.bottom - origin.top });
        }
      }
    }
    return busy;
  }

  // --- Lock-on ------------------------------------------------------------------------
  let lockedAt = 0; // when the brackets started closing on this pass, ms; 0 before that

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

  // The readout as a small picture, drawn once and then slid along with the
  // satellite. Words drawn straight onto a moving spot do not glide: the
  // browser sets each letter on the pixel grid, so beside a satellite that
  // moves under half a pixel a frame they hop a whole pixel at a time, up
  // and down and unevenly sideways, while the brackets round the satellite
  // move smoothly. A picture can be placed between pixels.
  let tag: { key: string; picture: HTMLCanvasElement; w: number; h: number } | null = null;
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
    const fade = reduced ? seen : Math.min(1, (now - lockedAt - CLOSE) / 180) * seen;
    // To the satellite's right, or to its left where the window ends first.
    const right = sat.x < f.W - (plate.w + 46);
    const x0 = right ? sat.x + 22 : sat.x - 22 - plate.w;
    c.globalAlpha = fade;
    c.drawImage(plate.picture, x0, sat.y - plate.h / 2, plate.w, plate.h);
    c.globalAlpha = 1;
  }

  // --- The link -----------------------------------------------------------------------
  let linked = false;
  let linkedAt = 0;
  let linkUp = 0; // how firmly the link stands, 0 to 1: the strength its line is drawn at

  // Where the line of sight from Waterloo would run along the orbit's own
  // line, it bows off it instead. On a phone Waterloo lies almost exactly on
  // the orbit's path as drawn, so for the whole pass a straight line would
  // lie within 2 px of the orbit's and read as part of it. It bows to the
  // outside of the orbit's curve, which stays the same side all pass (the
  // side the orbit happens to be on flips with every pixel), far enough for
  // its middle to stand CLEAR px off the orbit, less on a short line. It
  // eases in and out, so it never jumps. On a laptop the two never meet and
  // the line stays straight.
  let bowNow = 0;
  let bowAt = 0;
  function linkBow(cam: Camera, ember: { orbit: Ring; u: number }, pin: Seen, sat: Seen, now: number) {
    let want = 0;
    const dx = sat.x - pin.x;
    const dy = sat.y - pin.y;
    const L = Math.hypot(dx, dy);
    if (L > 40) {
      // The orbit from a little ahead of the satellite to well behind it, on screen.
      const pts: Seen[] = [];
      for (let k = -24; k <= 60; k++) pts.push(see(cam, orbitPoint(ember.orbit, ember.u - k * 0.02)));
      // Where it comes nearest the line, along the line's middle stretch.
      let best: { off: number; i: number } | null = null;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (p.z <= 0) continue;
        const along = ((p.x - pin.x) * dx + (p.y - pin.y) * dy) / (L * L);
        if (along < 0.15 || along > 0.85) continue;
        const off = (dx * (p.y - pin.y) - dy * (p.x - pin.x)) / L; // signed: + is to the line's left
        if (!best || Math.abs(off) < Math.abs(best.off)) best = { off, i };
      }
      const clear = Math.min(CLEAR, L * 0.22);
      if (best && Math.abs(best.off) < clear) {
        // Which way the orbit bends there: from a point to the middle of its
        // neighbours points into the bend, so its outside is the other way.
        const a = pts[Math.max(0, best.i - 3)];
        const b = pts[best.i];
        const d = pts[Math.min(pts.length - 1, best.i + 3)];
        const inward = ((a.x + d.x) / 2 - b.x) * (-dy / L) + ((a.y + d.y) / 2 - b.y) * (dx / L);
        const out = inward > 0 ? -1 : 1; // the outside, as a side of the line (+ is its left)
        // Past the orbit if it is on the outside, short of it if it is inside.
        want = out * (clear + best.off * out);
      }
    }
    const dt = Math.min(0.1, (now - (bowAt || now)) / 1000);
    bowAt = now;
    bowNow = reduced ? want : bowNow + (want - bowNow) * Math.min(1, dt * 10);
    return Math.abs(bowNow) < 0.3 ? 0 : bowNow;
  }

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
    if (inContact && !linked) {
      linkedAt = now;
      bowNow = 0;
      bowAt = 0;
    }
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

    // The link: an ember hairline from the pin to the satellite.
    if (inContact && sat && f.ember) {
      // It runs out from Waterloo to the satellite as the link forms, in the
      // time the brackets take to close on it.
      const reach = reduced ? 1 : 1 - Math.pow(1 - Math.min(1, (now - linkedAt) / CLOSE), 3);
      const bow = linkBow(f.cam, f.ember, pin, sat, now);
      behindWords(() => {
        c.strokeStyle = rgba(EMBER, 0.6 * linkUp);
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(pin.x, pin.y);
        if (!bow) c.lineTo(pin.x + (sat.x - pin.x) * reach, pin.y + (sat.y - pin.y) * reach);
        else {
          // A curve whose middle stands `bow` px off the straight line: its
          // control point is the line's middle pushed out twice that. As the
          // link forms, only the first `reach` of the curve is drawn.
          const L = Math.hypot(sat.x - pin.x, sat.y - pin.y);
          const cx = (pin.x + sat.x) / 2 - ((sat.y - pin.y) / L) * 2 * bow;
          const cy = (pin.y + sat.y) / 2 + ((sat.x - pin.x) / L) * 2 * bow;
          const ax = pin.x + (cx - pin.x) * reach;
          const ay = pin.y + (cy - pin.y) * reach;
          const bx = cx + (sat.x - cx) * reach;
          const by = cy + (sat.y - cy) * reach;
          c.quadraticCurveTo(ax, ay, ax + (bx - ax) * reach, ay + (by - ay) * reach);
        }
        c.stroke();
      });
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
    // phone). Then it takes the first spot beside the pin that is clear.
    const free = (x0: number, y0: number, x1: number, y1: number) =>
      x0 >= 8 && x1 <= f.W - 8 && !words.some((r) => x0 < r.x1 + 6 && x1 > r.x0 - 6 && y0 < r.y1 && y1 > r.y0);
    const fits = (align: Spot["align"], x: number, y: number, w: number, rise: number) =>
      align === "right" ? free(x - w, y - rise, x, y + 3) : free(x, y - rise, x + w, y + 3);
    const spots: Spot[] = [
      { align: "right", x: pin.x - 20, y: pin.y - 12, leader: [-5, -4, -16, -12.5] },
      { align: "right", x: pin.x - 11, y: pin.y + 5, leader: null },
      { align: "left", x: pin.x + 11, y: pin.y + 5, leader: null },
      { align: "left", x: pin.x + 20, y: pin.y - 12, leader: [5, -4, 16, -12.5] },
      { align: "right", x: pin.x - 24, y: pin.y - 38, leader: [-4, -5, -19, -35] },
    ];
    const placeFont = `italic 16px ${serif()}`;
    c.textBaseline = "alphabetic";
    c.font = placeFont;
    const placeW = c.measureText(PLACE).width;
    const spot = spots.find((s) => fits(s.align, s.x, s.y, placeW, 13)) || spots[0];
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
    // The place name is a caption, and captions are brass.
    c.textAlign = spot.align;
    c.fillStyle = rgba(BRASS, show);
    c.fillText(PLACE, spot.x, spot.y);
    // On a phone there is no room for more on Waterloo's line, and stacked
    // over its name it reads as clutter: the link says it alone there.
    if (!inContact || narrow) return;

    // "In contact" and how far: on the name's line beyond it, else above it,
    // else below it. If none of those is clear the link itself says it.
    const report = `In contact, ${Math.round(range).toLocaleString("en-US")} km away`;
    c.font = `12px ${mono()}`;
    const reportW = c.measureText(report).width;
    const out = spot.align === "right" ? -1 : 1;
    const where = [
      [spot.x + out * (placeW + 14), spot.y],
      [spot.x, spot.y - 18],
      [spot.x, spot.y + 17],
    ].find(([x, y]) => fits(spot.align, x, y, reportW, 10));
    if (!where) return;
    const on = (reduced ? 1 : Math.min(1, sinceLink / 0.25)) * linkUp;
    c.fillStyle = rgba(INK, 0.95 * on);
    c.fillText(report, where[0], where[1]);
  }

  return {
    draw(f) {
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

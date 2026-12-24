// The opening, "first light". What the loading line does once the page is
// ready: it runs out to both edges of the window and bends down into the
// Earth's limb, the Sun sets along it, and the camera, still gliding in over
// the coast, slows to a stop on the first screen's own view as the city
// lights come up. The name rises through it, as it always has.
//
// Everything here ends exactly on the first screen as it stands, so nothing
// the first screen was laid out for changes.
import type { Dawn } from "./renderer";
import { DEG, RE, add, clamp01, cross, dot, easeInOut, len, mix, scale, slerp, smoothstep, unit, type Vec3 } from "./math";

/** The clock the name and the text run on starts this long after the opening does, s. */
export const LEAD_IN = 0.4;
/** The camera has come to rest, and the Sun is where the first screen has it, by here, s. */
export const LANDED = 2.7;
/** How far back along its way the camera starts, in degrees round the Earth. */
const BACK = 15;
/** Where along the limb the Sun sets, degrees round from the middle of the view. */
const SUNSET_AT = 15;
/** How far under the horizon the Sun is there as the Earth comes in, and how far it drops, degrees. */
const SUN_FROM = -0.4;
const SUN_TO = 9;

/** Turns a vector about an axis (a unit vector) by an angle in radians. */
function turn(v: Vec3, axis: Vec3, by: number): Vec3 {
  const c = Math.cos(by);
  const s = Math.sin(by);
  return add(add(scale(v, c), cross(axis, v), s), axis, dot(axis, v) * (1 - c));
}

/** The camera's own directions on the ground under it: up, the way it faces, and to its right. */
function ground(C: Vec3, fwd: Vec3) {
  const up = unit(C);
  const ahead = unit(add(fwd, up, -dot(fwd, up)));
  return { up, ahead, right: cross(ahead, up) };
}

/** The same view from further round the Earth: `ahead` and `aside` are how
 *  far, in radians. The Earth's edge stays where it is on screen, whatever
 *  they are; only the land under it moves. */
export function roundTheEarth(C: Vec3, fwd: Vec3, ahead: number, aside: number): { C: Vec3; fwd: Vec3 } {
  if (!ahead && !aside) return { C, fwd };
  const g = ground(C, fwd);
  const a = cross(g.up, g.ahead);
  const b = cross(g.up, g.right);
  return {
    C: turn(turn(C, a, ahead), b, aside),
    fwd: turn(turn(fwd, a, ahead), b, aside),
  };
}

const slow = (x: number) => 1 - Math.pow(1 - clamp01(x), 3.2);

/** How far the camera still has to come, radians (0 once it has landed). */
export const stillToCome = (since: number) => (since >= LANDED ? 0 : -BACK * DEG * (1 - slow((since - 0.25) / (LANDED - 0.25))));

/** How much of the Earth is there, 0 to 1. It is whole before the name starts
 *  up behind it; what comes up after that is its light (dawn). */
export const earthIn = (since: number) => smoothstep(0.24, 0.4, since);

/** How far the lights have come up at a place on it, 0 to 1 (uWake in the
 *  shader): what is written there comes up with them. */
export function litAt(place: Vec3, C: Vec3, dawn?: Dawn): number {
  if (!dawn || dawn.wake <= -0.9) return 1;
  const far = Math.acos(dot(unit(place), unit(C))) / Math.acos(RE / len(C));
  return smoothstep(0.1, 0.3, far - dawn.wake);
}

/** Where the Sun is while the opening plays: going down on the limb a little
 *  right of the middle, then away along it to where the first screen has it,
 *  leaving the last of the dusk at the right edge. */
export function settingSun(C: Vec3, fwd: Vec3, since: number, rest: Vec3): { sun: Vec3; dawn: Dawn } {
  const g = ground(C, fwd);
  const way = add(scale(g.ahead, Math.cos(SUNSET_AT * DEG)), g.right, Math.sin(SUNSET_AT * DEG));
  const horizon = Math.acos(RE / len(C));
  const fall = clamp01((since - 0.3) / 1.25);
  const under = mix(SUN_FROM, SUN_TO, fall * fall) * DEG;
  const at = horizon + Math.PI / 2 + under;
  const low = add(scale(g.up, Math.cos(at)), way, Math.sin(at));
  const sun = slerp(low, rest, easeInOut(clamp01((since - 0.55) / (LANDED - 0.55))));
  // The highest it stands over any part of the limb.
  const zenith = Math.acos(Math.min(1, Math.max(-1, dot(unit(sun), g.up))));
  const high = horizon + Math.PI / 2 - zenith;
  return {
    sun,
    dawn: {
      ink: smoothstep(0.26, 0.85, since),
      wake: mix(1.1, -0.35, clamp01((since - 0.5) / 1.35)),
      bloom: smoothstep(0.3, 0.6, since) * (1 - smoothstep(0.75, 1.7, since)),
      high,
    },
  };
}

export type FirstLight = {
  W: number;
  since: number;
  /** The loading line as it stood: its height on screen, and where it began and had got to, px from the middle of the window. */
  from: { y: number; left: number; right: number };
  /** The top of the limb. */
  apexY: number;
  /** How far the limb has dropped below its top, dx px to either side. */
  drop: (dx: number) => number;
};

const EMBER: Vec3 = [224, 69, 95];
const LIT: Vec3 = [255, 224, 200];

/** How strong a stroke has to be to lift what is under it from one strength to
 *  another. The fades along a line are made of strokes over each other: for a
 *  gradient, a browser that is new here stops the whole screen for a quarter
 *  of a second, to work out how to draw one. */
export const lift = (from: number, to: number) => (to - from) / (1 - from);

/** The line itself, from where it stood to where the Earth's edge is. */
export function drawFirstLight(c: CanvasRenderingContext2D, { W, since, from, apexY, drop }: FirstLight) {
  const gone = 1 - smoothstep(0.62, 1.15, since);
  if (gone <= 0) return;
  // It runs out first, and comes down and bends as it does.
  const run = 1 - Math.pow(1 - clamp01(since / 0.55), 3);
  const bend = easeInOut(clamp01(since / 0.62));
  const left = mix(from.left, -W / 2 - 90, run);
  const right = mix(from.right, W / 2 + 90, run);
  const y0 = mix(from.y, apexY, bend);
  const heat = smoothstep(0.02, 0.42, since);
  const rgb = [0, 1, 2].map((i) => Math.round(mix(EMBER[i], LIT[i], heat))).join(",");
  const N = 112;
  const line = Array.from({ length: N + 1 }, (_, i): [number, number] => {
    const dx = mix(left, right, i / N);
    return [W / 2 + dx, y0 + drop(Math.abs(dx)) * bend];
  });
  // Brightest in the middle, thinning out to nothing at its ends: each stroke
  // is a little shorter than the one under it, and brings it up to `to`.
  const edge = mix(1, 0, smoothstep(0, 0.3, since));
  const side = mix(1, 0.8, heat);
  const bright = (t: number) => (t < 0.32 ? mix(edge, side, t / 0.32) : mix(side, 1, (t - 0.32) / 0.18));
  const STEP = 2;
  const strokes: { path: Path2D; to: number }[] = [];
  for (let i = 0; i < N / 2; i += STEP) {
    const path = new Path2D();
    for (let j = i; j <= N - i; j++) path.lineTo(...line[j]);
    strokes.push({ path, to: bright((i + STEP / 2) / N) });
  }
  const stroke = (a: number, by: (from: number, to: number) => number) => {
    let was = 0;
    strokes.forEach(({ path, to }, i) => {
      const add = by(a * was, a * to);
      // (less than one of the screen's 255 steps waits for the next)
      if (add < 1 / 255 && (i < strokes.length - 1 || add < 0.5 / 255)) return;
      c.strokeStyle = `rgba(${rgb},${add.toFixed(4)})`;
      c.stroke(path);
      was = to;
    });
  };
  c.save();
  c.lineCap = "round";
  c.lineJoin = "round";
  c.globalCompositeOperation = "lighter";
  for (const [width, alpha] of [[22, 0.035], [11, 0.07], [5, 0.14]] as const) {
    c.lineWidth = width;
    stroke(alpha * gone * heat, (from, to) => to - from);
  }
  c.globalCompositeOperation = "source-over";
  c.lineWidth = mix(1, 1.6, heat);
  stroke(gone, lift);
  c.restore();
}

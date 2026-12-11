export type ConstellationName =
  | "cygnus"
  | "sagittarius"
  | "orion"
  | "canisMajor"
  | "coronaBorealis"
  | "gemini";

type ConstellationData = {
  /** x, y and radius of each star, as traced from its reference. */
  stars: [number, number, number][];
  edges: [number, number][];
  /** How far it's turned clockwise from the reference when drawn, in
   *  degrees. Most read best the way the sky shows them. */
  turn?: number;
  /** How many times larger it's drawn than the measure every figure shares
   *  (LOOKS), for one that looks smaller than the others at that measure. */
  scale?: number;
};

// One figure for each section, in the page's order: Overview, About,
// Projects, Experience, Awards, Contact.
export const CONSTELLATIONS: Record<ConstellationName, ConstellationData> = {
  // Cygnus, dot for dot from NOIRLab's own pattern for it (10 stars, north
  // up): the swan's body runs from Deneb, the largest, at the tail through Sadr
  // at the breast and down the long neck to Albireo at the beak. Each wing is a
  // closed outline: from Sadr out through Delta to Iota and back along Omicron
  // 2 to Deneb on one side (with Kappa past Iota at the tip), and from Sadr out
  // through Epsilon to Zeta and back along Nu to Deneb on the other. Left as
  // the chart has it, the way the sky shows it at its highest over Waterloo,
  // when it passes almost overhead: the swan glides down to the right, south
  // along the Milky Way. Climbing in the east it flies level and setting in the
  // west it stands upright as the Northern Cross, but both are taller or wider
  // and neither sits as level on a title. Drawn 1.1 times the size the shared
  // measure gives it: its wings are two closed shapes with short sides, so at
  // that measure it looks a little smaller than Sagittarius and Gemini, and at
  // 1.2 it looks larger than they do.
  cygnus: {
    scale: 1.1,
    stars: [
      [514.8, 526.8, 4], // Deneb (Alpha)
      [592, 635.2, 3.5], // Sadr (Gamma)
      [854.9, 870.7, 3], // Albireo (Beta)
      [727.8, 517.3, 3], // Delta
      [488.1, 771.6, 3.5], // Epsilon
      [358.4, 843.5, 3], // Zeta
      [759.38, 366.73, 2.5], // Iota
      [791, 323, 2.5], // Kappa
      [610.8, 472.9, 2.5], // Omicron 2
      [449.2, 613.8, 2.5], // Nu
    ],
    // The body, then one wing and its tip, then the other.
    edges: [
      [0, 1], [1, 2],
      [1, 3], [3, 6], [6, 8], [8, 0], [6, 7],
      [1, 4], [4, 5], [5, 9], [9, 0],
    ],
  },
  // Sagittarius, traced from the reference photo: arrow tip upper-right,
  // teapot bowl at left, spout and handle to the lower right.
  sagittarius: {
    stars: [
      [228, 20, 3.5],
      [178, 75, 4],
      [125, 95, 3.5],
      [97, 85, 3],
      [64, 105, 3.5],
      [78, 137, 3],
      [194, 140, 4],
      [236, 153, 3.5],
      [181, 202, 3.5],
      [194, 239, 3],
    ],
    edges: [
      [0, 1], [1, 2], [1, 6], [2, 3], [3, 4], [4, 5],
      [5, 2], [5, 8], [2, 6], [6, 7], [6, 8], [7, 8], [8, 9],
    ],
  },
  // Orion, dot for dot from EarthSky's chart of the whole hunter (18 stars,
  // same orientation). His shoulders are Betelgeuse and Bellatrix, the belt
  // runs Alnitak, Alnilam, Mintaka, and Saiph and Rigel are his knees. The
  // club rises from Betelgeuse through Xi and Nu to the two Chis, and the
  // shield, the arc of the six Pi stars, hangs from a faint star under
  // Bellatrix. The chart is an evening view to the southwest, so he stands
  // tipped about 30 degrees clockwise from north up: the same tip Canis Major
  // has, and the hunter and his dog lean together, as they set together.
  // Drawn 1.2 times the size the shared measure gives him: with so many stars
  // and such short lines he looks smaller than the others at the same average
  // width. At 1.2 his lines are about as long as Gemini's and Canis Major's,
  // the other busy figures.
  orion: {
    scale: 1.2,
    stars: [
      [334.08, 346.4, 4], // Betelgeuse
      [455.03, 354.91, 3.5], // Bellatrix
      [462.19, 446.23, 2.5], // the faint star under Bellatrix
      [302.09, 554.6, 3.5], // Alnitak
      [334.5, 556, 3.5], // Alnilam
      [364.08, 551.19, 3], // Mintaka
      [193.74, 676.58, 3], // Saiph
      [355.66, 736.13, 4], // Rigel
      [335.33, 180.5, 2.5], // Xi
      [359.82, 177.43, 2.5], // Nu
      [436.29, 81.71, 2.5], // Chi 2
      [481.5, 113.5, 2.5], // Chi 1
      [643.37, 453.63, 2.5], // Pi 1
      [651.26, 488.42, 2.5], // Pi 2
      [631.67, 526.5, 3], // Pi 3
      [612.63, 547.37, 2.5], // Pi 4
      [564.42, 597.94, 2.5], // Pi 5
      [533.71, 600.29, 2.5], // Pi 6
    ],
    // The body and legs, then the club, then the shield.
    edges: [
      [0, 1], [0, 3], [1, 2], [2, 5], [3, 4], [4, 5], [3, 6], [5, 7], [6, 7],
      [0, 8], [8, 9], [8, 10], [9, 11],
      [2, 14], [14, 13], [13, 12], [14, 15], [15, 16], [16, 17],
    ],
  },
  // Canis Major, dot for dot from the NOIRLab reference chart (13 stars,
  // north up): the head (Theta, Muliphein, Iota), Sirius, the largest, at the
  // throat, the front leg out to Mirzam, the back down through Wezen, the
  // hind leg to Adhara, and the tail at Aludra. Turned 30 degrees clockwise,
  // so it reads as a dog mid-leap, where north up it sits upright. It's a
  // real view: from Waterloo the figure tips about 32 degrees this way three
  // hours after it crosses due south, following Orion down into the west.
  canisMajor: {
    turn: 30,
    stars: [
      [265.09, 49.29, 2.5], // Theta
      [232.31, 105.15, 2.5], // Muliphein (Gamma)
      [300, 120, 4], // Sirius
      [259.86, 125.51, 2.5], // Iota
      [384.83, 142.02, 3.5], // Mirzam (Beta)
      [331, 160.32, 2.5], // Nu 2
      [272.14, 175.78, 2.5], // Pi, as near as the chart places it
      [239.75, 233.95, 3], // Omicron 2
      [270.32, 237.86, 2.5], // Omicron 1
      [218.33, 273.85, 3.5], // Wezen (Delta)
      [243.19, 296.14, 2.5], // Sigma
      [254.14, 313.57, 3.5], // Adhara (Epsilon)
      [167.31, 321.71, 3], // Aludra (Eta)
    ],
    edges: [
      [0, 1], [0, 3], [1, 3], [3, 2], [2, 4], [4, 5], [5, 8],
      [2, 6], [6, 7], [7, 9], [9, 12], [9, 10], [10, 11], [8, 11],
    ],
  },
  // Corona Borealis, point-for-point from the NOIRLab reference image, then
  // turned 6° clockwise: an open crown running from Iota at the upper left,
  // down through the bowl, and up to Theta at the upper right. Alphecca, the
  // brightest, is the slightly larger star at the lower right of the bowl.
  // Turned a little further so the crown sits level, its two tips at one
  // height.
  coronaBorealis: {
    turn: 5,
    stars: [
      [64, 77, 3],
      [77, 156, 3],
      [123, 180, 3],
      [160, 177, 3],
      [208, 169, 3.5],
      [248, 109, 3],
      [224, 52, 3],
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]],
  },
  // Gemini, point-for-point from the NOIRLab reference photo (16 stars,
  // same orientation): top hub with the head star upper-right and a short
  // branch upper-left, a five-star cluster on the left with three branch
  // tips, a long arm to the right ending in a three-star chain plus a
  // hanging star, and the lower body dropping to two leg lines. Turned so the
  // twins stand upright, side by side.
  gemini: {
    turn: 15,
    stars: [
      [208, 32, 3.5],
      [108, 7, 3],
      [150, 49, 3],
      [184, 130, 3],
      [78, 53, 3],
      [64, 30, 2.5],
      [103, 56, 2.5],
      [45, 69, 2.5],
      [87, 122, 3.5],
      [222, 176, 3],
      [255, 184, 2.5],
      [271, 188, 2.5],
      [197, 195, 3],
      [62, 179, 3],
      [161, 225, 3],
      [125, 253, 3],
    ],
    edges: [
      [0, 2], [1, 2], [2, 6], [6, 4], [4, 5], [4, 7], [4, 8],
      [2, 3], [3, 9], [9, 10], [10, 11], [3, 12],
      [8, 13], [13, 15], [8, 14],
    ],
  },
};

/**
 * What each figure's card says: its name, and one fact about it. The fact
 * goes with the figure, whichever section it stands by.
 */
export const CARDS: Record<ConstellationName, { name: string; fact: string }> = {
  cygnus: {
    name: "Cygnus",
    fact: "Volunteers spotted a star here in 2015 that dims by up to 22% with no pattern. Astronomers wondered if an alien megastructure was blocking its light, and it still isn’t fully explained.",
  },
  sagittarius: {
    name: "Sagittarius",
    fact: "The black hole at the centre of our galaxy sits behind these stars. It’s four million times heavier than the Sun, and the first picture of it was taken in 2022.",
  },
  orion: {
    name: "Orion",
    fact: "Betelgeuse, the red star on his shoulder, is a dying giant. When it explodes sometime in the next 100,000 years, it’ll be bright enough to see during the day.",
  },
  canisMajor: {
    name: "Canis Major",
    fact: "Its brightest star, Sirius, outshines every other star in the night sky. Circling Sirius is a dead star the size of Earth that weighs about as much as the Sun.",
  },
  coronaBorealis: {
    name: "Corona Borealis",
    fact: "One of its stars flares up about every 80 years, bright enough to see without a telescope. It last did in 1946, so it’s due any night now.",
  },
  gemini: {
    name: "Gemini",
    fact: "Pluto was found in this patch of sky in 1930 by Clyde Tombaugh, a Kansas farm kid who was 24 and hadn’t gone to college.",
  },
};

/**
 * How large every constellation is drawn, in the units of its own frame. The
 * measure is a figure's width averaged over every direction (the perimeter of
 * its outline, divided by pi), which is close to how large it looks: a long
 * thin figure and a round open one of the same average width read as the same
 * size, where giving them the same height or the same box does not. The page
 * maps this many units to --star-size (globals.css).
 */
export const LOOKS = 220;
// From the frame's edge to the centre of the outermost star.
const MARGIN = 12;

const round = (v: number) => Math.round(v * 100) / 100;

type Point = [number, number];

/** The outline around a set of points (their convex hull), in order. */
function outline(points: Point[]): Point[] {
  const pts = [...points].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const turn = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length >= 2 && turn(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(pts), ...half(pts.reverse())];
}

export type Placed = {
  stars: [number, number, number][];
  edges: [number, number][];
  /** The frame the figure is drawn in (the SVG's viewBox), fitted round it. */
  width: number;
  height: number;
};

const done = new Map<ConstellationName, Placed>();

/**
 * A constellation as it's drawn: turned by its `turn`, scaled so it looks as
 * large as every other one (LOOKS, times its own `scale` where it has one),
 * and set in a frame fitted round it. The page stands each frame at the right
 * end of its section's title (lib/sky.ts), so they all sit the same way
 * against it. Star sizes aren't scaled.
 */
export function placed(name: ConstellationName): Placed {
  const before = done.get(name);
  if (before) return before;
  const { stars, edges, turn = 0, scale = 1 } = CONSTELLATIONS[name];
  const a = (turn * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const turned = stars.map(([x, y, r]) => [x * cos - y * sin, x * sin + y * cos, r]);
  const rim = outline(turned.map(([x, y]) => [x, y]));
  let around = 0;
  for (let i = 0; i < rim.length; i++) {
    const p = rim[i];
    const q = rim[(i + 1) % rim.length];
    around += Math.hypot(q[0] - p[0], q[1] - p[1]);
  }
  const k = (LOOKS * scale) / (around / Math.PI);
  const left = Math.min(...turned.map((s) => s[0]));
  const top = Math.min(...turned.map((s) => s[1]));
  const right = Math.max(...turned.map((s) => s[0]));
  const bottom = Math.max(...turned.map((s) => s[1]));
  const result: Placed = {
    // Rounded, so the server and every browser write the same numbers.
    stars: turned.map(([x, y, r]) => [round(MARGIN + (x - left) * k), round(MARGIN + (y - top) * k), r]),
    edges,
    width: round((right - left) * k + 2 * MARGIN),
    height: round((bottom - top) * k + 2 * MARGIN),
  };
  done.set(name, result);
  return result;
}

// "Down the coast": what the page does with the live Earth.
//
// The camera starts off Newfoundland at dusk, looking down the lit coast with
// the name standing across the limb. Scrolling carries it out over the
// Atlantic and south through the night, always looking back at the coast, and
// lands it exactly on the Contact finale's view. The Earth is drawn over the
// page, so the name sets behind it and every section rises from behind it.
// Over the finale's view the Contact pass is drawn: Waterloo's pin and the
// link to the satellite passing over it (contact.ts).
//
// The page marks the elements this needs with data-scene attributes
// (app/page.tsx and the section components).
import { createContactPass } from "./contact";
import { clamp01, dot, easeInOut, easeOut, ecef, mix, smoothstep, DEG, RE } from "./math";
import { LANDED, earthIn, roundTheEarth, settingSun, stillToCome, type FirstLight } from "./first-light";
import { reword } from "@/lib/reword";
import { createEarthRenderer } from "./renderer";
import type { Flight, Rise } from "@/lib/intro/gate";
import { createStage, type Moment, type Shot } from "./stage";
import { aim, blend, finalePose, glowHeight, limbDrop, type Pose } from "./view";

// --- The name -------------------------------------------------------------------------
// Fraunces at its display size, measured in name sizes: from the top of the
// limb up to the bottom of the line above the name, and the baseline's
// distance below the top of the name's line box. If the heading typeface or
// the name ever changes, these need measuring again.
const CAPS = 0.63;
const BASELINE = 0.7915;
/** The baseline rests this far below the top of the limb, so the feet of the
 *  middle letters stand across it. At rest a second copy of the name shows
 *  them in front of the Earth (hidden behind it, the letters looked cut off
 *  at a phone's size). */
const SUNK = 0.0715;
/** The name comes up from behind the Earth to just clear of it (its baseline
 *  on the top of the limb) by PEAK seconds, then comes forward and settles
 *  down across the limb, in front, over SETTLE seconds. Scrolling undoes it
 *  over the first LIFT of the first screen's scroll: up clear of the Earth,
 *  then back behind it, where it sets. At the top of that move nothing of
 *  the name is over the Earth, which is when it changes sides. */
const PEAK = 1.3;
const SETTLE = 0.6;
const LIFT = 0.08;
/** As it sets, the name sinks until the Earth covers all of it. How far that
 *  is comes from its own outline: only three places on it can be the last to
 *  go, the top of the d near the middle, the peak of the A, and the dot of
 *  the i at the far end. Each is how far out from the middle it stands, as a
 *  share of half the name's width, and how high above the baseline, in name
 *  sizes. Out is a share of the width, not of the size, because Fraunces
 *  draws wider letters at small sizes (the name is 3.67 sizes wide on a
 *  laptop and 4.19 on a 320 px phone). Measured like CAPS and BASELINE, and
 *  to be measured again with them. */
const LAST_OUT: [number, number][] = [
  [0.26, 0.75],
  [0.925, 0.715],
  [0.995, 0.685],
];
/** The last of the name is behind the Earth this far through the first
 *  screen's scroll, 0 to 1. It is hidden only at the very end of it, with
 *  nothing left in sight to vanish. */
const SET_BY = 0.985;
/** The loading line shows once the page has been loading this long, ms (as in
 *  the styles), and then stays up at least this long. */
const LINE_AFTER = 900;
const LINE_LEAST = 800;
/** The least space kept between the name and each edge of the window, px. */
const NAME_MARGIN = 12;
/** Sky kept clear between the last line of Contact and the Earth's glow, px. */
const CONTACT_CLEAR = 14;
/** While reading, the top of the Earth stands this far down the window, on
 *  upright screens as on landscape ones. */
const FLOOR = 0.84;

// --- The camera's night ---------------------------------------------------------------
// Only a strip of the Earth shows while reading, and a strip is the far
// horizon. So the camera keeps its distance: from off Newfoundland it swings
// out over the Atlantic and south to the Caribbean, about 3,000 km off the lit
// seaboard and looking at it, which keeps the cities on the horizon the whole
// way down the page. The last stretch brings it in over Florida.
const LOOK: [number, number] = [40, -79]; // the middle of the lights
/** Scroll progress, latitude, longitude, altitude in km. */
const ROUTE: [number, number, number, number][] = [
  [0, 50, -52, 2700],
  [0.3, 45, -36, 2700],
  [0.6, 33, -38, 2700],
  [0.85, 20, -55, 2600],
  [1.1, 24, -78, 2100],
];

function bearing(lat1: number, lon1: number, lat2: number, lon2: number) {
  const dl = (lon2 - lon1) * DEG;
  const y = Math.sin(dl) * Math.cos(lat2 * DEG);
  const x = Math.cos(lat1 * DEG) * Math.sin(lat2 * DEG) - Math.sin(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.cos(dl);
  return (Math.atan2(y, x) / DEG + 360) % 360;
}

/** A smooth curve through the route (no stopping at each point). */
function along(p: number): [number, number, number] {
  let i = 0;
  while (i < ROUTE.length - 2 && p > ROUTE[i + 1][0]) i++;
  const a = ROUTE[i];
  const b = ROUTE[i + 1];
  const before = ROUTE[i - 1] || a;
  const after = ROUTE[i + 2] || b;
  const span = b[0] - a[0];
  const t = clamp01((p - a[0]) / span);
  const t2 = t * t;
  const t3 = t2 * t;
  const at = (k: 1 | 2 | 3) => {
    const m0 = ((b[k] - before[k]) / (b[0] - before[0])) * span;
    const m1 = ((after[k] - a[k]) / (after[0] - a[0])) * span;
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * m1;
  };
  return [at(1), at(2), at(3)];
}

function cruise(p: number) {
  const [lat, lon, alt] = along(p);
  return aim(lat, lon, alt, bearing(lat, lon, LOOK[0], LOOK[1]), 42);
}

/** An element's top edge below an ancestor's, ignoring transforms (a section
 *  still sliding into view measures as where it will rest). */
function offsetWithin(el: HTMLElement, ancestor: HTMLElement) {
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== ancestor) {
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return node ? y : el.getBoundingClientRect().top - ancestor.getBoundingClientRect().top;
}

/**
 * Starts the scene inside `root` (the element around the whole page). Returns
 * a function that stops it and puts everything back.
 */
export function startCoast({
  root,
  earth,
  face,
  contact,
  plate,
  needPlate,
  flight,
}: {
  root: HTMLElement;
  earth: HTMLCanvasElement;
  face: HTMLCanvasElement;
  /** The Contact pass's canvas (contact.ts). */
  contact: HTMLCanvasElement;
  plate: HTMLElement;
  needPlate: () => void;
  /** The film that opens the page, for a visit that has one (lib/intro). */
  flight: Flight | null;
}): () => void {
  const find = (name: string) => root.querySelector<HTMLElement>(`[data-scene="${name}"]`);
  const name = find("name");
  const front = find("name-front");
  const pin = find("pin");
  const heroEl = find("hero");
  const topEl = find("hero-top");
  const bandEl = find("hero-band");
  const page = find("page");
  const end = find("end");
  const lastLine = find("contact-last");
  if (!name || !pin || !heroEl || !topEl || !bandEl || !page || !end) return () => {};
  const projects = [...root.querySelectorAll<HTMLElement>('[data-scene="project"]')];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Behind the film there is time to get ready without a stumble.
  const renderer = createEarthRenderer(
    earth,
    flight?.holds
      ? () => {
          root.dataset.gl = "off";
          opens = false;
          flight.giveUp();
        }
      : null,
    flight?.holds ? { fetch: flight.lead(), draw: flight.whenAtRest() } : null,
  );
  // Without WebGL2 the finale image stands in for the live Earth, and the
  // first screen is laid out for it (globals.css).
  if (!renderer.ok) root.dataset.gl = "off";
  // Whether the opening is drawn (first-light.ts), or the Earth only fades in.
  let opens = renderer.ok && !reduced;

  // --- The first screen ---------------------------------------------------------------
  // It has to hold the bar, the line above the name, the name, and under the
  // limb at the left edge the two sentences and the buttons, on dark ocean.
  // So the horizon's height and the name's size are worked out from what is
  // left once the text is measured, not fixed.
  let box: { top: number; band: number; gutter: number; bottom: number } | null = null;
  let lay: {
    W: number;
    H: number;
    size: number;
    gap: number;
    heroY: number;
    bandY: number | null;
    /** Half the name's width as it is drawn, px. */
    half: number;
  } | null = null;
  const measureHero = () => {
    box = {
      top: topEl.offsetHeight,
      band: bandEl.offsetHeight,
      gutter: bandEl.offsetLeft,
      bottom: heroEl.offsetHeight - bandEl.offsetTop - bandEl.offsetHeight,
    };
    lay = null;
  };
  function heroLayout(W: number, H: number, portrait: boolean, hero: Pose, gl: boolean) {
    if (lay && lay.W === W && lay.H === H) return lay;
    if (!box) measureHero();
    const b = box!;
    const wide = W >= 1100;
    const short = H < 720;
    const bar = W < 768 ? 56 : 64;
    const tiny = !wide && H < 520; // a phone held sideways: the name gives up some height to the text
    // As wide as the screen allows, and no taller than about a third of it.
    let size = Math.min(0.245 * W, (tiny ? 0.34 : 0.46) * H);
    // 0.245 is Fraunces's width for this name. If the face on screen sets it
    // wider (a fallback while Fraunces loads, or a browser that draws it
    // differently), the name is brought in until it fits the window.
    const widthPerPx = name!.getBoundingClientRect().width / (parseFloat(getComputedStyle(name!).fontSize) || 1);
    if (widthPerPx > 0) size = Math.min(size, (W - 2 * NAME_MARGIN) / widthPerPx);
    const gap = short ? 20 : 28; // between the line above the name and its capitals
    const above = bar + (short ? 12 : 22) + b.top + gap; // the line above the name clears the bar
    // On a wide screen the text under the limb stands on the Earth, clear of
    // the limb where it is lowest.
    const room = wide ? H - b.bottom - b.band - (short ? 12 : 18) - limbDrop(hero, W / 2 - b.gutter) : Infinity;
    if (above + CAPS * size > room) size = Math.min(size, Math.max(0.16 * W, (room - above) / CAPS));
    const least = above + CAPS * size;
    let heroY = Math.max(least, Math.min(H * (portrait ? 0.36 : 0.56), room));
    // Without WebGL the stand-in image can't sit higher than the finale has
    // it, so the horizon starts there and everything placed from it follows.
    if (!gl) heroY = Math.max(heroY, finalePose(W, H).apex[1]);
    // Narrow screens have no dark side for the sentences and buttons to stand
    // on, and the bottom edge is where a phone gets read last. So they stand a
    // little above the middle of the Earth that is on show, never less than a
    // hand's breadth under the limb.
    let bandY: number | null = null;
    if (!wide) {
      const heroH = heroEl!.offsetHeight;
      const free = heroH - heroY - b.band;
      bandY = Math.min(heroY + Math.min(220, Math.max(tiny ? 40 : 96, 0.45 * free)), heroH - (tiny ? 16 : 32) - b.band);
      if (!tiny) bandY = Math.max(bandY, heroY + 40); // on a very small screen it runs off the bottom sooner than up over the name
    }
    // (If the name can't be measured, its width on a laptop serves, 3.68 sizes.)
    const half = ((widthPerPx > 0 ? widthPerPx : 1 / 0.245 - 0.4) * size) / 2;
    lay = { W, H, size, gap, heroY, bandY, half };
    return lay;
  }

  // --- The horizon while reading ------------------------------------------------------
  // One height from the first section to the last: high enough to show the
  // lit coast, low enough that a whole project still fits above it. Titles
  // and cards come up from behind it. On a short window it gives way a
  // little, so a project keeps some room.
  let tallest = 0;
  let contactBottom = 0; // where the Contact text ends, below the top of the last screen
  const measure = () => {
    const beside = projects.length > 0 && getComputedStyle(projects[0]).display === "grid";
    tallest = beside ? Math.max(...projects.map((el) => el.offsetHeight)) : 0;
    contactBottom = lastLine ? offsetWithin(lastLine, end) + lastLine.offsetHeight : 0;
  };
  function floorAt(H: number, portrait: boolean) {
    if (portrait) return H * FLOOR;
    return Math.min(H * 0.9, Math.max(H * FLOOR, tallest ? 64 + tallest + 0.1 * H : 0));
  }

  // --- The globe answers the pointer --------------------------------------------------
  // On a laptop the Earth turns a little as the pointer moves, all the way
  // down the page, so it reads as the live thing it is. The turn is about the
  // Earth's own centre: its edge, and the name standing on it, stay where they
  // are. It follows on a spring.
  const mouse = renderer.ok && !reduced && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const TURN_SIDE = 1.7 * DEG;
  const TURN_AHEAD = 1.1 * DEG;
  /** On the last screen it turns less far ahead, by this share: Waterloo is
   *  near the bottom edge of a laptop's window there, and would go under it. */
  const AHEAD_LESS = 0.6;
  const want = { x: 0, y: 0 };
  const look = { x: 0, y: 0, vx: 0, vy: 0, at: 0 };
  const onPointer = (e: PointerEvent) => {
    // With a button down the pointer is busy with something else: a model
    // being turned, or words being selected.
    if (e.pointerType !== "mouse" || e.buttons) return;
    want.x = (e.clientX / window.innerWidth) * 2 - 1;
    want.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (mouse) window.addEventListener("pointermove", onPointer, { passive: true });
  function follow(now: number, much: number) {
    const dt = Math.min(0.034, Math.max(0, (now - look.at) / 1000));
    look.at = now;
    const W = 4.2; // how quickly the spring answers, per second
    for (const k of ["x", "y"] as const) {
      const vk = k === "x" ? "vx" : "vy";
      const to = want[k] * much;
      look[vk] += ((to - look[k]) * W * W - 2 * W * look[vk]) * dt;
      look[k] += look[vk] * dt;
      if (Math.abs(to - look[k]) < 0.0015 && Math.abs(look[vk]) < 0.003) {
        look[k] = to;
        look[vk] = 0;
      }
    }
  }
  // The loading line as the opening found it, and the limb's shape for the
  // window: where the line has to get to.
  let lineFrom: FirstLight["from"] = { y: 0, left: 0, right: 0 };
  let limb: { key: string; at: number[]; step: number } | null = null;
  function limbShape(W: number, H: number, hero: Pose) {
    const key = `${W}|${H}|${hero.f}`;
    if (limb?.key !== key) {
      const step = (W / 2 + 90) / 40;
      limb = { key, step, at: Array.from({ length: 42 }, (_, i) => limbDrop(hero, i * step)) };
    }
    const { at, step } = limb;
    return (dx: number) => {
      const i = Math.min(40, Math.floor(dx / step));
      return mix(at[i], at[i + 1], dx / step - i);
    };
  }

  // What pose() worked out that place() needs.
  let v = { pinLen: 1, heroY: 0, apexY: 0, size: 0, gap: 0, glow: 0, under: 0, depth: 0, bandY: null as number | null };
  let heroPose: Pose | null = null;
  /** The name's way up as place() has it, for the film that brings it up over its own end (lib/intro/rise.ts). */
  const rise = (): Rise => {
    const { size, heroY, under } = v;
    const [W, H] = [lay!.W, lay!.H];
    const { C, f } = heroPose!;
    const km = Math.sqrt(dot(C, C) - RE * RE) / f;
    return { size, top: heroY - BASELINE * size, under, edge: [W / 2, heroY], drop: limbShape(W, H, heroPose!), km };
  };

  function pose(m: Moment): Shot {
    const { W, H, y, max, p, portrait } = m;
    const pinLen = Math.max(1, pin!.offsetHeight - H);
    const endStart = offsetWithin(end!, document.body) - H;
    // Off Newfoundland, looking south-west down the coast: ocean on the left,
    // the lit coast running to the limb.
    const hero: Pose = { ...aim(50, -52, 2700, 232, 42), roll: 0, f: (portrait ? 0.90202 : 0.80017) * W, apex: [W / 2, 0] };
    const { size, heroY, gap, bandY, half } = heroLayout(W, H, portrait, hero, m.gl);
    hero.apex = [W / 2, heroY];
    const fin = finalePose(W, H);
    // No WebGL: the image can't sit higher than the finale has it. That is
    // the finale's own height, as the first screen was laid out for, not the
    // lowered one below.
    if (!m.gl) hero.apex[1] = Math.max(hero.apex[1], fin.apex[1]);
    heroPose = hero;
    // The Contact text stands in the sky over the finale's Earth. On a short
    // window the Earth would rise past it, so there the whole finale sits
    // lower by the difference. The gap is kept to the top of the limb's
    // glow, which is taller the larger the Earth is drawn.
    const sink = Math.max(0, H - end!.offsetHeight + contactBottom + CONTACT_CLEAR + glowHeight(fin) - fin.apex[1]);
    fin.apex = [fin.apex[0], fin.apex[1] + sink];
    const way: Pose = { ...cruise(p), roll: 0, f: hero.f, apex: hero.apex };
    const cam = blend(blend(hero, way, smoothstep(0, 0.22, p)), fin, smoothstep(0.8, 1, p));
    // Horizon: where the hero has it, then one steady height for the whole
    // read, then up to the finale's.
    const floor = floorAt(H, portrait);
    const endT = clamp01((y - endStart) / Math.max(1, max - endStart));
    const apexY =
      y < pinLen
        ? mix(hero.apex[1], floor, easeInOut(clamp01((y - pinLen * 0.08) / (pinLen * 0.92))))
        : mix(floor, fin.apex[1], easeInOut(endT));
    const glow = glowHeight(hero);
    // How far down the name has to start to be wholly behind the Earth: its
    // own height, and as much again as the limb has dropped away by the ends
    // of the name, where the first and last letters stand.
    const under = (BASELINE + 0.04) * size + limbDrop(hero, size / 0.49);
    // And how far down it has to sink, as the page scrolls, for the Earth to
    // cover all of it with the camera where it is now. Each of the last
    // places to go has to sink its own height, and as far again as the limb
    // has dropped away where it stands, or as far as the bottom of the window
    // if that comes first: on a laptop the limb has curved below the window
    // by the ends of the name, and the peak of the A leaves through the
    // bottom edge.
    const depth =
      0.012 * size +
      Math.max(...LAST_OUT.map(([out, high]) => high * size + Math.min(limbDrop(cam, out * half), H - apexY)));
    v = { pinLen, heroY: hero.apex[1], apexY, size, gap, glow, under, depth, bandY };
    // The Sun moves from dusk to the finale's pre-dawn.
    const sun = ecef(18, mix(143, 80, p));
    const opening = m.fresh && m.since < LANDED;
    const last = smoothstep(0.9, 1, endT);
    // The finale image can't turn. Where the pointer turns the Earth, the live
    // one stands on the last screen in its place. A graphics chip that has
    // trouble keeping up is spared the turning and gets the image, once the
    // Earth is back in line with it.
    const turns = mouse && m.sharp;
    if (mouse) follow(m.now, turns && m.since > LANDED ? 1 : 0);
    const image = turns ? 0 : 1 - smoothstep(0, 0.15, Math.hypot(look.x, look.y));
    const turned = roundTheEarth(
      cam.C,
      cam.fwd,
      (opening ? stillToCome(m.since) : 0) - look.y * TURN_AHEAD * (1 - AHEAD_LESS * last),
      look.x * TURN_SIDE,
    );
    const setting = opening ? settingSun(turned.C, turned.fwd, m.since, sun) : null;
    return {
      ...cam,
      ...turned,
      apex: [W / 2, apexY],
      sun: setting?.sun ?? sun,
      // The image's glow lies over the live Earth's own, so the sky there has
      // it twice over. Without the image the live Earth's is that deep itself.
      dawn: setting?.dawn ?? (last * (1 - image) > 0 ? { ink: 1, wake: -1, bloom: 0, high: 0, deep: last * (1 - image) } : undefined),
      rest: { C: cam.C, fwd: cam.fwd, sun, most: mouse ? TURN_SIDE : 0 },
      earthIn: opening ? earthIn(m.since) : 1,
      light:
        opening && y < 4
          ? { W, since: m.since, from: lineFrom, apexY, drop: limbShape(W, H, hero) }
          : null,
      last,
      plate: last * image,
      plateShift: sink,
      shells: smoothstep(0.12, 0.7, y / pinLen) * (1 - smoothstep(0.3, 0.75, endT)),
      top: W < 768 ? 56 : 64,
    };
  }

  // Styles are written only when they change, and straight onto the element
  // that moves, so a scroll frame doesn't restyle the page.
  const fading = heroEl.querySelectorAll<HTMLElement>(".hero-text, .hero-shade");
  const wrote = new Map<string, string>();
  const write = (key: string, value: string, apply: (value: string) => void) => {
    if (wrote.get(key) === value) return;
    wrote.set(key, value);
    apply(value);
  };

  function place(m: Moment) {
    const { y, time, later } = m;
    const { pinLen, heroY, apexY, size, gap, glow, under, depth, bandY } = v;
    const t = clamp01(y / pinLen);
    write("size", size.toFixed(1) + "px", (px) => (name!.style.fontSize = px));
    // Resting place: baseline a little below the top of the limb, in front
    // of the Earth. On load the name rises from behind the Earth until it
    // stands clear on the limb, then settles down in front of it. On scroll
    // it goes back up clear, then behind, and sets: the whole way, so that
    // the Earth has covered every letter by SET_BY, and never less than a
    // little over its own size.
    const rest = heroY + (SUNK - BASELINE) * size;
    const rise = (1 - easeOut(clamp01((time - 0.15) / (PEAK - 0.15)))) * under;
    const set = t * t * Math.max(size * 1.05, depth / (SET_BY * SET_BY)) + (apexY - heroY);
    // How far the name is from its place in front, back toward clear of the
    // Earth: 1 at the top of the move, 0 at rest.
    const clear = Math.max(1 - easeInOut((time - PEAK) / SETTLE), easeInOut(t / LIFT));
    const y0 = rest + rise + set - clear * SUNK * size;
    write("name", y0.toFixed(1), (px) => (name!.style.transform = `translate3d(-50%, ${px}px, 0)`));
    // Out of sight once it has set, and until the opening starts.
    write("gone", t >= 0.9995 || time <= 0 ? "hidden" : "", (value) => (name!.style.visibility = value));
    if (front) {
      // The copy in front of the Earth: the part of the name below the top
      // of the Earth's glow, while the name is on the near side. It changes
      // sides at the top of the move, over a moment, because the glow the
      // feet stand in there tints them a little when they are behind it.
      const near = Math.min(smoothstep(PEAK - 0.08, PEAK + 0.08, time), 1 - smoothstep(LIFT * 0.85, LIFT, t));
      write("front", near > 0 ? near.toFixed(3) : "", (value) => {
        front.style.opacity = value || "0";
        front.style.visibility = value ? "" : "hidden";
      });
      if (near > 0) {
        front.style.fontSize = name!.style.fontSize;
        front.style.transform = name!.style.transform;
        const line = apexY - glow - y0; // the top of the glow, below the top of the name's box
        write("cut", line.toFixed(1), (px) => (front.style.clipPath = `inset(${px}px -10% -50% -10%)`));
      }
    }
    // The line above the name sits on its bottom edge, a little over the capitals.
    write("top", (heroY - CAPS * size - gap).toFixed(0) + "px", (px) => heroEl!.style.setProperty("--top-y", px));
    write("band", bandY === null ? "" : bandY.toFixed(0) + "px", (px) =>
      px ? heroEl!.style.setProperty("--band-y", px) : heroEl!.style.removeProperty("--band-y"),
    );
    // The text fades in as the name rises, and out as it sets.
    const fade = (1 - smoothstep(0.06, 0.36, t)) * smoothstep(0.5, 1.7, later);
    write("fade", fade.toFixed(3), (value) => {
      for (const el of fading) el.style.opacity = value;
    });
    // Faded out: not clickable, not in the tab order.
    write("out", fade < 0.02 ? "1" : "", (value) => heroEl!.classList.toggle("gone", value === "1"));
  }

  measure();
  measureHero();
  // The scene has the first screen from here, so the styles that hide it
  // until then stand down; "wait" keeps the Earth out of sight until the
  // opening starts.
  root.dataset.scene = "wait";
  // Until then nothing on the page can be used: the styles stop it scrolling
  // and hide the bar, and inert keeps clicks, keyboard focus and screen
  // readers off it.
  root.inert = true;
  // The first section under the first screen, drawn once while the loading
  // line is up, too faint to see: a copy, since what waits to be scrolled to
  // would think it had been. The first scroll then has nothing new for the
  // browser to work out how to draw (rehearse, stage.ts).
  const dry = document.createElement("div");
  const first = page.querySelector("section");
  if (first && opens) {
    const copy = first.cloneNode(true) as HTMLElement;
    for (const el of [copy, ...copy.querySelectorAll("[id], [data-shot], [data-lock]")]) {
      el.removeAttribute("id");
      el.removeAttribute("data-shot");
      el.removeAttribute("data-lock");
    }
    dry.className = "page m-dry";
    dry.setAttribute("aria-hidden", "true");
    dry.append(copy);
    root.append(dry);
  }
  // The loading line: how much is here, counted up smoothly, and what is
  // still to come.
  const loadWhat = root.querySelector<HTMLElement>('[data-load="what"]');
  const loadPct = root.querySelector<HTMLElement>('[data-load="pct"]');
  // Drawn straight onto the line. As a CSS variable on the element round the
  // page it was handed down to everything in it, and every frame of the
  // loading restyled the whole page.
  const loadFill = root.querySelector<HTMLElement>(".scene-loading-line span");
  const drawLoad = (part: number) => {
    if (loadFill) loadFill.style.transform = `scaleX(${part.toFixed(3)})`;
    if (loadPct) reword(loadPct, Math.round(part * 100) + "%");
  };
  let loadPart = 0;
  let loadShown = 0;
  let loadRaf = 0;
  const showLoad = () => {
    loadRaf = 0;
    // Quicker at the end: the line is on its way out by then.
    const step = loadPart >= 1 ? 0.35 : 0.14;
    loadShown = reduced || loadPart - loadShown < 0.004 ? loadPart : loadShown + (loadPart - loadShown) * step;
    drawLoad(loadShown);
    if (loadShown < loadPart) loadRaf = requestAnimationFrame(showLoad);
  };
  // A load that has taken more than a moment shows the loading line.
  const slow = window.setTimeout(() => (root.dataset.slow = "1"), Math.max(0, LINE_AFTER - performance.now()));
  // Once the line has shown it is seen through: it stays up for LINE_LEAST,
  // and long enough after the last piece to reach 100% and say so, before it
  // goes and the Earth comes in. Shown and gone in the same moment, it read
  // as a flicker. A load that ends just as the line starts to show doesn't
  // wait for it.
  const holdFor = () => {
    const now = performance.now();
    if (now < LINE_AFTER + 100) return 0;
    // Where the opening is drawn the line doesn't go, it becomes the Earth's
    // edge (first-light.ts), so it only has to have been seen to reach its
    // end.
    if (opens) return Math.max(LINE_AFTER + 500 - now, 220);
    return Math.max(LINE_AFTER + LINE_LEAST - now, 450);
  };
  // The project screenshots keep themselves out of sight until they have
  // arrived (components/ProjectShot.tsx), and say where they have got to in
  // data-shot. The opening waits for them as it does for the maps: this is
  // how many have settled, arrived or been given up on.
  const shots = () => {
    const all = root.querySelectorAll<HTMLElement>("[data-shot]");
    let settled = 0;
    for (const el of all) if (el.dataset.shot === "ready" || el.dataset.shot === "failed") settled++;
    return all.length ? settled / all.length : 1;
  };
  const pass = createContactPass({ root, canvas: contact, reduced });
  const stage = createStage({
    earth,
    renderer,
    face,
    plate,
    contact: pass,
    reduced,
    pose,
    place,
    needPlate,
    shots,
    onLoad: (part, what) => {
      loadPart = part;
      if (loadWhat) loadWhat.textContent = what ? "Loading " + what : "Ready";
      if (!loadRaf) loadRaf = requestAnimationFrame(showLoad);
    },
    holdFor,
    flight,
    rise,
    onBegin: (fresh) => {
      dry.remove();
      const line = root.querySelector<HTMLElement>(".scene-loading-line")?.getBoundingClientRect();
      const [left, wide] = line ? [line.left - window.innerWidth / 2, line.width] : [-130, 260];
      lineFrom = { y: line ? line.top + line.height / 2 : window.innerHeight / 2, left, right: left + wide * loadShown };
      if (fresh) root.dataset.first = "light";
      root.dataset.scene = "on";
      root.inert = false;
    },
  });
  if (!stage) {
    pass?.destroy();
    renderer.dispose();
    delete root.dataset.gl;
    delete root.dataset.scene;
    root.inert = false;
    window.clearTimeout(slow);
    return () => {};
  }

  const shotWatch = new MutationObserver(stage.arrived);
  shotWatch.observe(root, { subtree: true, attributes: true, attributeFilter: ["data-shot"] });
  const pageWatch = new ResizeObserver(() => {
    measure();
    stage.redraw();
  });
  pageWatch.observe(page);
  pageWatch.observe(end);
  const heroWatch = new ResizeObserver(() => {
    measureHero();
    stage.redraw();
  });
  heroWatch.observe(topEl);
  heroWatch.observe(bandEl);
  const onLoad = () => {
    measure();
    measureHero();
    stage.redraw();
  };
  window.addEventListener("resize", measureHero);
  window.addEventListener("load", onLoad);
  // The first screen is laid out from the text as it measures, so it's laid
  // out again once the web fonts are in.
  let stopped = false;
  document.fonts?.ready.then(() => {
    if (!stopped) onLoad();
  });

  return () => {
    stopped = true;
    dry.remove();
    window.removeEventListener("pointermove", onPointer);
    shotWatch.disconnect();
    pageWatch.disconnect();
    heroWatch.disconnect();
    window.removeEventListener("resize", measureHero);
    window.removeEventListener("load", onLoad);
    stage.destroy();
    pass?.destroy();
    renderer.dispose();
    delete root.dataset.scene;
    delete root.dataset.first;
    root.inert = false;
    delete root.dataset.gl;
    if (loadFill) loadFill.style.transform = "";
    cancelAnimationFrame(loadRaf);
    window.clearTimeout(slow);
    delete root.dataset.slow;
    name.style.fontSize = name.style.transform = name.style.visibility = "";
    if (front) front.style.fontSize = front.style.transform = front.style.visibility = front.style.opacity = front.style.clipPath = "";
    for (const prop of ["--top-y", "--band-y"]) heroEl.style.removeProperty(prop);
    for (const el of fading) el.style.opacity = "";
    heroEl.classList.remove("gone");
    plate.style.transform = plate.style.opacity = "";
  };
}

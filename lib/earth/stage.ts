// Ties the live Earth to the scroll. The page gives it two functions:
//   pose(m)       where the camera is for this scroll position (and the Sun,
//                 how much of the finale image shows, how many satellites)
//   place(m, shot) whatever page elements move with it
// The stage sizes the canvases, redraws the Earth only when the camera has
// moved, keeps the satellites going every frame, and lays the Contact finale
// image over the live Earth's last frame. Last of all it has the Contact pass
// drawn over that view (contact.ts).
import { EARTH_MOBILE, SUN } from "@/lib/earth-scene";
import type { ContactPass, PassFrame } from "./contact";
import { clamp01, smoothstep, type Vec3 } from "./math";
import type { Dawn, EarthRenderer } from "./renderer";
import {
  angularSpeed,
  shadowExit,
  drawDot,
  drawHero,
  drawTrack,
  flashPoint,
  inView,
  orbitPoint,
  passStart,
  ring,
  type Ring,
} from "./satellites";
import { LANDED, LEAD_IN, drawFirstLight, type FirstLight } from "./first-light";
import { camera, centreFor, finaleFrame, finalePose, type Pose } from "./view";
import type { Flight, Rise } from "@/lib/intro/gate";

/** Seconds of orbit per second on screen. */
const TIME_SCALE = 66;
/** How near the flash point counts as at it, in radians of orbit (2 degrees:
 *  half a second of a satellite's travel, and a few px on screen). */
const GLINT_NEAR = 0.035;
/** One flash a pass: a satellite that has just flashed sits out this long, in
 *  seconds on screen, so a flash point that moves ahead of it while the page
 *  scrolls can't set it off twice. */
const GLINT_REST = 3;
/** Three more shells that fade in while reading: OneWeb's near-polar one, a
 *  sun-synchronous one, and Starlink's 70° one. */
const SHELLS: Ring[] = [ring(1200, 87.9, -58), ring(560, 97.6, -104), ring(570, 70, -132)];
/** Zoomed in with two fingers, some browsers give the size of what is on show as the window's. */
const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
/** With reduced motion nothing moves by itself: the scene holds this moment. */
const STILL_TIME = 7;
const TURN = Math.PI * 2;
/** An angle brought into -pi to pi. */
const wrap = (a: number) => ((((a + Math.PI) % TURN) + TURN) % TURN) - Math.PI;
/** The ember satellites go round this many times faster than the rest, at one
 *  steady speed, so the flash comes a few seconds after one appears. */
const EMBER_PACE = 3;
const EMBERS = 1;
/** The sky is never empty for longer than this, in seconds: a lap takes about
 *  29 s on screen, so once an ember satellite is out of view it skips the
 *  rest of the far side and comes back into view this long after it left. */
const NEXT_AFTER = 5;
/** The longest the opening waits for what the page shows (the maps, the
 *  typeface, the project screenshots, the finale image), ms; how long it
 *  waits with nothing new arriving before it takes the load for stuck; and
 *  how long the Earth takes to fade in before the clock starts (as in the
 *  styles). */
const HOLD_MOST = 10000;
const HOLD_STUCK = 4000;
const EARTH_IN = 450;
/** Where the page has been on show without the scene for a while, this much of the opening is over, s: all of it. */
const LONG_OPEN = 10;
/** Everything can be there while the browser is still behind with drawing it, most of all where a film that was called off has only just made way for the page, and the opening's first moments would be missed. It starts once so many frames in a row took no longer than this, ms, or this long after it could have at the most, ms. */
const STEADY = { frames: 3, each: 40, most: 500 };
/** How much of the loading line each of those is, roughly as the bytes go:
 *  the maps are most of them. Without WebGL the finale image is the Earth,
 *  and takes the maps' share as well as its own. */
const SHARE = { maps: 0.6, finale: 0.15, shots: 0.2, lettering: 0.05 };
/** How long after the satellites first show the leading ember one comes into
 *  view, in seconds: as the name and the text settle. */
const RISE_AFTER = 1.1;
/** On upright screens the orbits' planes are turned about the Earth's axis as
 *  the page scrolls, by this share of how far the Sun has still to go to
 *  where the finale has it. The Sun moves 63 degrees of longitude from the
 *  first screen's dusk to the finale's pre-dawn, so the orbits start out 15
 *  degrees round, the other way, and are back where the finale's render has
 *  them by the last screen. Unturned, the ember orbit's plane runs almost
 *  through the first screen's camera in the tall frame and the orbit shows
 *  edge on, both its sides on one straight line; turned, it is an open loop
 *  over the limb by the name. A larger turn opens it further but makes the
 *  first flash later. Landscape screens keep the orbits as they are. */
const ORBIT_TURN = -0.238;

/** Where the page opens on its film, the name and the words come in over the
 *  end of that (lib/intro/rise.ts), and the page takes its place under them
 *  once they are at rest. The satellites are the page's own: they come in from
 *  then on, as if this far into the opening, and a little quicker. And the
 *  pointer turns the Earth this soon after, in seconds. */
const REST = { from: 0.3, pace: 1.4 };
const TURNS = 0.3;

/** How many frames the Earth's pace is judged by (see `pace`). */
const PACE = 30;
const middle = (of: number[]) => [...of].sort((a, b) => a - b)[of.length >> 1];

/** One frame's facts about the window and the scroll. */
export type Moment = {
  /** Window width, and its height at its tallest (a phone's toolbars away). */
  W: number;
  H: number;
  y: number;
  max: number;
  /** Scroll progress through the whole page, 0 to 1. */
  p: number;
  /** Seconds since the opening started; 0 while it is held back to load. */
  time: number;
  portrait: boolean;
  /** False when there is no WebGL2 and the finale image stands in for the live Earth. */
  gl: boolean;
  /** Seconds since the opening began. */
  since: number;
  /** False once the Earth has had to be drawn less sharp to keep up. */
  sharp: boolean;
  /** Whether the opening is drawn (first-light.ts): not with reduced motion,
   *  and not without WebGL2. */
  fresh: boolean;
  /** The clock the frame was painted by, ms. */
  now: number;
};

export type Shot = Pose & {
  sun: Vec3;
  /** How far into the last screen's view the page is, 0 to 1. */
  last: number;
  /** How much of the finale image shows over the live Earth, 0 to 1. */
  plate: number;
  /** How far the finale sits below the bottom edge, px (to leave the Contact text some sky). */
  plateShift: number;
  /** How strongly the extra shells show, 0 to 1. */
  shells: number;
  /** The bottom edge of the bar: the ember satellites flash clear of it. */
  top: number;
  /** The view this one is a small turn away from, and its Sun: what the
   *  satellites are timed for, so a turn never changes when one comes up. And
   *  how far to either side the pointer can turn it, in radians. */
  rest?: { C: Vec3; fwd: Vec3; sun: Vec3; most: number };
  /** How much of the Earth shows, 0 to 1, and the opening's dials (renderer.ts). */
  earthIn?: number;
  dawn?: Dawn;
  light?: FirstLight | null;
};

/** An orbit as the stage draws it: its own copy of one, so that its plane can
 *  be turned (ORBIT_TURN). `home` is the orbit as it was given, and `by` how
 *  far round from there the copy stands, in radians. */
type Turned = Ring & { home: Ring; by: number };
const own = (o: Ring): Turned => ({ radius: o.radius, node: o.node, ahead: o.ahead, home: o, by: 0 });

/** Turns an orbit to stand `by` radians east of its home. Says whether that
 *  moved it. */
function turn(o: Turned, by: number) {
  if (o.by === by) return false;
  const c = Math.cos(by);
  const s = Math.sin(by);
  const { node, ahead } = o.home;
  o.node = [node[0] * c - node[1] * s, node[0] * s + node[1] * c, node[2]];
  o.ahead = [ahead[0] * c - ahead[1] * s, ahead[0] * s + ahead[1] * c, ahead[2]];
  o.by = by;
  return true;
}

/** `u0` is where a satellite is on its orbit when the scene starts (for the
 *  ember ones, measured from `lead`). `held` keeps one hidden: see `lead`. */
type Sat = { orbit: Turned; u0: number; hero: boolean; glintAt: number; past: number; held: boolean };

type Stage = {
  /** Ask for a fresh frame after something outside the scroll changed (a re-measure, say). */
  redraw(): void;
  /** Something the opening waits for may have arrived: look again. */
  arrived(): void;
  destroy(): void;
};

export function createStage({
  earth: earthCanvas,
  renderer: earth,
  face: faceCanvas,
  plate,
  contact,
  reduced,
  pose,
  place,
  needPlate,
  shots,
  onLoad,
  holdFor,
  flight,
  rise,
  late,
  onEarth,
  onBegin,
}: {
  /** The WebGL canvas the Earth is drawn on, and what draws it. */
  earth: HTMLCanvasElement;
  renderer: EarthRenderer;
  /** The satellites and their orbit lines, above the page and the Earth. */
  face: HTMLCanvasElement;
  /** The finale image. */
  plate: HTMLElement;
  /** What draws the Contact pass over the finale's view, on a canvas of its
   *  own (contact.ts). */
  contact: ContactPass | null;
  reduced: boolean;
  pose: (m: Moment) => Shot;
  place: (m: Moment) => void;
  /** Called once, as the stage starts, for the page to put the finale image in. */
  needPlate: () => void;
  /** How many of the page's project screenshots have arrived (or been given up on), 0 to 1. */
  shots: () => number;
  /** Called as what the opening needs arrives, with how much of it is here,
   *  0 to 1, and what is still to come, in a few words ("" when nothing is). */
  onLoad: (part: number, what: string) => void;
  /** Asked once everything has loaded: how much longer to hold the opening, ms. */
  holdFor: () => number;
  /** The film that opens the page, for a visit that has one (lib/intro). */
  flight: Flight | null;
  /** The name's way up, for the pose that was asked for last: with the page scrolled so far down, or as it opens. */
  rise: (y?: number) => Rise;
  /** The page is on show already, without the scene. */
  late: boolean;
  /** Called whenever the Earth has all it needs, once the page is open. */
  onEarth: () => void;
  /** Called once, when everything the opening needs has loaded and it starts,
   *  with whether it is drawn (`fresh` in Moment). */
  onBegin: (fresh: boolean) => void;
}): Stage | null {
  const faceContext = faceCanvas.getContext("2d");
  if (!faceContext) return null;
  const face: CanvasRenderingContext2D = faceContext;
  const still = reduced;
  // The scene's clock stays at zero until the opening can play without a
  // hitch: see `begin`.
  let start = 0;
  /** When the film's own name set off, or 0 (REST). */
  let named = 0;
  /** Until when that lay over the page, ms. */
  let coveredTo = 0;
  let began = false;
  let bornAt = 0;
  let fresh = false;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let dirty = true;
  let lastKey = "";
  let raf = 0;
  let dead = false;
  // Behind the film that opens the page nothing is drawn until that has come
  // to rest: the two share one graphics chip.
  let asleep = !!flight?.holds;
  // The finale image's layers, once the page has put them in (needPlate).
  let layers: HTMLImageElement[] = [];
  let plateTransform = "";
  let plateOpacity = "";
  let flashAt: number | null = null; // where on their orbit the ember satellites flash, as the page stands
  let flashKey = "";
  // Where the pass that leads to the flash comes into view, and the view it
  // was worked out for.
  let startAt = 0;
  let startKey = "";
  // On a phone the browser's toolbars come and go and the visible height
  // changes with them. Everything is laid out for the tallest view (toolbars
  // away), so the Earth isn't moved or rebuilt each time they slide.
  const tall = document.createElement("div");
  tall.style.cssText =
    "position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none";
  document.body.appendChild(tall);

  // Satellites live in the world, so they're the same ones wherever the
  // camera is: six on the finale's orbit (one is always crossing), and the
  // finale's background traffic.
  let fleet: Sat[] = [];
  const shells = SHELLS.map(own);
  let track: Turned = shells[0];
  // Where the ember satellite is, on a frame it was drawn: the Contact pass
  // follows it.
  let ember: PassFrame["ember"] = null;
  let pass = contact;
  // Where the leading ember satellite is on the orbit when the scene starts.
  // Set once, when the satellites first show: the page opens on one of them
  // coming into view (up over the limb, or in from the window's edge) on the
  // pass that leads to the flash, not on one already partway across the sky.
  let lead: number | null = null;
  // The scroll position that was timed for, and until when it can be timed
  // again: a page opened on a section jumps there a moment after it starts.
  let openedAt = 0;
  let openUntil = 0;
  let made: ReturnType<typeof finaleFrame> | null = null; // the finale's render they are for
  const build = () => {
    const fr = (made = finaleFrame());
    lead = null; // (they are timed again)
    flashKey = startKey = "";
    track = own(fr.orbit);
    fleet = [];
    for (let i = 0; i < EMBERS; i++) {
      fleet.push({ orbit: track, u0: (i * TURN) / EMBERS, hero: true, glintAt: -99, past: Math.PI, held: false });
    }
    fr.traffic.forEach((o, k) => {
      const orbit = own(o);
      for (let i = 0; i < 4; i++) {
        fleet.push({ orbit, u0: o.start + (i * Math.PI) / 2 + k, hero: false, glintAt: -99, past: Math.PI, held: false });
      }
    });
  };

  // The Earth is drawn at up to two device px per CSS px. If a device can't
  // keep up while it scrolls (see below), it's drawn smaller and scaled up.
  let quality = 1;
  // How long the last PACE frames of either kind took, ms.
  const drawn: number[] = [];
  const idle: number[] = [];
  let lastFrameAt = 0;
  let lastFrameDrew = false;

  function size() {
    const [w, h, d] = [window.innerWidth, Math.max(window.innerHeight, tall.offsetHeight), Math.min(2, window.devicePixelRatio || 1)];
    // Whatever made the window say it has a new size, a phone's toolbars most
    // often, the satellites carry on where they are. They are only set out
    // again for another of the finale's renders.
    if (finaleFrame() !== made) build();
    else if (w === W && h === H && d === dpr) return;
    [W, H, dpr] = [w, h, d];
    for (const c of [earthCanvas, faceCanvas]) {
      c.style.width = W + "px";
      c.style.height = H + "px";
    }
    earth.resize(dpr * quality);
    faceCanvas.width = Math.round(W * dpr);
    faceCanvas.height = Math.round(H * dpr);
    dirty = true;
  }

  // Scrolling, or turning under the pointer, redraws the Earth every frame,
  // which costs a slow graphics chip more than the satellites alone do. Frames
  // are timed both ways; if the ones with the Earth in them run well behind
  // the others, it drops a step in sharpness, once or twice at most, and stays
  // there. Comparing the two keeps a browser that caps everything at 30 frames
  // a second (a phone saving power) from being mistaken for a slow one, and
  // going by the middle one of each kind keeps a hitch or two from it (a
  // recording starting to play, say).
  function pace(now: number, drew: boolean, time: number) {
    const dt = now - lastFrameAt;
    const steady = lastFrameAt > 0 && dt > 4 && dt < 120 && time > 3;
    const kind = !steady || drew !== lastFrameDrew ? null : drew ? drawn : idle;
    kind?.push(dt);
    if (kind && kind.length > PACE) kind.shift();
    lastFrameAt = now;
    lastFrameDrew = drew;
    if (kind !== drawn || dt <= 28 || quality <= 0.6 || drawn.length < PACE || idle.length < PACE) return;
    const took = middle(drawn);
    if (took > 28 && took > middle(idle) * 1.45) {
      quality *= 0.75;
      drawn.length = 0;
      earth.resize(dpr * quality);
      dirty = true;
    }
  }

  function paint(now: number) {
    // How far the page scrolls with a phone's toolbars away, as everything
    // here is laid out: with them there it can go a little further.
    const max = Math.max(1, document.documentElement.scrollHeight - H);
    if (!began && flight?.state === "land") land(now);
    // Behind the last picture of the film the clock waits, or is the one that
    // the name went by.
    if (flight?.covered) {
      named = flight.named;
      start = named || now;
      bornAt = now - (named ? LANDED - TURNS : LEAD_IN) * 1000;
      coveredTo = now;
    }
    const time = !began ? 0 : still ? STILL_TIME : Math.max(0, (now - start) / 1000);
    const y = window.scrollY;
    const m: Moment = { W, H, y, max, p: clamp01(y / max), time, portrait: H > W, gl: earth.ok, since: began ? (now - bornAt) / 1000 : 0, sharp: quality === 1, fresh, now };
    const shot = pose(m);
    let shift = shot.plateShift;
    if (!earth.ok) {
      // Without WebGL the finale image stands in for the live Earth. An image
      // can only sit level, and no higher than the finale has it, so the
      // camera follows the image and the satellites still line up with it.
      const fin = finalePose(W, H);
      const ay = Math.max(fin.apex[1], shot.apex[1]);
      Object.assign(shot, { C: fin.C, fwd: fin.fwd, roll: 0, f: fin.f, apex: [fin.apex[0], ay], sun: SUN, shells: 0, plate: 1, rest: undefined });
      shift = ay - fin.apex[1];
    }
    const restSun = shot.rest?.sun ?? shot.sun;
    ember = null;

    // The orbits' planes, turned for where the page is (ORBIT_TURN): in the
    // tall frame only. Where the ember orbit flashes is worked out again
    // whenever its turn changes.
    const by =
      made === EARTH_MOBILE
        ? ORBIT_TURN * (Math.atan2(restSun[1], restSun[0]) - Math.atan2(SUN[1], SUN[0]))
        : 0;
    if (turn(track, by)) {
      flashKey = "";
      startKey = "";
    }
    for (const sat of fleet) turn(sat.orbit, by);
    for (const o of shells) turn(o, by);

    const transform = shift ? `translate3d(0, ${shift.toFixed(1)}px, 0)` : "";
    if (transform !== plateTransform) plate.style.transform = plateTransform = transform;
    // The finale image shows only once every layer of it has arrived, never
    // half-loaded, nor without one that failed. Until then the live Earth's
    // own last frame is what shows. (Where there is none, whatever has come.)
    const whole = layers.length > 0 && layers.every((img) => img.complete && (img.naturalWidth > 0 || !earth.ok));
    const opacity = (whole ? shot.plate : 0).toFixed(3);
    if (opacity !== plateOpacity) plate.style.opacity = plateOpacity = opacity;

    const [cx, cy] = centreFor(shot.C, shot.fwd, shot.roll, shot.f, shot.apex[0], shot.apex[1]);
    const cam = camera(shot.C, shot.fwd, shot.roll, shot.f, cx, cy);
    const shown = shot.earthIn ?? 1;
    const key = [shot.C, shot.fwd, shot.roll, shot.f, cx, cy, shot.sun, shown, shot.dawn ? Object.values(shot.dawn) : 0].flat().map((v) => v.toFixed(4)).join();
    const drew = earth.ok && (dirty || key !== lastKey);
    const calm = shot.rest ? camera(shot.rest.C, shot.rest.fwd, shot.roll, shot.f, cx, cy) : cam;
    const calmKey = shot.rest
      ? [calm.C, calm.fwd, shot.roll, shot.f, cx, cy, restSun, 1].flat().map((v) => v.toFixed(4)).join()
      : key;
    // (Before it is drawn: a step down in sharpness clears what is there.)
    if (!still) pace(now, drew, time);
    if (drew) {
      earth.render(cam, shot.sun, shown, shot.dawn);
      lastKey = key;
      dirty = false;
    }
    place(m);

    // Where the ember satellites flash depends on the camera and the Sun, so
    // it is worked out again only when one of those has changed. A phone's toolbars cover the bottom of the
    // canvas while they show, so the window ends where they begin.
    const sight = { W, H: zoomed() ? H : Math.min(H, window.innerHeight), top: shot.top };
    const sightKey = `${calmKey}|${y}|${W}|${sight.H}`;
    if (!still && sightKey !== flashKey) {
      flashKey = sightKey;
      flashAt = flashPoint(calm, track, restSun, sight);
    }

    // Satellites.
    face.setTransform(dpr, 0, 0, dpr, 0, 0);
    face.clearRect(0, 0, W, H);
    const a = smoothstep(0.3, 1.6, named ? REST.from + (REST.pace * (now - coveredTo)) / 1000 : time);
    if (a > 0.01) {
      // The ember orbit: as clear over the Earth as over the sky, and a little
      // heavier on a phone, where a hairline all but disappears.
      drawTrack(face, cam, track, a, 240, m, { width: W < 768 ? 1.5 : 1.1, onEarth: 0.4 });
      if (lead !== null && Math.abs(y - openedAt) > 4) {
        // The page has moved since the opening was timed. Before the leading
        // satellite has come up, time it again for where the page is now;
        // after that, just stop holding the others back, or a new view could
        // sit empty until they come round.
        if (time < openUntil) lead = null;
        else if (Math.abs(y - openedAt) > H / 3) for (const sat of fleet) sat.held = false;
      }
      let first = lead;
      if (first === null) {
        openedAt = y;
        openUntil = time + RISE_AFTER;
        const speed = angularSpeed(track) * TIME_SCALE * EMBER_PACE;
        // Held still (reduced motion), or with nowhere to flash, the
        // satellites stand where the finale's render has them.
        first = finaleFrame().orbit.start;
        if (!still && flashAt !== null) {
          first = passStart(calm, track, flashAt, sight) - speed * (time + RISE_AFTER);
          // Any other that would start out in view waits until it has left
          // it, so none of them just appears in the middle of the sky.
          for (const sat of fleet) sat.held = sat.hero && inView(calm, track, first + sat.u0 + speed * time, sight);
        }
        lead = first;
      }
      const edge = still ? null : shadowExit(track, restSun);
      // On screen, in the view they are timed for or in the turned one that is
      // drawn: a satellite is moved on or let in only when it is in neither.
      const showing = (o: Ring, u: number) => inView(calm, o, u, sight) || (cam !== calm && inView(cam, o, u, sight));
      for (const sat of fleet) {
        const pace = angularSpeed(sat.orbit) * TIME_SCALE * time;
        let u = sat.hero ? first + sat.u0 + pace * EMBER_PACE : sat.u0 + pace;
        if (sat.hero && !still && flashAt !== null && !showing(sat.orbit, u)) {
          if (startKey !== flashKey) {
            startKey = flashKey;
            startAt = passStart(calm, track, flashAt, sight);
          }
          const ahead = (((startAt - u) % TURN) + TURN) % TURN;
          const most = angularSpeed(track) * TIME_SCALE * EMBER_PACE * NEXT_AFTER;
          if (ahead > most) {
            sat.u0 += ahead - most;
            u += ahead - most;
          }
        }
        const at = orbitPoint(sat.orbit, u);
        if (!sat.hero) {
          drawDot(face, cam, at, restSun, a, 0.9);
          continue;
        }
        if (sat.held) {
          if (showing(sat.orbit, u)) continue;
          sat.held = false;
        }
        // A glint as it passes the flash point: a frame ago it was just short
        // of the point and now it is just past it. Either may have moved (the
        // point drifts as the page scrolls), but only by a little: the point
        // jumping across a satellite doesn't set one off, and nor does the
        // clock skipping ahead after the tab was in the background, so a
        // flash is always at the point.
        const past = flashAt === null ? Math.PI : (((u - flashAt) % TURN) + TURN) % TURN;
        if (sat.past > TURN - GLINT_NEAR && past < GLINT_NEAR && time - sat.glintAt > GLINT_REST) sat.glintAt = time;
        sat.past = past;
        const g = time - sat.glintAt;
        const glint = still || g < 0 ? 0 : g < 0.12 ? g / 0.12 : Math.exp(-(g - 0.12) / 0.6);
        // The flash stands for coming out of the shadow. Where it has been
        // moved off the shadow's real edge, the satellite stays dim up to the
        // flash and bright after it, so it doesn't brighten a second time.
        let lit: number | undefined;
        if (flashAt !== null && edge !== null) {
          const gap = wrap(edge - flashAt);
          const here = wrap(u - flashAt);
          // (0.05 past the edge either way, to clear its soft half-light.)
          if (gap > 0 && here >= 0 && here <= gap + 0.05) lit = 1;
          else if (gap < 0 && here < 0 && here >= gap - 0.05) lit = 0;
        }
        drawHero(face, cam, sat.orbit, u, restSun, { alpha: a, glint, lit });
        ember = { orbit: sat.orbit, u };
      }
    }
    const sh = shot.shells * a;
    if (sh > 0.01) {
      shells.forEach((o, k) => {
        drawTrack(face, cam, o, sh * 0.62, 200, m);
        for (let i = 0; i < 5; i++) {
          const u = k * 1.7 + (i * Math.PI * 2) / 5 + angularSpeed(o) * TIME_SCALE * time;
          drawDot(face, cam, orbitPoint(o, u), restSun, sh, 1.05);
        }
      });
    }

    if (shot.light) drawFirstLight(face, shot.light);

    // The Contact pass, over all of it. Should it ever fail it is left out
    // from then on, and the Earth carries on without it.
    if (pass) {
      try {
        pass.draw({ W, H, top: shot.top, show: shot.last, dawn: shot.dawn, cam, rest: calm, most: shot.rest?.most ?? 0, ember, alpha: a });
      } catch (err) {
        console.error("The Contact pass failed to draw; carrying on without it.", err);
        pass = null;
      }
    }
  }

  // One frame. Whatever goes wrong while painting it, the next one is still
  // booked: a single bad frame must never freeze the Earth for good.
  let warned = false;
  function frame(now: number) {
    raf = 0;
    if (dead || asleep) return;
    try {
      paint(now);
    } catch (err) {
      if (!warned) {
        warned = true;
        console.error("A frame of the Earth failed to paint; carrying on.", err);
      }
    }
    if (!still && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const kick = () => {
    if (!raf && !dead && !asleep) raf = requestAnimationFrame(frame);
  };
  // With reduced motion a frame is painted only when something changes;
  // otherwise the running loop picks changes up.
  const refresh = () => (still ? frame(performance.now()) : kick());

  const onResize = () => {
    if (zoomed()) return;
    size();
    refresh();
  };
  const onVisible = () => {
    if (!document.hidden) {
      lastFrameAt = 0;
      if (waiting) begin();
      refresh();
    }
  };

  // --- Starting -------------------------------------------------------------------------
  // The opening is held back, with only the loading line showing, until what
  // the page shows is here: the Earth's maps (each one stalls a frame as it goes
  // up to the graphics chip), the typeface the name is set in, a couple of
  // frames drawn with them, and the page's pictures (the project screenshots
  // and the finale image), so that nothing is fetched once the page has
  // opened. Played while the maps were still arriving, the name's rise
  // stuttered and the Earth changed under it; and a picture fetched as it
  // was scrolled to could be on screen half-loaded. A slow connection is
  // waited for, with the loading line to show for it, up to HOLD_MOST. A
  // load that has stopped (a map that failed, a dropped connection) isn't:
  // once nothing new has arrived for HOLD_STUCK it starts with what it has.
  // In a background tab it waits to be looked at.
  let fontsIn = !document.fonts;
  let warming = false;
  let waiting = false;
  const plateIn = () => {
    layers = [...plate.querySelectorAll("img")];
    return layers.length ? layers.filter((img) => img.complete).length / layers.length : 0;
  };
  // Chrome puts a program together for each kind of drawing the first time one
  // comes up, and the whole page stands still while it does. On a first visit
  // that was a tenth to a quarter of a second, four times over, in the middle
  // of the opening. So every kind the opening draws is drawn once while the
  // loading line is up: these on a canvas of their own that is never shown,
  // and the first screen's words and name too faint to see (styles).
  let rehearsed = true;
  function rehearse() {
    if (still || !earth.ok) return;
    const c = document.createElement("canvas");
    c.width = faceCanvas.width;
    c.height = faceCanvas.height;
    const g = c.getContext("2d");
    if (!g || !window.createImageBitmap) return;
    rehearsed = false;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const m: Moment = { W, H, y: 0, max: 1, p: 0, time: 0, portrait: H > W, gl: true, since: 0, sharp: true, fresh: false, now: performance.now() };
    const shot = pose(m);
    const [cx, cy] = centreFor(shot.C, shot.fwd, shot.roll, shot.f, shot.apex[0], shot.apex[1]);
    const cam = camera(shot.C, shot.fwd, shot.roll, shot.f, cx, cy);
    const u = flashPoint(cam, track, shot.sun, { W, H, top: shot.top }) ?? 0;
    drawTrack(g, cam, track, 1, 240, m, { width: W < 768 ? 1.5 : 1.1, onEarth: 0.4 });
    for (const glint of [0, 0.6]) drawHero(g, cam, track, u, shot.sun, { glint, lit: 0.5 });
    drawDot(g, cam, orbitPoint(track, u), shot.sun, 1, 0.9);
    // (After the film the Earth's edge doesn't light up: it is there.)
    for (const since of flight?.holds ? [] : [0.02, 0.25, 0.6, 0.95]) {
      drawFirstLight(g, { W, since, from: { y: H / 2, left: -130, right: 130 }, apexY: shot.apex[1], drop: (dx) => (dx * dx) / (3 * W) });
    }
    // Asking for one pixel of it has it all drawn, without holding the page up.
    createImageBitmap(c, 0, 0, 1, 1)
      .then((b) => b.close(), () => {})
      .then(() => {
        rehearsed = true;
        check();
      });
  }
  /** The first screen's camera, whatever the page is doing: where the film ends. Or the one with the page scrolled so far down. */
  const view = (y = 0) => {
    const max = y ? Math.max(1, document.documentElement.scrollHeight - H) : 1;
    const shot = pose({ W, H, y, max, p: clamp01(y / max), time: 0, portrait: H > W, gl: earth.ok, since: 0, sharp: true, fresh: false, now: performance.now() });
    const [cx, cy] = centreFor(shot.C, shot.fwd, shot.roll, shot.f, shot.apex[0], shot.apex[1]);
    return { C: shot.C, fwd: shot.fwd, f: shot.f, cx, cy };
  };
  /** The film has come in to the first screen. */
  function land(now: number) {
    began = true;
    start = bornAt = now;
    onBegin(false);
  }
  function begin() {
    if (began || dead) return;
    if (flight?.holds) {
      flight.pageReady();
      return;
    }
    if (document.hidden) {
      waiting = true;
      return;
    }
    waiting = false;
    began = true;
    fresh = !still && earth.ok;
    // The Earth fades in first (styles), then the clock starts.
    bornAt = performance.now();
    start = bornAt + (still ? 0 : fresh ? LEAD_IN * 1000 : EARTH_IN);
    onBegin(fresh);
    // Its first moment is drawn at once. What was drawn while it waited is the
    // Earth with all its lights on, and that would show for a picture.
    cancelAnimationFrame(raf);
    frame(bornAt);
  }
  function check() {
    const maps = earth.ok ? earth.loaded() : 1; // (nobody waits for the maps of an Earth that can't be drawn)
    if (began && maps >= 1) onEarth();
    if (began || warming || dead || asleep) return;
    const finale = plateIn();
    const pics = shots();
    const all = maps >= 1 && finale >= 1 && pics >= 1 && fontsIn;
    const part = all
      ? 1
      : (earth.ok ? SHARE.maps * maps + SHARE.finale * finale : (SHARE.maps + SHARE.finale) * finale) +
        SHARE.shots * pics +
        (fontsIn ? SHARE.lettering : 0);
    if (part > lastPart) {
      lastPart = part;
      hurry();
    }
    // What is still to come, in the order it is wanted: the Earth, then the
    // rest of the page.
    const what =
      (earth.ok ? earth.waitingFor() : null) ??
      (!earth.ok && finale < 1
        ? "the Earth"
        : pics < 1
          ? "the projects"
          : finale < 1
            ? "the last view"
            : fontsIn
              ? ""
              : "the lettering");
    onLoad(part, what);
    if (!all || !rehearsed) return;
    warming = true;
    refresh();
    requestAnimationFrame(() =>
      requestAnimationFrame((then) => {
        if (flight?.holds) return begin();
        const hold = holdFor();
        let was = then;
        let inTime = 0;
        const look = (now: number) => {
          inTime = now - was < STEADY.each ? inTime + 1 : 0;
          was = now;
          if ((now - then >= hold && inTime >= STEADY.frames) || now - then > hold + STEADY.most) begin();
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
    );
  }
  let holdTimer = 0;
  let stuckTimer = 0;
  let lastPart = 0;
  const hurry = () => {
    window.clearTimeout(stuckTimer);
    stuckTimer = window.setTimeout(begin, HOLD_STUCK);
  };
  // A layer of the finale image has arrived, or failed. If the opening has
  // already started without it, a fresh frame lets it show.
  const onPlate = () => {
    plateIn();
    check();
    if (!dead) refresh();
  };
  plate.addEventListener("load", onPlate, true);
  plate.addEventListener("error", onPlate, true);
  // A move to a screen with another pixel density needs sharper (or lighter)
  // canvases even though the window is the same size.
  let density: MediaQueryList | null = null;
  const onDensity = () => {
    watchDensity();
    onResize();
  };
  const watchDensity = () => {
    density?.removeEventListener("change", onDensity);
    density = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    density.addEventListener("change", onDensity);
  };

  size();
  earth.onchange = () => {
    dirty = true;
    refresh();
    check();
  };
  window.addEventListener("resize", onResize);
  window.visualViewport?.addEventListener("resize", onResize); // (zoomed back out, that alone may say so)
  window.addEventListener("scroll", refresh, { passive: true });
  document.addEventListener("visibilitychange", onVisible);
  watchDensity();
  document.fonts?.ready.then(() => {
    fontsIn = true;
    if (!dead) refresh();
    check();
  });
  const wake = () => {
    if (dead) return;
    asleep = false;
    if (late) {
      began = true;
      start = bornAt = performance.now() - LONG_OPEN * 1000;
      onBegin(false);
      frame(performance.now());
      return check();
    }
    holdTimer = window.setTimeout(begin, HOLD_MOST);
    hurry();
    frame(performance.now());
    rehearse();
    check();
  };
  if (still || !earth.ok) flight?.giveUp();
  const name = (y?: number) => {
    view(y);
    return rise(y);
  };
  const fetched = earth.fetched();
  let mapsIn = false;
  fetched.then(() => (mapsIn = true));
  const whole = () => mapsIn && fontsIn && plateIn() >= 1 && shots() >= 1;
  flight?.join({ end: () => view(), name, open: begin, fetched, whole });
  // The finale image is fetched now, with the rest, and after the maps have
  // been asked for: they are what the first screen needs.
  if (!asleep) {
    needPlate();
    wake();
  } else {
    flight!.lead().then(() => dead || needPlate());
    flight!.whenAtRest().then(wake);
  }

  return {
    redraw() {
      dirty = true;
      refresh();
    },
    arrived: check,
    destroy() {
      dead = true;
      flight?.join(null);
      cancelAnimationFrame(raf);
      window.clearTimeout(holdTimer);
      window.clearTimeout(stuckTimer);
      plate.removeEventListener("load", onPlate, true);
      plate.removeEventListener("error", onPlate, true);
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", refresh);
      document.removeEventListener("visibilitychange", onVisible);
      density?.removeEventListener("change", onDensity);
      earth.onchange = null;
      tall.remove();
      face.setTransform(1, 0, 0, 1, 0, 0);
      face.clearRect(0, 0, faceCanvas.width, faceCanvas.height);
    },
  };
}

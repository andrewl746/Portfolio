// Where the film that opens the page and the page itself meet. The film
// (reel.ts) is a flight from a desk in Toronto up to the first screen's own
// view of the Earth. The page gets ready behind it, and where it would start
// it says so instead. The name and the words come in over the end of the film,
// and once they are at rest the page takes its place behind the last picture.
// Then that goes, and what is over it with it.
//
// The page can always go on without it. If the film is skipped, or can't be
// shown as it should be, the page starts the way it does for a visitor who
// never had one.

import type { Vec3 } from "../earth/math";
import { aim, centreFor } from "../earth/view";

type State =
  /** It is up: it is playing, or it or the page is still loading. */
  | "wait"
  /** It has come down where the first screen begins. */
  | "land"
  /** There is none, or no longer. */
  | "off";

/** The first screen's camera: where the flight ends. */
export type End = { C: Vec3; fwd: Vec3; f: number; cx: number; cy: number };

/** How the name comes up from behind the Earth, and the words with it, as the page has it (lib/earth/coast.ts): px of the window, and seconds of the opening. */
export type Rise = {
  /** How large its letters are. */
  size: number;
  /** At a moment: where the top of its box is, how much of its feet is in front of the Earth, and how strongly the words show. */
  top: (time: number) => number;
  near: (time: number) => number;
  words: (time: number) => number;
  /** When to the eye it stands on the Earth's edge, when it is at the top of its move, and when all of it is at rest. */
  stands: number;
  peak: number;
  rests: number;
  /** What of it is lower than this can be in front of the Earth. */
  line: number;
  /** The highest point of the Earth's edge, and how much lower that is so far out to either side. */
  edge: [number, number];
  drop: (out: number) => number;
  /** How many km of air there are to a px, right over the edge. */
  km: number;
};

/** What the page lends the film (lib/earth/stage.ts). */
export type Page = {
  /** The first screen's camera for the window as it is. */
  end: () => End;
  /** And the name's way up in it. Or, once that has begun, where the name and the words are with the page scrolled so far down, px. */
  name: (y?: number) => Rise;
  /** Starts the page without a film. */
  open: () => void;
  /** All the maps its Earth needs have been fetched. */
  fetched: Promise<void>;
  /** And so has everything else that it shows. */
  whole: () => boolean;
};

/** What the first lines of the page set out before anything else ran (early.ts). */
export type Early = {
  /** Where the film is. */
  film: string;
  /** When it was asked for, ms, or since when it has been waited for in earnest; 0 before that, and where it was told to play at once. */
  asked: number;
  /** The rest of the code has taken over. */
  up: boolean;
  /** Lets go of what is still on its way. */
  drop: () => void;
  /** Calls it off. */
  fail: () => void;
};
declare global {
  interface Window {
    intro?: Early;
  }
}

/** The longest anyone is kept waiting for the film to start, ms of looking at its first picture. And at one it stands still on later, its last one most of all: the page has taken its place long before that, unless something has gone wrong (HOLD_MOST, lib/earth/stage.ts). */
const MOST = 5000;
const LATE = 12000;
/** Once it has come in this far ahead of what is showing there is room on the line for other files, s, but not in its first moments, s. */
const AHEAD = 3;
const ALONE = 1.2;

/** One film is for windows taller than they are wide, one for wide ones, and one for those in between. Each was made in a window this large, px, at so many pixels to each of those, and `end` is where it had the first screen's camera. `tag` is what its files' names end in. (globals.css has their shapes too.) */
export const FILMS = {
  tall: { tag: "", W: 432, H: 960, dense: 2, codec: "avc1.64002a", rate: 4e6, end: { f: 389.67264, cx: 216, cy: 322.556336 } },
  square: { tag: "-square", W: 1456, H: 1440, dense: 1, codec: "avc1.64002a", rate: 6e6, end: { f: 1135.921332, cx: 728, cy: 738.002207 } },
  wide: { tag: "-wide", W: 1920, H: 1376, dense: 1, codec: "avc1.640033", rate: 8e6, end: { f: 1536.3264, cx: 960, cy: 679.707871 } },
};
export type Film = (typeof FILMS)[keyof typeof FILMS];
const is = (what: string) => window.matchMedia(what).matches;
/** The one a window has. The wide one can't cover less than that at the end. (globals.css, early.ts and Intro.tsx ask in the same way. So it only has to go when the styles give it another shape, and not when a phone's bars slide away as the page is scrolled: the window is higher then, but not to them.) */
export const filmFor = (): Film => (is("(orientation: portrait)") ? FILMS.tall : is("(min-aspect-ratio: 7/5)") ? FILMS.wide : FILMS.square);
/** They start a little before the flight does: this moment of it, s. */
export const FROM = -0.5;

/** The first screen's camera, near enough, until the page has worked it out from its own lettering. */
function guess(W: number, H: number): End {
  const tall = H > W;
  const pose = { ...aim(50, -52, 2700, 232, 42), f: (tall ? 0.90202 : 0.80017) * W };
  const [cx, cy] = centreFor(pose.C, pose.fwd, 0, pose.f, W / 2, H * (tall ? 0.36 : 0.56));
  return { C: pose.C, fwd: pose.fwd, f: pose.f, cx, cy };
}

/** Where the film lies over a window: how many times as large as it was made, and its top left corner, px. Here it fills the window from the start (globals.css has it so); there, its Earth lies on the page's own at the end. On all but the shortest phones the two are the same. */
export function laid(film: Film, W: number, H: number, end: End = guess(W, H)) {
  const over = ({ f, cx, cy }: End) => ({ k: f / film.end.f, x: cx - (f / film.end.f) * film.end.cx, y: cy - (f / film.end.f) * film.end.cy });
  const there = over(end);
  const fill = Math.max(W / film.W, H / film.H);
  const spare = H - fill * film.H;
  const here = { k: fill, x: (W - fill * film.W) / 2, y: film === FILMS.tall ? Math.min(0, Math.max(spare, over(guess(W, H)).y)) : spare / 2 };
  return { here, there };
}

export class Flight {
  state: State = "off";
  /** The film it is. */
  film: Film = FILMS.tall;
  /** The film stands still over the page, which has landed under it. The page's clock waits for that to go. */
  covered = false;
  /** When the name set off over the end of the film, ms (rise.ts). The page's own takes over from it. 0 where the page brings it up itself. */
  named = 0;
  /** Somebody is on their way down the page already. */
  hurried = false;
  private page: Page | null = null;
  /** The page has got itself ready to be let go of, and has been. */
  private nigh = false;
  freed = false;
  private ready = false;
  private rested = false;
  /** One that was called off has faded away. */
  private faded = Promise.resolve();
  private told: (() => void)[] = [];

  constructor() {
    if (typeof document === "undefined" || !window.intro || !document.documentElement.classList.contains("m-flight")) return;
    window.intro.up = true;
    for (const film of [FILMS.square, FILMS.wide]) if (window.intro.film.includes(film.tag)) this.film = film;
    window.intro.fail = () => this.giveUp();
    this.state = "wait";
    this.patience();
  }

  /** Whether the page's opening is still the film's to give. */
  get holds() {
    return this.state === "wait";
  }

  // --- the page's side ---------------------------------------------------------------
  /** The page is there (or, with null, has gone again). */
  join(page: Page | null) {
    this.page = page;
    this.ready = false;
    this.tell();
  }

  /** The page has all it needs. It starts when the film lands, or when `open` is called. */
  pageReady() {
    if (this.ready) return;
    this.ready = true;
    this.tell();
  }

  /** The film has the line to itself until all of it is in, or enough: this resolves then, for whatever large the page still has to fetch. At once where there is none. With `all` enough won't do. */
  async lead(all = false) {
    const video = this.holds ? document.querySelector<HTMLVideoElement>(".intro video") : null;
    const wait = () => {
      if (!video || !this.holds) return false;
      const { buffered, currentTime, duration, ended } = video;
      const got = buffered.length ? buffered.end(buffered.length - 1) : 0;
      return !ended && (currentTime < ALONE || ((all || got - currentTime < AHEAD) && !(got > duration - 0.2)));
    };
    while (wait()) await new Promise<void>((done) => (this.told.push(done), window.setTimeout(done, 100)));
  }

  /** Resolves when the page is about to be let go of (true), or when that is no longer the film's to do (false). */
  async whenNear() {
    while (this.holds && !this.nigh) await new Promise<void>((done) => this.told.push(done));
    return this.nigh;
  }

  /** It has come down, or is called off: the page has the line to itself. At once where there is none. */
  async whenOver() {
    while (this.holds) await new Promise<void>((done) => this.told.push(done));
  }

  /** And it has the graphics chip to itself for as long as anything moves: this resolves once all is at rest, or it is called off, for whatever has to go up there. At once where there is none. (With somebody on their way already, the page they are on goes first.) */
  async whenStill() {
    while (this.holds && !this.rested) await new Promise<void>((done) => this.told.push(done));
    for (let i = 0; this.hurried && i < 3; i++) await new Promise((done) => requestAnimationFrame(done));
  }

  /** The same, and called off it has until it has faded, for all that would have made it stumble. */
  async whenAtRest() {
    await this.whenStill();
    if (!this.rested) await this.faded;
  }

  // --- the film's side -----------------------------------------------------------------
  /** Resolves when the page is ready (true), or when there is no longer a film to wait for (false). */
  async whenReady() {
    while (this.holds && !(this.page && this.ready)) await new Promise<void>((done) => this.told.push(done));
    return this.holds;
  }

  /** The page, once it is there; or null when there is no longer a film. */
  async whenPage() {
    while (this.holds && !this.page) await new Promise<void>((done) => this.told.push(done));
    return this.holds ? this.page : null;
  }

  /** The first screen's camera, as the page has it by now. */
  end() {
    return this.page?.end();
  }

  /** The page will be let go of in a moment. What has the browser go over all of it for that, a quarter of a second's work on a slow phone, it does now: all in it can be used again (lib/earth/coast.ts), and it is one that scrolls (globals.css). The film still lies over it, and the lock is on (lib/loading-lock.ts). */
  near() {
    if (!this.holds || this.nigh) return;
    this.nigh = true;
    document.documentElement.classList.add("m-near");
    this.tell();
  }

  /** The name stands on the edge of the Earth, so whoever wants to go on can: the page scrolls from now on, though it is still asleep (globals.css, lib/loading-lock.ts). */
  free() {
    if (!this.holds) return;
    this.near();
    this.freed = true;
    document.documentElement.classList.add("m-free");
    this.tell();
  }

  /** And somebody does. They get the page at once, all but its Earth: the film has that until it is ready too (rise.ts). What the page would only try out for later waits until they pause (stage.ts). */
  hurry() {
    if (this.hurried || !this.freed || this.state === "off") return;
    this.hurried = true;
    document.documentElement.classList.add("m-hurry");
    this.rest();
  }

  /** All has come to rest over the Earth, the name that came up there too. The page may be drawn from now on, behind that (globals.css). */
  rest() {
    if (this.rested || !this.holds) return;
    this.rested = true;
    document.documentElement.classList.add("m-rest");
    this.tell();
  }

  /** The film is at its last picture and the page is ready: it starts behind that, and its clock with it once the film goes. */
  land() {
    if (!this.holds) return;
    this.covered = true;
    this.state = "land";
    this.tell();
  }

  /** No film, or no more of it: the page starts as soon as it can. */
  giveUp() {
    if (!this.holds) return;
    this.state = "off";
    this.named = 0;
    window.intro?.drop(); // what is still on its way would hold the page up
    this.tell();
    this.clear(true);
    if (this.ready) this.page?.open();
  }

  /** Takes the film off the screen, at once or in a moment. */
  clear(slowly: boolean) {
    const h = document.documentElement.classList;
    const all = ["m-flight", "m-rolling", "m-near", "m-free", "m-rest", "m-hurry", "m-flight-out"];
    if (!slowly) return h.remove(...all);
    h.remove("m-near", "m-free", "m-hurry");
    h.add("m-flight-out");
    this.faded = new Promise((done) =>
      window.setTimeout(() => {
        h.remove(...all);
        done();
      }, 330),
    );
  }

  private tell() {
    this.told.splice(0).forEach((done) => done());
  }

  /** Nobody is kept waiting for long. Only time spent looking at it counts, and none of it while the film is running, or once they are on their way. (No look takes longer than a quarter of a second: a page that was asleep had nobody before it.) */
  private patience() {
    const video = document.querySelector<HTMLVideoElement>(".intro video");
    const runs = () => document.documentElement.classList.contains("m-rolling");
    let was = performance.now();
    let hidden = document.hidden;
    let at = video?.currentTime ?? 0;
    let [first, later] = [hidden || runs() ? 0 : was, 0];
    const look = () => {
      if (!this.holds) return;
      const now = performance.now();
      const t = video?.currentTime ?? 0;
      const seen = hidden || document.hidden ? 0 : Math.min(now - was, 250);
      if (!runs()) first += seen;
      else later = t === at ? later + seen : 0;
      [was, hidden, at] = [now, document.hidden, t];
      if (first > MOST || (later > LATE && !this.hurried)) return this.giveUp();
      window.setTimeout(look, 200);
    };
    window.setTimeout(look, 200);
  }
}

export const theFlight = new Flight();

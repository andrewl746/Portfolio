// While the first screen loads, the page is held still: the styles stop it
// scrolling and hide the bar (globals.css), and the scene makes it inert
// (lib/earth/coast.ts). This is the rest of that promise: nothing done while
// it loads may count afterwards, so the page always opens on its first
// screen (or on the section its address names). Three ways it still could:
//
// - The browser puts a reloaded page back where it had been scrolled to. So
//   it is told not to, and the page is put at the top while it waits and
//   again as the lock lifts. A link to a section (#projects) is a request to
//   open there, and still does. So is a return with the back button, or to a
//   page the browser had let go of: that opens where it was left (introPlace,
//   lib/intro/early.ts). Once the page is free the browser keeps the place by
//   itself again, so Back after a jump goes to where the visitor jumped from.
// - A flick on a trackpad goes on sending wheel events for a second or so.
//   One begun under the lock would scroll the page as the lock lifted, so
//   its run is swallowed until it pauses. Somebody who is still scrolling by
//   hand is another matter: the page goes with them a moment after it opens.
// - A scroll key held down under the lock goes on repeating. Its repeats are
//   swallowed for that same moment, or until the key is let go.
//
// A finger put down under the lock can't scroll by itself, as what it may do
// is settled when it lands. One that is still pulling that moment after the
// page is free takes it along from here, and lets it run on as it goes.
//
// The listeners are taken off once the page is free, since a wheel listener
// that can cancel slows scrolling down.

const SCROLL_KEYS = new Set([" ", "PageDown", "PageUp", "End", "Home", "ArrowDown", "ArrowUp"]);
/** Without a wheel event for this long, a flick's run has ended, ms. */
const RUN_GAP = 180;
/** How long after the lock lifts a flick begun under it can still be swallowed, ms. */
const SETTLE = 2500;
/** And somebody who just goes on scrolling, ms: time to see that the page has opened. */
const GRACE = 250;
/** A flick left to itself slows to about two thirds in this long, ms. */
const STRETCH = 150;
/** Slower than this its whole pixels are too few to tell that by, px a ms. */
const SLOW = 0.25;
/** A finger's speed is that of about its last so many ms. What it lets go of slows to a third in this long, ms, and stops below so many px a ms. */
const COAST = { last: 40, slows: 400, stops: 0.03 };

/** A run of wheel events: when each was made, ms, and how far the run had gone by then, px. */
type Run = { t: number; far: number }[];

/** Whether a run is being kept up by hand, one swipe after another or a wheel that is still being turned. A flick that coasts only ever slows down, once it is over its first stretch. This goes by the events' own times, as a page that was busy gets them late and several in one. */
function keptUp(run: Run) {
  // Three stretches back from the last event, each from one event to another.
  const marks = run.slice(-1);
  for (let i = run.length - 2; i >= 0 && marks.length < 4; i--) {
    if (marks[marks.length - 1].t - run[i].t >= STRETCH) marks.push(run[i]);
  }
  if (marks.length < 4) return false;
  const speed = (i: number) => (marks[i].far - marks[i + 1].far) / (marks[i].t - marks[i + 1].t);
  // (against the faster of the two before: events that were held up on their way leave a gap, and then come in a rush)
  return speed(0) >= SLOW && speed(0) >= 0.9 * Math.max(speed(1), speed(2));
}

declare global {
  interface Window {
    /** How far down the page a visitor who comes back to it was, px (lib/intro/early.ts). */
    introPlace?: number;
  }
}

/** Watches the scene's root (.coast) and guards the page while it says "wait", or the film that opens it is still there and hasn't let go of it (m-free, lib/intro/gate.ts). */
export function startLoadingLock(coast: HTMLElement): () => void {
  const html = document.documentElement;
  const locked = () => !html.classList.contains("m-free") && (coast.dataset.scene === "wait" || html.classList.contains("m-flight"));
  const section = () => {
    try {
      return location.hash.length > 1
        ? document.getElementById(decodeURIComponent(location.hash.slice(1)))
        : null;
    } catch {
      return null;
    }
  };
  // The first screen, or the section the address names, or where it was left.
  const toTop = () => {
    const el = section();
    if (window.introPlace !== undefined) window.scrollTo({ top: window.introPlace, left: 0, behavior: "instant" });
    else if (el) el.scrollIntoView({ behavior: "instant", block: "start" });
    else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  };

  // "locked" while loading, "settle" just after, then "free".
  let phase: "locked" | "settle" | "free" = "free";
  let lifted = 0;
  // The wheel run that was begun under the lock and is still going, when the
  // page last heard of it, and how often it has looked since and heard nothing.
  let run: Run = [];
  let heard = 0;
  let quiet = 0;
  // Scroll keys pressed under the lock and not yet let go.
  const held = new Set<string>();
  const opts = { capture: true, passive: false } as const;
  let timer = 0;
  // A finger that was put down under the lock: where it is, px, since when, ms,
  // how fast it pulls, px a ms, and how far down it has taken the page, px.
  let finger: { id: number; y: number; t: number; v: number; at: number | null } | null = null;
  let coasting = 0;

  const onWheel = (e: WheelEvent) => {
    const now = performance.now();
    const last = run[run.length - 1];
    // (a pause by both clocks: what was made while the page was busy comes as one event, late)
    if (last && e.timeStamp - last.t >= RUN_GAP && now - heard >= RUN_GAP) run = [];
    if (phase === "locked" || run.length || e.timeStamp < lifted) {
      run.push({ t: e.timeStamp, far: (run.length ? last.far : 0) + Math.abs(e.deltaY) });
      heard = now;
      quiet = 0;
      if (phase === "locked" || (now < lifted + SETTLE && !(now >= lifted + GRACE && keptUp(run)))) {
        e.preventDefault();
        return;
      }
      run = [];
    }
    release();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!SCROLL_KEYS.has(e.key)) return;
    // The space bar presses the film's button, as it does any other.
    if (e.target instanceof HTMLButtonElement) return;
    if (phase === "locked") {
      held.add(e.key);
      e.preventDefault();
    } else if (e.repeat && held.has(e.key) && performance.now() < lifted + GRACE) e.preventDefault();
    else {
      held.delete(e.key);
      release();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    held.delete(e.key);
    release();
  };
  const unlisten = () => {
    window.removeEventListener("wheel", onWheel, opts);
    window.removeEventListener("keydown", onKeyDown, opts);
    window.removeEventListener("keyup", onKeyUp, opts);
  };

  const onTouchStart = (e: TouchEvent) => {
    if (phase !== "locked") return letGo();
    const { identifier, clientY } = e.touches[0];
    finger = e.touches.length > 1 ? null : { id: identifier, y: clientY, t: e.timeStamp, v: 0, at: null };
  };
  const onTouchMove = (e: TouchEvent) => {
    const touch = [...e.changedTouches].find((t) => t.identifier === finger?.id);
    if (!finger || !touch) return;
    const by = finger.y - touch.clientY;
    const took = Math.max(1, e.timeStamp - finger.t);
    const old = Math.exp(-took / COAST.last);
    finger.v = old * finger.v + (1 - old) * (by / took);
    [finger.y, finger.t] = [touch.clientY, e.timeStamp];
    if (phase !== "locked" && performance.now() >= lifted + GRACE) pull(by);
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (!finger || [...e.touches].some((t) => t.identifier === finger?.id)) return;
    if (phase === "locked") finger = null;
    // (one that had come to a stop before it was lifted leaves the page there)
    else if (finger.at === null || e.timeStamp - finger.t > 2 * COAST.last) letGo();
    else runOn(performance.now());
  };
  /** Takes the page along by so many px. */
  function pull(by: number) {
    finger!.at = Math.max(0, (finger!.at ?? window.scrollY) + by);
    window.scrollTo({ top: finger!.at, left: 0, behavior: "instant" });
  }
  /** It runs on once the finger is gone, slower and slower, unless something else moves the page. */
  function runOn(was: number) {
    coasting = requestAnimationFrame((now) => {
      if (Math.abs(window.scrollY - finger!.at!) > 2) return letGo();
      const took = Math.max(0, now - was);
      pull(finger!.v * took);
      finger!.v *= Math.exp(-took / COAST.slows);
      if (Math.abs(finger!.v) > COAST.stops) runOn(now);
      else letGo();
    });
  }
  const touches = { touchstart: onTouchStart, touchmove: onTouchMove, touchend: onTouchEnd, touchcancel: onTouchEnd };
  /** From here on the browser does all that by itself. */
  function letGo() {
    cancelAnimationFrame(coasting);
    finger = null;
    for (const [kind, on] of Object.entries(touches)) window.removeEventListener(kind, on as EventListener);
  }
  /** The browser keeps the place by itself from here on. (Told so before the page has loaded, it could still put a reloaded one back.) */
  const handBack = () => {
    try {
      history.scrollRestoration = "auto";
    } catch {}
  };
  const loaded = () => window.setTimeout(handBack, 0);
  /** Takes the listeners off once the page is free and nothing begun under the lock is left. */
  function release(force = false) {
    if (phase === "locked") return;
    if (quiet > 3) run = [];
    if (!force && (run.length || held.size)) return;
    phase = "free";
    run = [];
    held.clear();
    window.clearTimeout(timer);
    unlisten();
    if (document.readyState === "complete") handBack();
    else window.addEventListener("load", loaded, { once: true });
  }

  const sync = () => {
    const now = locked();
    if (now && phase !== "locked") {
      phase = "locked";
      letGo(); // (should it have been free before, what was taking it along starts anew as well)
      window.clearTimeout(timer);
      try {
        history.scrollRestoration = "manual";
      } catch {}
      toTop();
      window.addEventListener("wheel", onWheel, opts);
      window.addEventListener("keydown", onKeyDown, opts);
      window.addEventListener("keyup", onKeyUp, opts);
      for (const [kind, on] of Object.entries(touches)) window.addEventListener(kind, on as EventListener, { passive: true });
    } else if (!now && phase === "locked") {
      phase = "settle";
      lifted = performance.now();
      quiet = 0;
      toTop();
      delete window.introPlace;
      if (!finger) letGo();
      // Looked at again and again, as a run can end without another event to
      // notice it by. (Not by the clock: after the page was busy there may be
      // some still to come.)
      const tick = () => {
        quiet += 1;
        release(performance.now() >= lifted + SETTLE);
        if (phase !== "free") timer = window.setTimeout(tick, 60);
      };
      timer = window.setTimeout(tick, 60);
    }
  };
  const watch = new MutationObserver(sync);
  watch.observe(coast, { attributes: true, attributeFilter: ["data-scene"] });
  watch.observe(html, { attributes: true, attributeFilter: ["class"] });
  sync();

  return () => {
    watch.disconnect();
    window.clearTimeout(timer);
    window.removeEventListener("load", loaded);
    unlisten();
    letGo();
  };
}

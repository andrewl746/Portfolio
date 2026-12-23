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
//   its run is swallowed until it pauses.
// - A scroll key held down under the lock goes on repeating. Its repeats are
//   swallowed until the key is let go.
//
// A finger put down under the lock never scrolls: touch-action is fixed when
// the finger lands. The listeners are taken off once the page is free, since
// a wheel listener that can cancel slows scrolling down.

const SCROLL_KEYS = new Set([" ", "PageDown", "PageUp", "End", "Home", "ArrowDown", "ArrowUp"]);
/** Without a wheel event for this long, a flick's run has ended, ms. */
const RUN_GAP = 180;
/** How long after the lock lifts anything begun under it can still be swallowed, ms. */
const SETTLE = 2500;

declare global {
  interface Window {
    /** How far down the page a visitor who comes back to it was, px (lib/intro/early.ts). */
    introPlace?: number;
  }
}

/** Watches the scene's root (.coast) and guards the page while it says "wait", or the film that opens it is still there. */
export function startLoadingLock(coast: HTMLElement): () => void {
  const html = document.documentElement;
  const locked = () => coast.dataset.scene === "wait" || html.classList.contains("m-flight");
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
  let lastWheel = -1e9;
  // A wheel run begun under the lock is still going.
  let wheelRun = false;
  let settleEnd = 0;
  // Scroll keys pressed under the lock and not yet let go.
  const held = new Set<string>();
  const opts = { capture: true, passive: false } as const;
  let timer = 0;

  const onWheel = (e: WheelEvent) => {
    const now = performance.now();
    if (phase === "locked") {
      lastWheel = now;
      wheelRun = true;
      e.preventDefault();
    } else if (wheelRun && now - lastWheel < RUN_GAP && now < settleEnd) {
      lastWheel = now;
      e.preventDefault();
    } else {
      wheelRun = false;
      release();
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!SCROLL_KEYS.has(e.key)) return;
    // The space bar presses the film's button, as it does any other.
    if (e.target instanceof HTMLButtonElement) return;
    if (phase === "locked") {
      held.add(e.key);
      e.preventDefault();
    } else if (e.repeat && held.has(e.key)) e.preventDefault();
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
    const now = performance.now();
    if (wheelRun && now - lastWheel >= RUN_GAP) wheelRun = false;
    if (!force && now < settleEnd && (wheelRun || held.size)) return;
    phase = "free";
    wheelRun = false;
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
      try {
        history.scrollRestoration = "manual";
      } catch {}
      toTop();
      window.addEventListener("wheel", onWheel, opts);
      window.addEventListener("keydown", onKeyDown, opts);
      window.addEventListener("keyup", onKeyUp, opts);
    } else if (!now && phase === "locked") {
      phase = "settle";
      settleEnd = performance.now() + SETTLE;
      toTop();
      delete window.introPlace;
      // Checked again, as a run could end without another event to notice it.
      const tick = () => {
        release(performance.now() >= settleEnd);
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
  };
}

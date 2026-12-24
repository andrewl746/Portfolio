// The film that opens the page: from a desk in Toronto with LynxSat on it, out
// through the window, over the street and the city, and up to the first
// screen's Earth. It was drawn ahead of time, a picture at a time, so that it
// runs as smoothly on a phone or an old laptop as on a new one.
//
// The first lines of the page start it (early.ts), and this sees it through.
// While it plays the page behind it does nothing that would make it stumble.
// As the camera arrives the name, the words and the bar come in over the film,
// as they do where the page opens without one (rise.ts), and once all that is
// at rest the page wakes up. The film ends on just what the first screen shows,
// so the page can take its place and settle behind its last picture. Then the
// film goes, and what is over it a moment later.
//
// Whoever wants to go on doesn't have to wait for that. As soon as the name
// stands on the Earth's edge the page can be scrolled. It is there at once
// then, all but its Earth, and the film's goes along with it, as do the name
// and the words over that, until the page has its own.

import { filmFor, FILMS, FROM, laid, type Flight, type Page } from "./gate";
import { bringUp, SETS_OFF, type Named } from "./rise";

/** The name is put in its place this long before it sets off, s. Where the page isn't there by so long after that, the page brings it up itself once the film is over. */
const NAME = { before: 0.5, after: 0.35 };
/** Once it has been on its way for this long, ms, everything on the screen moves by itself, and nothing the page does can hold it up. */
const SENT = 50;
/** The page gets ready behind the film once the name is at rest, to within a pixel: this long before its move is over, ms. The first time a browser draws each kind of thing it holds the whole screen up, half a second in all on a first visit and more on a slow phone, so anything still moving would stop and jump. */
const EARLY = 70;
/** And no sooner than the camera has stopped, s, to within a pixel. */
const RESTS = 8.6;
/** It has settled once this many of its frames in a row took no longer than this, ms, or after this long at the most, ms. */
const SETTLED = { frames: 4, each: 40, most: 800 };
/** The film has faded this long after that, ms, and then all that lay over the page goes at once: what is under it is the same by now. (Where the page brings the name up it stays for this long, and the page's bar comes in then.) */
const GONE = { named: 200, plain: 420 };
/** From when the film is moved to where its Earth lies on the page's own, if it isn't there already, and how long that takes, s: while everything rushes past, so nobody sees it. */
const SHIFT = 5.9;
const SHIFTING = 1.9;
/** One that hasn't started after so long, s, and in the last of that came in more slowly than this, s of it a second, won't be there in time. (The first second doesn't count, since the page's code is on the line as well. The first seconds of all but the upright one are lighter than the rest. Nor does time spent in another tab.) */
const SLOW = { from: 1, after: 2, tall: 0.65, rest: 1 };
/** One that has stood still for this long, all its stops together, isn't going to run as it should, ms. (It gets twice that after a while in another tab.) */
const STUCK = 1000;
/** Where that is for want of data, this much of it is enough, ms: the line is slower than the film, and it would only stop again and again. */
const DRY = 120;
/** And one that loses more than this many of its 60 pictures a second, for so many seconds in a row, is no way to open a page. (It goes by those lost, not those shown: some browsers count neither.) */
const CHOPPY = { over: 36, for: 2 };

/** Sees the film through to its end and the page in under it. Returns a function that stops all that. */
export function play(host: HTMLElement, flight: Flight): () => void {
  const video = host.querySelector("video")!;
  const box = host.querySelector<HTMLElement>(".intro-reel")!;
  const me = window.intro!;
  const { film } = flight;
  let page: Page | null = null;

  /** Puts the film where its Earth lies on the page's own. True if it wasn't there. */
  let place = "";
  const shift = () => {
    const { here, there } = laid(film, window.innerWidth, host.clientHeight, page?.end());
    const size = there.k / here.k;
    const same = Math.abs(there.x - here.x) + Math.abs(there.y - here.y) < 0.1 && Math.abs(size - 1) < 1e-4;
    const to = same ? "" : `translate(${there.x.toFixed(2)}px, ${there.y.toFixed(2)}px) scale(${size.toFixed(5)})`;
    if (to === place) return false;
    place = to;
    box.style.transition = `transform ${SHIFTING}s ease-in-out`;
    box.style.transform = to;
    return true;
  };

  /** Whether it has been choppy for too long, by the pictures it has lost each second. */
  let [mark, lost, poor] = [0, 0, 0];
  const choppy = () => {
    const [t, all] = [video.currentTime, video.getVideoPlaybackQuality?.().droppedVideoFrames ?? 0];
    if (document.hidden) [mark, lost, poor] = [t, all, 0];
    if (t - mark < 1) return false;
    poor = all - lost > CHOPPY.over * (t - mark) ? poor + 1 : 0;
    [mark, lost] = [t, all];
    return poor >= CHOPPY.for;
  };

  /** The name is on its way, or about to be. */
  let naming = false;
  // It stops for good when the connection does, and for a while in another tab.
  let [seen, stood, dry, was, had] = [0, 0, 0, performance.now(), 0];
  const look = window.setInterval(() => {
    const [now, t] = [performance.now(), FROM + video.currentTime];
    // (a page that was asleep meanwhile had nobody before it)
    const slept = Math.max(0, now - was - 250);
    was += slept;
    if (me.asked) me.asked += slept;
    if (t > RESTS && !naming) flight.rest();
    else if (t > SHIFT) shift();
    if (t < SHIFT && choppy()) return flight.giveUp();
    const rolling = document.documentElement.classList.contains("m-rolling");
    if (me.asked && !rolling && video.readyState < 4) {
      if (document.hidden) me.asked = now;
      const waited = (now - me.asked) / 1000;
      const has = video.buffered.length ? video.buffered.end(0) : 0;
      if (waited < SLOW.from) had = has;
      else if (waited > SLOW.after && has - had < (film === FILMS.tall ? SLOW.tall : SLOW.rest) * (waited - SLOW.from)) return flight.giveUp();
    }
    if (document.hidden) [stood, dry] = [-STUCK, seen ? -STUCK : 0];
    else if (rolling && !video.ended && video.currentTime === seen) {
      stood += now - was;
      if (video.readyState < 3 && seen > 0.1 && t < RESTS) dry += now - was;
    }
    // (with the name on its way it is seen through, from wherever it stands)
    if (!flight.named && (stood > STUCK || dry > DRY)) return flight.giveUp();
    [seen, was] = [video.currentTime, now];
  }, 80);
  const back = () => {
    if (document.hidden || !video.paused || video.ended || !flight.holds) return;
    // (one that hasn't started yet does once enough of it is in: early.ts)
    if (me.asked && !video.currentTime && video.readyState < 4) return;
    video.play().catch(() => flight.giveUp());
  };
  document.addEventListener("visibilitychange", back);
  // Each film is made for windows of about its own shape.
  const fit = () => {
    if (filmFor() !== film) flight.giveUp();
  };
  window.addEventListener("resize", fit);
  let over = false;
  const clearUp = () => {
    if (over) return;
    over = true;
    window.clearInterval(look);
    document.removeEventListener("visibilitychange", back);
    window.removeEventListener("resize", fit);
    window.removeEventListener("touchstart", hurry);
    window.removeEventListener("click", press);
    host.querySelector(".intro-first")?.remove();
    delete host.dataset.name;
    me.drop();
  };
  fit();

  const frame = () => new Promise<number>(requestAnimationFrame);
  const pause = (ms: number) => new Promise((done) => window.setTimeout(done, ms));
  const at = () => FROM + video.currentTime;
  const on = () => flight.holds && !over;
  const still = () => video.ended || (flight.named > 0 && stood > STUCK);
  const hurry = () => flight.hurry();
  /** What a button opens (the phone's menu) is on the page, so that has to be there. */
  const press = (e: Event) => {
    if (e.target instanceof Element && e.target.closest("button")) hurry();
  };
  /** The page can be scrolled as soon as all it shows is there, and takes along what is over it until that goes. */
  const letGo = async ({ follow }: Named) => {
    while (on() && !page!.whole()) await frame();
    if (!on()) return;
    flight.free();
    window.addEventListener("touchstart", hurry, { passive: true }); // (a finger is there a moment before the page moves)
    window.addEventListener("click", press); // (by a mouse or a key)
    while (!over) {
      const now = await frame();
      if (window.scrollY > 0) hurry();
      if (flight.hurried && !over) follow(now, window.scrollY);
    }
  };
  /** The name comes up over the end of the film, if the page can say where to by then. */
  const lift = async () => {
    while (on() && at() < SETS_OFF - NAME.before) await pause(40);
    if (!on() || !page || at() > SETS_OFF + NAME.after || document.fonts?.status !== "loaded" || shift()) return;
    naming = true;
    try {
      const go = await bringUp(host, page.name);
      while (on() && at() < SETS_OFF) await frame();
      if (!on()) return;
      const sent = go();
      const { named, stands, rests } = sent;
      flight.named = named;
      while (on() && performance.now() < named + stands) {
        await frame();
        if (performance.now() > named + SENT && page.whole()) flight.near();
      }
      void letGo(sent);
      while (on() && !flight.hurried && performance.now() < named + rests - EARLY) await frame();
      while (on() && !flight.hurried && at() < RESTS && !still()) await frame();
      flight.rest();
    } catch (err) {
      console.error("The name could not be brought up over the film.", err);
      delete host.dataset.name;
    } finally {
      naming = false;
    }
  };
  (async () => {
    page = await flight.whenPage();
    await lift();
    if (await flight.whenReady()) {
      // (it is in its place by now, unless the lettering came in late)
      if (!flight.named && shift()) await pause(SHIFTING * 1000);
      while (on() && !still()) await frame();
    }
    if (over) return;
    if (!flight.holds) return void window.setTimeout(clearUp, 700);
    flight.land();
    const from = performance.now();
    for (let [run, last] = [0, from]; run < SETTLED.frames && last - from < SETTLED.most; ) {
      await frame();
      const now = performance.now();
      run = now - last > SETTLED.each ? 0 : run + 1;
      last = now;
    }
    host.dataset.up = "";
    flight.covered = false;
    await pause(flight.named ? GONE.named : GONE.plain);
    flight.clear(false);
    clearUp();
  })();

  return () => {
    clearUp();
    delete host.dataset.up;
    delete host.dataset.part;
    delete host.dataset.pale;
    box.style.transform = box.style.transition = box.style.translate = box.style.clipPath = "";
  };
}

// The name comes up over the end of the film, just as the camera arrives, and
// the words and the bar come in with it. The page they belong to is still
// asleep then (reel.ts), so these are copies of them: the same letters, as
// large and in the same place, by the same timing as when the page opens by
// itself (nameTop, wordsIn, lib/earth/coast.ts). The Earth here is the film's.
// On the way up what is behind it is cut away along its edge, and what is
// behind the glow over that shows through it as much as the Earth's own drawing
// has it (renderer.ts). Then the name settles down in front of it.
//
// The browser moves all this by itself, so nothing the page does can hold it
// up. Once it is at rest the page wakes up behind it and takes its place. Where
// somebody has scrolled on before that, all of it goes along as the page's own
// would, the film as well, down with the Earth's edge. Of that only the Earth
// is left then: over it are the page's own stars and its sections.

import { FROM, type Rise } from "./gate";

/** The flight's clock as the opening's starts, s: the first letters show as the camera stops, which to the eye is at 8.35. */
export const SETS_OFF = 8.1;
/** The camera is still gliding to its stop until then, and the Earth's edge with it: where that is at a moment of the flight, against where it ends, in widths of the window. (The same in every film.) */
const GLIDE: [number, number][] = [[8.1, -0.0815], [8.15, -0.0567], [8.2, -0.036], [8.25, -0.0197], [8.3, -0.009], [8.325, -0.0058], [8.35, -0.0044], [8.4, -0.0033], [8.5, -0.0015], [8.6, -0.0004], [8.7, 0]];

/** How much of what is behind the air so many km over the ground shows through it. It is night there. */
function through(km: number) {
  const blue = Math.exp(-km / 7) * 0.1 + Math.exp(-km / 40) * 0.035;
  const most = Math.max(blue, 0.3763 * blue + Math.exp(-(((km - 95) / 5.5) ** 2)) * 0.018);
  return 1 - Math.min(1, most > 0.0031308 ? 1.055 * most ** (1 / 2.4) - 0.055 : 12.92 * most);
}

/** A picture of a piece of the window, solid where the sky is and clear where the Earth is. */
function sky({ edge, drop, km }: Rise, left: number, top: number, wide: number, high: number) {
  const k = Math.min(2, window.devicePixelRatio || 1);
  const c = document.createElement("canvas");
  c.width = Math.round(wide * k);
  c.height = Math.round(high * k);
  const g = c.getContext("2d", { willReadFrequently: true })!; // (kept off the graphics chip)
  const all = g.createImageData(c.width, c.height);
  // by quarters of a pixel over the edge
  const air = Array.from({ length: Math.ceil((160 / km) * k * 4) }, (_, i) => Math.round(255 * through((i / 4 / k) * km) * Math.min(1, i / 4 + 0.5)));
  for (let x = 0; x < c.width; x++) {
    const limb = (edge[1] + drop(Math.abs(left + (x + 0.5) / k - edge[0])) - top) * k - 0.5;
    for (let y = 0; y < c.height; y++) {
      const over = limb - y;
      if (over < -0.5) break;
      all.data[(y * c.width + x) * 4 + 3] = over < 0 ? Math.round(255 * through(0) * (over + 0.5)) : (air[Math.round(over * 4)] ?? 255);
    }
  }
  g.putImageData(all, 0, 0);
  return c.toDataURL();
}

/** Pictures a second that the moves are worked out for ahead of time. */
const RATE = 60;
/** When the bar comes in, s of the opening, and how long it takes: as it has it on the page, or as soon after that as the film is done with the top of the window. */
const BAR = { at: 0, takes: 0.3 };
/** Too faint to see, but drawn, so that nothing has to be when its time comes. */
const FAINT = 0.004;
/** So many km over the Earth's edge nothing is left to see of the air. */
const AIR = 180;

/** Once they are on their way: when they would have set off by the page's clock, ms, and how long after that the name stands on the Earth's edge, and all of it is at rest, ms. `follow` puts them where they are at a moment with the page scrolled so far down, px. */
export type Named = { named: number; stands: number; rests: number; follow: (now: number, y: number) => void };

/** Puts them where they will come in, out of sight. Returns what sends them off: they go by the film's clock. */
export async function bringUp(host: HTMLElement, rise: (y?: number) => Rise): Promise<() => Named> {
  const box = host.querySelector<HTMLElement>(".intro-rise")!;
  const name = box.querySelector<HTMLElement>("p")!;
  const video = host.querySelector("video")!;
  const reel = host.querySelector<HTMLElement>(".intro-reel")!;
  const coast = document.querySelector(".coast")!;
  let r = rise();
  // The part of the name that comes in front of the Earth, the words and the bar.
  const front = document.createElement("div");
  front.className = "intro-front";
  const feet = front.appendChild(name.cloneNode(true) as HTMLElement);
  const hero = coast.querySelector(".hero")!.cloneNode(true) as HTMLElement;
  hero.classList.remove("gone");
  const own = coast.querySelector(":scope > .topbar")!;
  const bar = own.cloneNode(true) as HTMLElement;
  const first = document.createElement("div");
  first.className = "intro-first";
  first.inert = true;
  first.append(front, hero, bar);
  const words = [...hero.children] as HTMLElement[];
  for (const el of [front, bar, ...words]) el.style.opacity = `${FAINT}`;

  let left = 0;
  const across = (down: number) => `translate3d(${left}px, ${down.toFixed(2)}px, 0)`; // (px both ways: moves by a share of its own width wouldn't be the browser's alone)
  const lay = () => {
    name.style.fontSize = feet.style.fontSize = `${r.size.toFixed(1)}px`;
    const { width } = name.getBoundingClientRect();
    left = -width / 2;
    // The picture goes round the letters, on whole pixels of the screen.
    const whole = (px: number) => Math.round(px * window.devicePixelRatio) / window.devicePixelRatio;
    const [x, y] = [whole((host.clientWidth - width) / 2 - 4), whole(r.top(r.peak))];
    const [wide, high] = [whole(width + 8), whole(r.edge[1] + r.drop(width / 2) + 3 - y)];
    box.style.height = `${y + high}px`;
    box.style.maskPosition = box.style.webkitMaskPosition = `${x}px ${y}px`;
    box.style.maskSize = box.style.webkitMaskSize = `${wide}px ${high}px`;
    front.style.top = `${r.line}px`;
    name.style.transform = across(r.top(0));
    feet.style.transform = across(r.top(0) - r.line);
    return sky(r, x, y, wide, high);
  };
  const cut = async () => {
    const picture = new Image();
    picture.src = lay();
    // (a browser that never says so has had long enough)
    await Promise.race([picture.decode(), new Promise((done) => window.setTimeout(done, 400))]);
    box.style.maskImage = box.style.webkitMaskImage = `url(${picture.src})`;
  };
  await cut();
  host.append(first);
  host.dataset.name = "";

  /** When they set off by the page's clock, ms. */
  let named = 0;
  const since = () => (FROM + video.currentTime - SETS_OFF) * 1000;
  let sent: Animation[] = [];
  const send = () => {
    for (const a of sent) a.cancel();
    const steps = Math.ceil(r.rests * RATE);
    const go = (el: HTMLElement, at: (time: number) => Keyframe) =>
      el.animate(Array.from({ length: steps + 1 }, (_, i) => at((i / steps) * r.rests)), { duration: r.rests * 1000, fill: "both" });
    sent = [
      go(name, (time) => ({ transform: across(r.top(time)) })),
      go(feet, (time) => ({ transform: across(r.top(time) - r.line) })),
      go(front, (time) => ({ opacity: Math.max(FAINT, r.near(time)) })),
      ...words.map((el) => go(el, (time) => ({ opacity: Math.max(FAINT, r.words(time)) }))),
      bar.animate([{ opacity: FAINT }, { opacity: 1 }], { delay: BAR.at * 1000, duration: BAR.takes * 1000, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "both" }),
    ];
    for (const a of sent) a.currentTime = performance.now() - named;
  };
  /** Leaves of the film only the Earth, with the air over it. */
  const cutSky = () => {
    reel.style.translate = "";
    const { left, top, width, height } = reel.getBoundingClientRect();
    const at = (x: number, y: number) => `${((100 * (x - left)) / width).toFixed(3)}% ${((100 * (y - top)) / height).toFixed(3)}%`;
    const [W, steps] = [window.innerWidth, 60];
    const edge = Array.from({ length: steps + 1 }, (_, i) => {
      const x = (1.04 * i / steps - 0.02) * W;
      return at(x, r.edge[1] + r.drop(Math.abs(x - r.edge[0])) - AIR / r.km);
    });
    reel.style.clipPath = `polygon(${edge.join()}, ${at(1.02 * W, 2 * window.innerHeight)}, ${at(-0.02 * W, 2 * window.innerHeight)})`;
  };
  /** Somebody goes on. Once the page has moved they are moved from here, a picture at a time. */
  let along = false;
  const follow = (now: number, y: number) => {
    if (!reel.style.clipPath) cutSky();
    if (!along && y <= 0) return;
    along = true;
    for (const a of sent.splice(0)) a.cancel();
    const time = Math.min(r.rests, Math.max(0, (now - named) / 1000));
    const s = rise(y);
    const sunk = s.edge[1] - r.edge[1];
    box.style.translate = reel.style.translate = `0 ${sunk.toFixed(2)}px`;
    name.style.transform = across(s.top(time) - sunk);
    feet.style.transform = across(s.top(time) - r.line);
    front.style.opacity = `${Math.max(FAINT, s.near(time))}`;
    for (const el of words) el.style.opacity = `${Math.max(FAINT, s.words(time))}`;
    bar.style.opacity = "1";
    for (const state of ["data-top", "data-solid"]) bar.toggleAttribute(state, own.hasAttribute(state));
  };
  // In a window that changes size on the way they are laid out again, and go on from where they are.
  let shape = `${window.innerWidth} ${host.clientHeight}`;
  const again = () => {
    if (host.dataset.name === undefined) return window.removeEventListener("resize", again);
    const now = `${window.innerWidth} ${host.clientHeight}`;
    if (now === shape) return;
    shape = now;
    r = rise();
    const laid = coast.querySelector<HTMLElement>(".hero")!.style;
    for (const p of ["--top-y", "--band-y"]) hero.style.setProperty(p, laid.getPropertyValue(p));
    reel.style.clipPath = "";
    void cut().then(() => named && !along && send());
  };
  window.addEventListener("resize", again);
  return () => {
    named = performance.now() - since();
    const lasts = GLIDE[GLIDE.length - 1][0] - SETS_OFF;
    const glide = GLIDE.map(([t, by]) => ({ offset: (t - SETS_OFF) / lasts, transform: `translate3d(0, ${(by * window.innerWidth).toFixed(2)}px, 0)` }));
    const edge = box.animate(glide, { duration: lasts * 1000, fill: "both" });
    edge.currentTime = since();
    // Should the film have to wait for the rest of itself, its Earth stands still, and the cut with it.
    video.onwaiting = video.onpause = () => {
      edge.pause();
      edge.currentTime = since();
    };
    video.onplaying = () => {
      edge.startTime = Number(document.timeline.currentTime) - since();
    };
    send();
    return { named, stands: r.stands * 1000, rests: r.rests * 1000, follow };
  };
}

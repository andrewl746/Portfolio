// The name comes up over the end of the film, just as the camera arrives. The
// page it belongs to is still asleep then (reel.ts), so this is a copy of it:
// the same letters, as large and in the same place, on the same way up from
// behind the Earth's edge (place, lib/earth/coast.ts). The Earth here is the
// film's. What is behind it is cut away along its edge, and what is behind the
// glow over that shows through it as much as the Earth's own drawing has it
// (renderer.ts).
//
// The browser moves it by itself, so nothing the page does can hold it up. It
// hangs at the top of its move while the page wakes up behind it, and the
// page's own name takes over from there, in the same place.

import { FROM, type Rise } from "./gate";

/** Its way up, s: as coast.ts has it (PEAK). */
const WAIT = 0.15;
const CLIMB = 1.15;
/** The flight's clock as it sets off, s: the first letters show as the camera stops, which to the eye is at 8.35. */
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

/** Puts it where it will come up from, out of sight. Returns what sends it off: it goes by the film's clock, and says when it would have set off by the page's, ms. */
export async function bringUp(host: HTMLElement, rise: () => Rise): Promise<() => number> {
  const box = host.querySelector<HTMLElement>(".intro-rise")!;
  const name = box.querySelector<HTMLElement>("p")!;
  let gone = false;
  let from = "";
  let to = "";
  const lay = () => {
    const r = rise();
    name.style.fontSize = `${r.size.toFixed(1)}px`;
    const { width } = name.getBoundingClientRect();
    // The picture goes round the letters, on whole pixels of the screen.
    const whole = (px: number) => Math.round(px * window.devicePixelRatio) / window.devicePixelRatio;
    const [x, y] = [whole((host.clientWidth - width) / 2 - 4), whole(r.top)];
    const [wide, high] = [whole(width + 8), whole(r.edge[1] + r.drop(width / 2) + 3 - y)];
    box.style.height = `${y + high}px`;
    box.style.maskPosition = box.style.webkitMaskPosition = `${x}px ${y}px`;
    box.style.maskSize = box.style.webkitMaskSize = `${wide}px ${high}px`;
    // (px across as well: moves by a share of its own width wouldn't be the browser's alone)
    const at = (down: number) => `translate3d(${-width / 2}px, ${(r.top + down).toFixed(1)}px, 0)`;
    [from, to] = [at(r.under), at(0)];
    name.style.transform = from;
    return sky(r, x, y, wide, high);
  };
  const cut = async () => {
    const picture = new Image();
    picture.src = lay();
    await picture.decode();
    box.style.maskImage = box.style.webkitMaskImage = `url(${picture.src})`;
  };
  await cut();
  host.dataset.name = "";
  // A window that changes size on the way has it where it would be by now.
  const again = () => {
    if (host.dataset.name === undefined) return window.removeEventListener("resize", again);
    void cut().then(() => {
      if (!gone) return;
      for (const a of name.getAnimations()) a.cancel();
      name.style.transform = to;
    });
  };
  window.addEventListener("resize", again);
  return () => {
    gone = true;
    const video = host.querySelector("video")!;
    const since = () => (FROM + video.currentTime - SETS_OFF) * 1000;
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
    const up = name.animate([{ transform: from }, { transform: to }], { delay: WAIT * 1000, duration: CLIMB * 1000, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "both" });
    up.currentTime = since();
    return performance.now() - since();
  };
}

// The recordings of the projects' apps, each fetched once however many
// pictures play it. A video is given its whole file at once, so it goes round
// without asking the host for pieces of it, and never plays half a recording.

import { theFlight } from "./intro/gate";

const files = new Map<string, Promise<string>>();

const fetched = (src: string, priority: RequestPriority = "auto") => {
  let file = files.get(src);
  if (!file) {
    file = fetch(src, { priority })
      .then((res) => {
        if (!res.ok) throw new Error(`${src}: ${res.status}`);
        return res.blob();
      })
      .then((blob) => URL.createObjectURL(blob))
      .catch(() => src);
    files.set(src, file);
  }
  return file;
};

/** Settles once the page has opened, which the scene says on its root (lib/earth/coast.ts). */
const opened = () =>
  new Promise<void>((resolve) => {
    const root = document.querySelector<HTMLElement>(".coast");
    if (!root) return;
    const look = () => {
      if (root.dataset.scene !== "on") return;
      watch.disconnect();
      resolve();
    };
    const watch = new MutationObserver(look);
    watch.observe(root, { attributes: true, attributeFilter: ["data-scene"] });
    look();
  });

/** Settles once there is room on the line for what nobody has asked for yet: while a film opens the page as soon as all of that is in, and the maps of the Earth it ends on; without one when the page has opened. */
const room = async () => {
  const page = await theFlight.whenPage();
  if (page) {
    await theFlight.lead(true);
    await page.fetched;
    if (theFlight.holds) return;
  }
  await opened();
};

let line: Promise<unknown> | undefined;

/**
 * Fetches a recording before anybody asks for it, so that it plays the moment
 * they do. One after another and behind everything else: most visits have them
 * all by the time the film has come down on the page. `which` is asked for its
 * name when its turn has come. Not for anyone who wants less data: they get it
 * when they ask.
 */
export function ahead(which: () => string) {
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  line = (line ?? room()).then(() => fetched(which(), "low"));
}

/** Gives a video its recording, and settles once it has it. */
export function load(video: HTMLVideoElement, src: string): Promise<void> {
  return fetched(src).then((url) => {
    if (video.getAttribute("src")) return;
    // Where a page isn't allowed to play a file it holds, the file itself. A
    // video stops when it is given another, so it is told again to play.
    const instead = () => {
      const asked = !video.paused;
      video.src = src;
      if (asked) video.play().catch(() => {});
    };
    if (url !== src) video.addEventListener("error", instead, { once: true });
    video.src = url;
  });
}

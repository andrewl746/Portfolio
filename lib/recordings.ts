// The recordings of the projects' apps, each fetched once however many
// pictures play it. A video is given its whole file at once, so it goes round
// without asking the host for pieces of it, and never plays half a recording.
const files = new Map<string, Promise<string>>();

const fetched = (src: string) => {
  let file = files.get(src);
  if (!file) {
    file = fetch(src)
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

/** Gives a video its recording, and settles once it has it. */
export function load(video: HTMLVideoElement, src: string): Promise<void> {
  return fetched(src).then((url) => {
    if (video.getAttribute("src")) return;
    // Where a page isn't allowed to play a file it holds, the file itself.
    if (url !== src) video.addEventListener("error", () => { video.src = src; }, { once: true });
    video.src = url;
  });
}

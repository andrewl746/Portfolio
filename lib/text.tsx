import type { ReactNode } from "react";

// A figure in running text, with what is attached to it (4.4×, 5.9x, 78.5%,
// 60+, 1.5k+, 3U, 1st, 24/7). Digits inside a word, like the 3 of "3D", are
// left alone.
const FIGURE =
  /(?<![A-Za-z\d.])(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:k\+|×|x|%|\+|U\b|st\b|nd\b|rd\b|th\b)?(?:\/\d+)?(?![A-Za-z\d])/g;

// What follows a figure that says how big something was, how long it took or
// what it was tested against, and not how well it went.
const ASIDE =
  /^ (?:days|minutes|stocks|past ads|hand-checked|investment themes|articles|university students|member|competitors|by chance|without it|times more hotspots than MODIS)\b/;

/**
 * A sentence with its results picked out for a skimming reader's eye
 * (.m-key in globals.css): a rate, a multiple, a rank, a count of ten or
 * more, a measured time. Not a year, a name ("3U"), a saying ("24/7"), a
 * small count ("6 trainers") or a figure that is only an aside ("tested on
 * 300+ past ads").
 */
export function figures(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const hit of text.matchAll(FIGURE)) {
    const figure = hit[0];
    const at = hit.index;
    const after = text.slice(at + figure.length);
    const year = /^(?:19|20)\d\d$/.test(figure);
    const result =
      !year &&
      !/U$|\//.test(figure) &&
      !ASIDE.test(after) &&
      (/[%×+,.]|(?:st|nd|rd|th)$/.test(figure) ||
        figure.length >= 2 ||
        /^\s+(?:times|seconds?|ms|minutes?)\b/.test(after));
    if (!result) continue;
    out.push(text.slice(last, at));
    out.push(
      <span key={at} className="m-num m-key">
        {figure}
      </span>,
    );
    last = at + figure.length;
  }
  out.push(text.slice(last));
  return out;
}

/** Longer than this, a project's second paragraph is set in two columns. */
const TWO_COLUMNS_FROM = 300;

/**
 * Where a long paragraph is cut for its two columns: at the end of the
 * sentence nearest its middle, so each column starts a sentence. Null when it
 * is short enough for one block, or no sentence ends near the middle.
 */
export function columnBreak(text: string): number | null {
  const total = text.length;
  if (total <= TWO_COLUMNS_FROM) return null;
  let best: { at: number; off: number } | null = null;
  for (const hit of text.matchAll(/[.!?]\s+(?=[A-Z])/g)) {
    const off = Math.abs(hit.index + 1 - total / 2);
    if (!best || off < best.off) best = { at: hit.index + hit[0].length, off };
  }
  if (!best || best.off > total * 0.2) return null;
  return best.at;
}

/**
 * A name as an id, for links within the page: "Science Olympics Team" gives
 * "science-olympics-team".
 */
export function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

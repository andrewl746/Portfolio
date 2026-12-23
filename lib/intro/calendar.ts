// Which of the seasons and holidays the page opens in. Each has three films in
// public/intro, one for upright windows (film-winter.mp4), one for wide ones
// (film-winter-wide.mp4) and one for those in between (film-winter-square.mp4),
// and only those that are there can be shown.
//
// To change what the page opens with, change SHOWN. Any of them can be asked
// for in the address too, to look at it before its time: ?season=winter

export const NAMES = ["summer", "perseids", "canada", "fall", "halloween", "winter", "christmas", "lunar", "spring", "midautumn"] as const;
export type Name = (typeof NAMES)[number];

/** What the page opens with. "calendar" goes by the day, with each holiday up for a week or two around its own. */
export const SHOWN: Name | "calendar" = "christmas";

export const DAYS: { every: [Name, number, number][]; moon: Record<number, [number, number]>; plain: [Name, number][] } = {
  /** The days each is up for, month then day, first and last. */
  every: [
    ["christmas", 1210, 1231],
    ["christmas", 101, 103],
    ["canada", 624, 702],
    ["perseids", 809, 814],
    ["halloween", 1020, 1101],
  ],
  /** Lunar New Year and the Mid-Autumn Festival go by the moon, so the day of each is listed by year. */
  moon: {
    2027: [206, 915],
    2028: [126, 1003],
    2029: [213, 922],
    2030: [203, 912],
    2031: [123, 1001],
    2032: [211, 919],
    2033: [131, 908],
    2034: [219, 927],
    2035: [208, 916],
    2036: [128, 1004],
  },
  /** The rest of the year. */
  plain: [["winter", 101], ["spring", 420], ["summer", 601], ["fall", 922], ["winter", 1201]],
};

/** What it is outside on a day. The page's first lines have it as it is written here (early.ts), so all it can know is what it is handed. */
export function on(day: Date, days: typeof DAYS): Name {
  const [y, m, date] = [day.getFullYear(), day.getMonth(), day.getDate()];
  /** Whether it is within so many days before a day of this year and so many after. */
  const near = (md: number, before: number, after: number) => {
    const past = Math.round((Date.UTC(y, m, date) - Date.UTC(y, Math.floor(md / 100) - 1, md % 100)) / 864e5);
    return past >= -before && past <= after;
  };
  const moon = days.moon[y];
  if (moon && near(moon[0], 7, 8)) return "lunar";
  if (moon && near(moon[1], 6, 2)) return "midautumn";
  const d = (m + 1) * 100 + date;
  const up = days.every.filter(([, a, b]) => d >= a && d <= b)[0];
  return up ? up[0] : days.plain.filter(([, a]) => d >= a).slice(-1)[0][0];
}

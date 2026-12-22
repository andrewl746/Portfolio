/**
 * A whole number with its thousands parted: 12345 as "12,345". For numbers that
 * are written while something moves: the browser's own formatter
 * (toLocaleString) loads its language data the first time it is asked, which
 * holds that frame up.
 */
export const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");

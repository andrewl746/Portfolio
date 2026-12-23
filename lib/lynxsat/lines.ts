import type { Line } from "./sim";

/** What the line under the demo's controls says. */
export const LINES: Record<Line, string> = {
  hold: "The wheel turns the satellite to keep the space junk in view.",
  back: "The wheel stops the turn and finds the space junk again.",
  still: "Tracking off. Give it a push.",
  coast: "The bearing barely slows it, so it keeps turning.",
};

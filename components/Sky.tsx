"use client";

import { useEffect, useLayoutEffect } from "react";
import { keepSeated, watchCards } from "@/lib/sky";

/**
 * What the section constellations need once the page is in the browser
 * (lib/sky.ts): each figure is stood beside its section's title and kept
 * there as the page changes, and the cards they open answer to the mouse, a
 * finger and the keyboard. It finds the figures on the page itself and draws
 * nothing, so it goes on the page once, anywhere.
 */
export default function Sky() {
  // Before the browser paints, so a figure is never seen anywhere but in its
  // seat.
  useLayoutEffect(() => keepSeated(), []);
  useEffect(() => watchCards(), []);
  return null;
}

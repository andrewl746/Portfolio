"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CARDS, LOOKS, placed, type ConstellationName } from "@/lib/constellations";

/**
 * A section's constellation and the card with one fact about it. Goes first
 * in its section, before the title: the figure stands at the title's right
 * end (components/Sky.tsx seats it there), and its lines draw in the first
 * time it scrolls into view.
 *
 * The button is the figure's own box, laid over it, so the whole figure
 * answers to the pointer and the keyboard (the figure itself takes neither).
 * Its card shows while the figure is pointed at or has the keyboard's focus,
 * or once it's tapped on a touch screen (lib/sky.ts). The card heads itself
 * with the figure's name, from data-name.
 */
export default function Constellation({ name }: { name: ConstellationName }) {
  const { stars, edges, width, height } = placed(name);
  const card = CARDS[name];
  // What the page sizes both by (.section-constellation and .m-star in
  // globals.css): the frame's width in --star-size units, and its shape.
  const frame = {
    "--w": Math.round((width / LOOKS) * 10000) / 10000,
    "--r": Math.round((width / height) * 10000) / 10000,
  } as CSSProperties;
  const ref = useRef<SVGSVGElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    // Reduced motion: the media query in globals.css already forces lines
    // and stars fully visible, so there is nothing to observe.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setDrawn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(node);

    // Its stars twinkle only while it is in the window, or about to be: a
    // twinkle is worked out on every frame, seen or not, and the page has six
    // of these.
    const near = new IntersectionObserver((entries) => node.toggleAttribute("data-near", entries[entries.length - 1].isIntersecting), {
      rootMargin: "80px",
    });
    near.observe(node);
    return () => {
      observer.disconnect();
      near.disconnect();
    };
  }, []);

  return (
    <>
      <svg
        ref={ref}
        viewBox={`0 0 ${width} ${height}`}
        style={frame}
        className={drawn ? "section-constellation constellation-drawn" : "section-constellation"}
        aria-hidden="true"
        fill="none"
      >
        <g stroke="rgba(232, 226, 211, 0.12)" strokeWidth="1" className="constellation-edges">
          {edges.map(([a, b], i) => (
            <line
              key={i}
              x1={stars[a][0]}
              y1={stars[a][1]}
              x2={stars[b][0]}
              y2={stars[b][1]}
              pathLength={1}
              className="constellation-line"
              style={{ animationDelay: `${Math.round((0.25 + i * 0.08) * 100) / 100}s` }}
            />
          ))}
        </g>
        <g className="constellation-stars">
          {stars.map(([x, y, r], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={r}
              fill="rgba(232, 226, 211, 0.4)"
              className="constellation-star"
              style={{ animationDelay: `-${((i * 1.3) % 5).toFixed(2)}s` }}
            />
          ))}
        </g>
      </svg>
      <button type="button" className="m-star" style={frame}>
        <span className="m-star-line" data-name={card.name}>
          {card.fact}
        </span>
      </button>
    </>
  );
}

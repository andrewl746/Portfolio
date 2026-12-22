// The sky beside the section titles: where each section's constellation
// stands, and the card with one fact that each one opens. It works on the
// page as it's rendered: a section starts with its figure
// (svg.section-constellation) and the figure's button (.m-star, which holds
// the card), then its title (components/Constellation.tsx). The styles that
// read what is set here are in globals.css.

// --- Where the figures stand ----------------------------------------------------------

/** A figure stays this far clear of the letters of its title, px. */
const CLEAR_OF_LETTERS = 10;
/** And this far clear of what follows the title, px. */
const CLEAR_BELOW = 16;
/** Where About's text runs on under its figure, the text starts this far
 *  under it, px. */
const CLEAR_UNDER = 24;

type Spot = [x: number, y: number, r: number];

/**
 * How far a figure standing on its title's line moves up (or, as a negative,
 * down) from there, read where it stands with its foot on the bottom of the
 * title's letters:
 *   - Level: until the middle of its stars is level with the middle of the
 *     title's capitals. With its foot on the line a figure whose body is high
 *     and has one star hanging down sits too high, and a short one sits low
 *     on a big title's deep descender line.
 *   - But never within CLEAR_BELOW px of what follows the title (a line of
 *     text, a picture) where it is over it.
 *   - And up, where a long title's letters are in the way, until none of its
 *     stars or lines is within CLEAR_OF_LETTERS px of them. The letters' real
 *     outline is drawn into a canvas in the title's own face.
 * `box` is the box of the title's letters, and nothing inside `skip` counts
 * as following the title.
 */
function seat(
  c: CanvasRenderingContext2D,
  fig: SVGSVGElement,
  title: HTMLElement,
  box: DOMRect,
  section: HTMLElement,
  skip: string | null,
): number {
  // The figure's own ink: each star with its size, and its lines every 2 px.
  const pts: Spot[] = [];
  let starsY = 0;
  let stars = 0;
  for (const dot of fig.querySelectorAll("circle")) {
    const b = dot.getBoundingClientRect();
    pts.push([b.left + b.width / 2, b.top + b.height / 2, b.width / 2]);
    starsY += b.top + b.height / 2;
    stars += 1;
  }
  for (const line of fig.querySelectorAll("line")) {
    const m = line.getScreenCTM();
    if (!m) continue;
    const at = (x: number, y: number) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
    const [x1, y1] = at(Number(line.getAttribute("x1")), Number(line.getAttribute("y1")));
    const [x2, y2] = at(Number(line.getAttribute("x2")), Number(line.getAttribute("y2")));
    const n = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2));
    for (let i = 0; i <= n; i++) pts.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, 1]);
  }
  const cs = getComputedStyle(title);
  const words = title.textContent ?? "";
  const k = 2; // canvas px per CSS px
  const cv = c.canvas;
  // (Which also wipes it and puts its settings back.)
  cv.width = Math.ceil(box.width * k) + 4;
  cv.height = Math.ceil(box.height * k) + 4;
  c.scale(k, k);
  c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  if ("letterSpacing" in c && cs.letterSpacing !== "normal") c.letterSpacing = cs.letterSpacing;
  const ascent = c.measureText(words).fontBoundingBoxAscent;
  c.fillText(words, 0, ascent);
  // One number a pixel, with how solid the ink is in its top byte.
  const ink = new Uint32Array(c.getImageData(0, 0, cv.width, cv.height).data.buffer);
  const wide = cv.width;
  const solid = (i: number) => ink[i] >>> 24 > 40;
  // The row the letters start on: the first with any ink.
  let first = 0;
  while (first < ink.length && !solid(first)) first++;
  const row = Math.floor(first / wide);
  // The top of the ink in each column the figure comes near, on the page.
  const column = (x: number) => Math.round((x - box.left) * k);
  let near = Infinity;
  let far = -Infinity;
  for (const [x, , r] of pts) {
    near = Math.min(near, column(x - r - CLEAR_OF_LETTERS));
    far = Math.max(far, column(x + r + CLEAR_OF_LETTERS));
  }
  const top = new Float64Array(wide).fill(Infinity);
  for (let x = Math.max(0, near); x <= Math.min(wide - 1, far); x++) {
    for (let i = row * wide + x; i < ink.length; i += wide) {
      if (solid(i)) {
        top[x] = box.top + Math.floor(i / wide) / k;
        break;
      }
    }
  }
  const inkTop = (x: number) => {
    const i = column(x);
    return i >= 0 && i < top.length ? top[i] : Infinity;
  };
  // Level: the middle of its stars to the middle of the title's capitals,
  // down or up.
  const capTop = first < ink.length ? box.top + row / k : Infinity;
  const capMid = (capTop + box.top + ascent) / 2;
  const want = stars ? capMid - starsY / stars : 0;
  // The letters: how far it may go down before any of it comes within reach
  // of them (a negative is how far it must go up).
  let byLetters = Infinity;
  for (const [x, y, r] of pts) {
    for (let dx = -r - CLEAR_OF_LETTERS; dx <= r + CLEAR_OF_LETTERS; dx += 1) {
      const it = inkTop(x + dx);
      if (it !== Infinity) byLetters = Math.min(byLetters, it - CLEAR_OF_LETTERS - (y + r));
    }
  }
  // What follows the title: each line of text and each picture, nearby.
  const below: DOMRect[] = [];
  const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!(title.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) || title.contains(node)) continue;
    const el = node instanceof Element ? node : node.parentElement;
    if (skip && el?.closest(skip)) continue;
    if (node instanceof Element) {
      if (node.closest("svg.section-constellation, .m-star")) continue;
      if (!/^(IMG|PICTURE|CANVAS|VIDEO)$/.test(node.tagName) && !node.classList.contains("viewfinder")) continue;
      const r = node.getBoundingClientRect();
      if (r.width && r.height) below.push(r);
    } else if (node.textContent?.trim() && !el?.closest(".m-star")) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) if (r.width && r.height) below.push(r);
    }
  }
  let byBelow = Infinity;
  for (const R of below) {
    if (R.top > box.bottom + 320) continue;
    for (const [x, y, r] of pts) {
      if (x + r < R.left - CLEAR_BELOW || x - r > R.right + CLEAR_BELOW || R.bottom < y) continue;
      byBelow = Math.min(byBelow, R.top - CLEAR_BELOW - (y + r));
    }
  }
  const down = Math.min(want, byLetters, byBelow);
  return Math.round(-down);
}

/**
 * Stands every section's constellation by its title: at the title's right
 * end with its foot on the bottom of the title's letters (--title-foot, from
 * the top of the section), then moved up from there by --fig-lift, as seat()
 * works out. Both are left on the figure and on its button, which the styles
 * place by them (on the section, everything in it would be restyled with
 * them). Measured from the title's own letters, so another typeface or a
 * title on two lines still lines up.
 *
 * All six are measured, then all are moved: each time a page that has just
 * been changed is measured, the browser lays it out again first.
 */
export function seatFigures(): void {
  // Between these widths About's text runs on under its figure. There its
  // grid starts below the figure (--about-clear, from the bottom of the
  // title), so the grid follows the figure and doesn't hold it up.
  const aboutFlows = window.matchMedia("(min-width: 768px) and (max-width: 1179px)").matches;
  const seats = [...document.querySelectorAll<SVGSVGElement>("svg.section-constellation")].flatMap((fig) => {
    const section = fig.parentElement;
    const title = section?.querySelector<HTMLElement>(":scope > .section-title");
    if (!section || !title) return [];
    const range = document.createRange();
    range.selectNodeContents(title);
    const box = range.getBoundingClientRect();
    const button = section.querySelector<HTMLElement>(":scope > .m-star");
    const foot = Math.round(box.bottom - section.getBoundingClientRect().top);
    return [{ fig, button, section, title, box, foot, flows: aboutFlows && section.classList.contains("m-about") }];
  });
  const place = ({ fig, button }: (typeof seats)[number], name: string, px: number) => {
    for (const el of [fig, button]) el?.style.setProperty(name, `${px}px`);
  };
  // Measured with their feet on their titles' lines.
  for (const s of seats) {
    place(s, "--title-foot", s.foot);
    place(s, "--fig-lift", 0);
  }
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!c) return;
  const lifts = seats.map((s) => seat(c, s.fig, s.title, s.box, s.section, s.flows ? ".m-about-grid" : null));
  seats.forEach((s, i) => place(s, "--fig-lift", lifts[i]));
  for (const { fig, section, title, flows } of seats) {
    if (!flows) continue;
    const under = fig.getBoundingClientRect().bottom;
    section.style.setProperty("--about-clear", `${Math.round(under + CLEAR_UNDER - title.getBoundingClientRect().bottom)}px`);
  }
}

/**
 * Seats the figures now and keeps them seated: again whenever the window's
 * width changes, once the typefaces are in (a fallback face sets a title at
 * another width and height), and when a section's own box changes, which is
 * how its text reflowing or something in it arriving late shows. Returns what
 * stops it.
 */
export function keepSeated(): () => void {
  let stopped = false;
  let raf = 0;
  const sections: Element[] = [];
  for (const fig of document.querySelectorAll("svg.section-constellation")) {
    if (fig.parentElement) sections.push(fig.parentElement);
  }
  // Each section's box as it was when the figures were last seated.
  const boxes = new Map<Element, string>();
  const boxOf = (section: Element) => {
    const r = section.getBoundingClientRect();
    return `${r.width} ${r.height}`;
  };
  // The window's width when the figures were last seated.
  let width = -1;
  const seatNow = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    seatFigures();
    width = window.innerWidth;
    for (const section of sections) boxes.set(section, boxOf(section));
  };
  seatNow();
  // And again once the typefaces are in, unless they were already. (Asked
  // after the first seating: it is what lays the titles out, and so has the
  // browser fetch their face if nothing had yet.)
  if (document.fonts && document.fonts.status !== "loaded") {
    document.fonts.ready.then(() => {
      if (!stopped) seatNow();
    });
  }
  // A resize that leaves the width alone moves no title. A phone sends one
  // every time its address bar slides away or back as the page scrolls, and a
  // seating pass reads enough of the page to be felt there, so those are let
  // go. Anything they do change shows in a section's box, below.
  const onResize = () => {
    if (window.innerWidth !== width) seatNow();
  };
  window.addEventListener("resize", onResize);
  // A section whose box is no longer what the last seating left has changed
  // by itself (a resize has measured already by the time its sections
  // report). The figures are seated on the next frame, not inside the report:
  // seating can move About's text, which would be reported straight back.
  const watcher = new ResizeObserver(() => {
    if (!raf && sections.some((section) => boxes.get(section) !== boxOf(section))) raf = requestAnimationFrame(seatNow);
  });
  for (const section of sections) watcher.observe(section);
  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", onResize);
    watcher.disconnect();
  };
}

// --- The cards ------------------------------------------------------------------------

/**
 * Runs the cards the figures open, one fact each. When a card is up:
 * - With a mouse, only while its figure or the card is pointed at (in the
 *   styles). A click keeps nothing open.
 * - On a touch screen, a tap opens it and it stays. The next touch anywhere,
 *   a tap or the start of a scroll, closes it. A tap on the open figure only
 *   closes it; a tap on another figure closes it and opens that one.
 * - From the keyboard, while the figure has the focus (in the styles).
 * Escape puts away whichever is up, until the pointer or the focus leaves it.
 * Returns what stops it.
 */
export function watchCards(): () => void {
  let touched = false; // the last press was a finger or a pen
  let shut: Element | null = null; // the figure this press closed, so its own tap doesn't reopen it
  let lowerLater = 0;
  const within = (el: Element, target: EventTarget | null) => target instanceof Node && el.contains(target);
  const buttonOf = (target: EventTarget | null) => (target instanceof Element ? target.closest(".m-star") : null);

  const lower = () => {
    window.clearTimeout(lowerLater);
    for (const button of document.querySelectorAll(".m-star.m-shield")) button.classList.remove("m-shield");
  };
  const press = (event: PointerEvent) => {
    touched = event.pointerType !== "mouse";
    shut = null;
    lower();
    for (const button of document.querySelectorAll(".m-star.m-open")) {
      button.classList.remove("m-open");
      if (!within(button, event.target)) continue;
      shut = button;
      // A press on the card itself: the card goes, but it still takes this
      // tap (.m-shield), or the tap would land on whatever is under it, a
      // link perhaps.
      const card = button.querySelector(".m-star-line");
      if (card && within(card, event.target)) button.classList.add("m-shield");
    }
  };
  // A press that ends without a click (held down) mustn't leave an unseen
  // card in the way of the next one, so the shield comes down a moment after
  // the finger lifts, click or no click.
  const release = () => {
    window.clearTimeout(lowerLater);
    lowerLater = window.setTimeout(lower, 400);
  };
  const click = (event: MouseEvent) => {
    lower();
    const tapped = buttonOf(event.target);
    // A mouse's click, and a key's (no press before it), open nothing.
    if (tapped && touched && event.detail > 0 && tapped !== shut) tapped.classList.add("m-open");
    shut = null;
  };
  const key = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    for (const button of document.querySelectorAll(".m-star:is(:hover, :focus-visible, .m-open)")) {
      button.classList.remove("m-open");
      button.classList.add("m-hush");
    }
  };
  const unhush = (event: PointerEvent | FocusEvent) => {
    const button = buttonOf(event.target);
    if (button && !within(button, event.relatedTarget)) button.classList.remove("m-hush");
  };

  document.addEventListener("pointerdown", press, { capture: true, passive: true });
  // A press that turns into a scroll never clicks.
  document.addEventListener("pointercancel", lower, true);
  document.addEventListener("pointerup", release, true);
  document.addEventListener("click", click);
  document.addEventListener("keydown", key);
  document.addEventListener("pointerout", unhush);
  document.addEventListener("focusout", unhush);
  return () => {
    lower();
    document.removeEventListener("pointerdown", press, true);
    document.removeEventListener("pointercancel", lower, true);
    document.removeEventListener("pointerup", release, true);
    document.removeEventListener("click", click);
    document.removeEventListener("keydown", key);
    document.removeEventListener("pointerout", unhush);
    document.removeEventListener("focusout", unhush);
  };
}

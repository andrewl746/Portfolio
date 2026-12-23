"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { SITE } from "@/lib/content";

const ENTRIES = [
  { id: "overview", label: "Overview" },
  { id: "projects", label: "Projects" },
  { id: "experience", label: "Experience" },
  { id: "awards", label: "Awards" },
  { id: "about", label: "About" },
  { id: "contact", label: "Contact" },
];

// While the mobile drawer is open, the page behind it can't scroll and is
// inert, so keyboard and screen reader focus stay in the menu and the bar,
// which has the button that closes it.
function lockPage(locked: boolean) {
  document.documentElement.style.overflow = locked ? "hidden" : "";
  const main = document.querySelector("main");
  if (main) main.inert = locked;
}

// The section links in the mobile drawer, with the sliding ember needle.
function DrawerNav({ active, onNavigate }: { active: string; onNavigate: () => void }) {
  const [marker, setMarker] = useState<{ top: number; height: number } | null>(
    null
  );
  const entryRefs = useRef<Record<string, HTMLSpanElement | null>>({});

  // Slide the needle to the active link. Re-measured on resize, once web fonts
  // finish loading, and when the active link changes. While the drawer is
  // display: none (wider screens) it measures as zero height, so it keeps its
  // last position.
  useEffect(() => {
    let cancelled = false;
    const measure = () => {
      const el = entryRefs.current[active];
      if (!cancelled && el && el.offsetHeight > 0) {
        setMarker({ top: el.offsetTop, height: el.offsetHeight });
      }
    };
    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener("resize", measure);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", measure);
    };
  }, [active]);

  return (
    <nav aria-label="Sections" className="relative flex flex-col gap-1">
      {marker && (
        <span
          aria-hidden="true"
          className="absolute -left-3 top-0 w-0.5 bg-ember shadow-[0_0_8px_rgba(224,69,95,0.5)] transition-all duration-300 ease-out motion-reduce:transition-none"
          style={{
            transform: `translateY(${marker.top + 3}px)`,
            height: marker.height - 6,
          }}
        />
      )}
      {ENTRIES.map(({ id, label }) => {
        const current = active === id;
        return (
          <a
            key={id}
            href={`#${id}`}
            onClick={onNavigate}
            aria-current={current ? "location" : undefined}
            className="block py-2.5"
          >
            {/* The needle is measured against this inner span, so the padding
                that enlarges the tap target doesn't stretch it. */}
            <span
              ref={(el) => {
                entryRefs.current[id] = el;
              }}
              className={`block text-base transition-colors ${
                current ? "font-bold text-primary" : "text-body hover:text-primary"
              }`}
            >
              {label}
            </span>
          </a>
        );
      })}
    </nav>
  );
}

/**
 * The bar along the top: the name (once the big one in the hero has set), the
 * section links with the current one marked, and the resume. On phones the
 * links move into a drawer behind the menu button. Its looks are the .topbar
 * rules in globals.css.
 */
export default function TopBar() {
  const [active, setActive] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const barRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  // Three things that follow the page as it scrolls, worked out together once
  // a frame.
  //
  // The bar is clear over the first screen and gets its backing once the page
  // moves. The name in it waits until the big name in the hero has mostly set
  // behind the Earth, so the two are never on screen together for long.
  //
  // And which section is being read: the last one whose top has passed a line
  // 60% down the window, which is about when its title has risen clear of the
  // Earth, or the last section once the page can't scroll any further. (On a
  // very tall window the line stops at 700 px: the shortest section is about
  // 760, and going to it would mark the one after it.) Each
  // section's place on the page is measured once, and again whenever the
  // page's layout changes, so a scroll frame reads no layout. (Watching for
  // sections to cross a band of the window is simpler, but a browser ignores
  // that band when the page is shown inside another site's frame, and marks
  // whichever section came into sight last.)
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const hero = document.getElementById("home");
    let sections: { id: string; top: number }[] = [];
    const collect = () => {
      sections = [...document.querySelectorAll<HTMLElement>("main section[id], [data-nav-section]")]
        // Areas that belong to a section without being inside it count too,
        // such as the whole last screen around Contact.
        .filter((el) => el.getClientRects().length)
        .map((el) => ({
          id: el.dataset.navSection ?? el.id,
          top: el.getBoundingClientRect().top + window.scrollY,
        }));
    };
    let raf = 0;
    let stale = true;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const nameSets = hero ? (hero.offsetHeight - window.innerHeight) * 0.75 : 0;
      bar.toggleAttribute("data-solid", y > 24);
      bar.toggleAttribute("data-top", y < nameSets);
      if (stale) {
        stale = false;
        collect();
      }
      if (!sections.length) return;
      const line = y + Math.min(700, window.innerHeight * 0.6);
      const atEnd = y >= document.documentElement.scrollHeight - window.innerHeight - 2;
      let id = sections[0].id;
      for (const s of sections) if (atEnd || s.top <= line) id = s.id;
      setActive(id);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const remeasure = () => {
      stale = true;
      schedule();
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure);
    const watch = new ResizeObserver(remeasure);
    watch.observe(document.body);
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
    };
  }, []);

  // Back and Forward put the phone's menu away. And they go to the section in
  // the address, for as long as the page keeps its own place, which is while
  // it opens (lib/loading-lock.ts). After that the browser has the place.
  useEffect(() => {
    const follow = () => {
      setMenuOpen(false);
      if (history.scrollRestoration !== "manual") return;
      if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
      else window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
  }, []);

  // While the drawer is open: lock the page, move focus into the drawer, and
  // close on Escape or if the screen grows into the desktop layout.
  useEffect(() => {
    if (!menuOpen) return;
    const drawer = drawerRef.current;
    const toggle = toggleRef.current;
    lockPage(true);
    drawer?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const desktop = window.matchMedia("(min-width: 768px)");
    const onBreakpoint = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onBreakpoint);

    return () => {
      lockPage(false);
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onBreakpoint);
      // Focus was in the drawer (or was dropped to <body> when it went
      // inert): hand it back to the menu button.
      const focused = document.activeElement;
      if (!focused || focused === document.body || drawer?.contains(focused)) {
        toggle?.focus({ preventScroll: true });
      }
    };
  }, [menuOpen]);

  // A link in the drawer (or the name in the bar) closes the menu. The page is
  // unlocked right away, before the link's default jump to its section runs,
  // so that jump isn't blocked by the scroll lock or the inert page.
  const closeForNavigation = () => {
    lockPage(false);
    setMenuOpen(false);
  };

  // The name goes back to the first screen, at the site's plain address. A
  // link to that would load the whole page again, so a plain press on it is
  // answered here, and it is only followed into a new tab or window.
  const goHome = (e: MouseEvent) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (menuOpen) closeForNavigation();
    if (location.hash) history.pushState(null, "", location.pathname + location.search);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <header ref={barRef} className="topbar" data-top="">
        <button
          ref={toggleRef}
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          onClick={() => setMenuOpen((open) => !open)}
          className="topbar-menu"
        >
          <span aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </button>
        <a
          href="./"
          onClick={goHome}
          className="topbar-brand"
          data-drag={SITE.name}
        >
          <span className="topbar-name">{SITE.name}</span>
          <span className="topbar-role">Software Engineer</span>
        </a>
        <nav aria-label="Sections" className="topbar-nav">
          {ENTRIES.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
            >
              {label}
            </a>
          ))}
        </nav>
        <a
          href={SITE.resumeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="topbar-resume tap"
        >
          Resume
        </a>
      </header>

      {/* Mobile drawer: the section links, sliding out under the bar */}
      <div
        aria-hidden="true"
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-x-0 bottom-0 top-14 z-30 touch-none bg-void/70 transition-opacity duration-300 motion-reduce:transition-none md:hidden ${
          menuOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      {/* Opening, visibility flips instantly (only the slide animates) so the
          drawer can take focus right away. Closing, visibility is transitioned
          too, which holds it visible until the slide-out finishes. */}
      <div
        ref={drawerRef}
        id="mobile-nav"
        role="dialog"
        aria-label="Site navigation"
        tabIndex={-1}
        inert={!menuOpen}
        className={`mobile-drawer margin-rule fixed bottom-0 left-0 top-14 z-30 flex w-64 max-w-[80vw] flex-col overflow-y-auto overscroll-contain bg-void px-6 py-8 duration-300 ease-out motion-reduce:transition-none md:hidden ${
          menuOpen
            ? "visible translate-x-0 transition-[translate]"
            : "invisible -translate-x-full transition-[translate,visibility]"
        }`}
      >
        <DrawerNav active={active} onNavigate={closeForNavigation} />
        <div className="mt-auto pt-10 text-[10px] uppercase leading-relaxed tracking-[0.1em] text-faint m-drawer-foot">
          University of Waterloo
          <br />
          Computer Science
        </div>
      </div>
    </>
  );
}

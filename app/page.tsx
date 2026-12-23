import Intro from "@/components/Intro";
import Starfield from "@/components/Starfield";
import LoadingLock from "@/components/LoadingLock";
import Sky from "@/components/Sky";
import DragLabel from "@/components/DragLabel";
import TopBar from "@/components/TopBar";
import EarthScene from "@/components/EarthScene";
import Hero from "@/components/sections/Hero";
import Overview from "@/components/sections/Overview";
import Projects from "@/components/sections/Projects";
import Experience from "@/components/sections/Experience";
import Awards from "@/components/sections/Awards";
import About from "@/components/sections/About";
import Contact from "@/components/sections/Contact";
import Footer from "@/components/sections/Footer";
import type { CSSProperties } from "react";
import { LOOKS, placed } from "@/lib/constellations";
import { EARTH_DESKTOP, EARTH_MOBILE } from "@/lib/earth-scene";

// The page is built ahead of time and rebuilt in the background at most once
// a day, so Nebulosity's download count (lib/downloads.ts) stays current
// without visitors ever waiting on the stores.
export const revalidate = 86400;

const km = (altitude: number) => altitude.toLocaleString("en-US");

// How tall Contact's constellation is, in --star-size units. On a phone the
// last screen starts its text far enough down to leave that much room under
// the bar (.end in globals.css).
const END_STAR = { "--end-star": Math.round((placed("gemini").height / LOOKS) * 10000) / 10000 } as CSSProperties;

// The whole page is one flight: the live Earth is drawn over
// everything, the name sets behind it, each section rises from behind it,
// and the camera ends on the Contact finale's view. EarthScene runs it and
// finds what it moves by the data-scene attributes below and in the section
// components. The layers, back to front (globals.css): stars, the name,
// satellites over the sky, the page's content, the Earth, satellites crossing
// its face, the first screen's text, the bar.
function Coast() {
  return (
    <div className="coast">
      <Starfield variant="still" />
      <LoadingLock />
      <Sky />
      <DragLabel />
      <TopBar />
      <EarthScene />
      <main>
        <Hero />
        <div data-scene="page" className="page">
          <Overview />
          <Projects />
          <Experience />
          <Awards />
          <About />
        </div>
        {/* The last screen: Contact in the sky, the finale's Earth under it,
            the caption and footer on the Earth's dark near side. A screen
            tall, so jumping to Contact lands on the whole scene. */}
        <div data-scene="end" data-nav-section="contact" className="end" style={END_STAR}>
          <Contact />
          <div aria-hidden="true" className="end-scrim" />
          <div className="end-foot">
            {/* Right-aligned, over the dark Atlantic rather than the lights. */}
            <p className="end-caption">
              <span className="only-tall">
                Eastern North America from {km(EARTH_MOBILE.altitude)} km. Lights: NASA Black Marble.
              </span>
              <span className="only-wide">
                Eastern North America at night from {km(EARTH_DESKTOP.altitude)} km. City lights: NASA Black Marble.
              </span>
            </p>
            <Footer />
          </div>
        </div>
      </main>
    </div>
  );
}

// The flight up from the desk that opens the page lies over all of the above,
// and outside it: while the page loads nothing in it can be pressed, and the
// flight's own button can. After both comes one small sample of each kind of
// drawing a browser is slow to do for the first time, too faint to see
// (.m-firsts in globals.css).
export default function Home() {
  return (
    <>
      <Intro />
      <Coast />
      <div className="m-firsts" aria-hidden="true">
        <i /><i /><i /><i />
      </div>
    </>
  );
}

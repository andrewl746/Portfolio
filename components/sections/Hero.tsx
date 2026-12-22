import { HERO_LINES, SCHOOL, SITE, STATS } from "@/lib/content";
import { figures } from "@/lib/text";

/**
 * The first screen: the name as wide as the screen allows, standing across
 * the Earth's limb. Above it, in clear sky, three facts: the school and the
 * two credits. Under the limb at the left, on dark ocean, the two sentences
 * and the buttons, so nothing sits on the city lights.
 *
 * The scene places all of it (data-scene, lib/earth/coast.ts): it works out
 * the horizon's height and the name's size from how much room this text
 * needs. The section is two screens tall and the text is pinned for the
 * first of them, while the name sets behind the Earth.
 *
 * The school is here twice and CSS shows one: as a fact beside the other two
 * where they share the top row, and as one line on narrower screens, shorter
 * still on a phone.
 *
 * All of the text fades in together as the name rises. The name and the
 * Earth are the one thing that moves on this screen; the text just arrives.
 */
export default function Hero() {
  return (
    <section id="about" data-scene="pin" className="hero-pin">
      <h1 data-scene="name" className="hero-name">
        {SITE.name}
      </h1>
      {/* The feet of the name, shown in front of the Earth while it is at rest. */}
      <div data-scene="name-front" aria-hidden="true" className="hero-name hero-name-front">
        {SITE.name}
      </div>
      <div data-scene="hero" className="hero">
        <div aria-hidden="true" className="hero-shade" />
        <div data-scene="hero-top" className="hero-top hero-text">
          <div className="hero-who">
            <dl className="hero-stats m-school">
              <div className="hero-stat">
                <dt>{SCHOOL.eyebrow}</dt>
                <dd>{SCHOOL.value}</dd>
              </div>
            </dl>
            <p className="hero-eyebrow">
              <span className="max-md:hidden">{SITE.identity}</span>
              <span className="md:hidden">{SITE.identityShort}</span>
            </p>
          </div>
          <dl className="hero-stats">
            {STATS.map((s) => (
              <div key={s.eyebrow} className="hero-stat">
                <dt>{s.eyebrow}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div data-scene="hero-band" className="hero-band hero-text">
          <p className="hero-sub">
            {HERO_LINES.map((line) => (
              <span key={line.name}>
                {line.before}
                <a
                  href={line.href}
                  className="m-ul m-hero-link text-primary underline decoration-ember/60 underline-offset-4 transition-colors hover:text-ember"
                >
                  {line.name}
                </a>
                {figures(line.after)}{" "}
              </span>
            ))}
          </p>
          <div className="hero-actions">
            <a
              href={SITE.resumeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="border border-ember bg-ember/10 px-6 py-3 text-sm text-[#f2a3ae] shadow-[0_0_14px_rgba(224,69,95,0.25)] transition-shadow hover:shadow-[0_0_22px_rgba(224,69,95,0.4)]"
            >
              View Resume
            </a>
            {/* The text links wrap as one group, so a narrow phone never
                strands a lone "X" on its own line under the button. */}
            <div className="hero-links">
              <a
                href={SITE.github}
                target="_blank"
                rel="noopener noreferrer"
                className="tap text-sm text-body underline decoration-line underline-offset-4 transition-colors hover:text-ember m-ul"
              >
                GitHub
              </a>
              <a
                href={SITE.linkedIn}
                target="_blank"
                rel="noopener noreferrer"
                className="tap text-sm text-body underline decoration-line underline-offset-4 transition-colors hover:text-ember m-ul"
              >
                LinkedIn
              </a>
              <a
                href={SITE.x}
                aria-label="X (formerly Twitter)"
                target="_blank"
                rel="noopener noreferrer"
                className="tap text-sm text-body underline decoration-line underline-offset-4 transition-colors hover:text-ember m-ul"
              >
                X
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

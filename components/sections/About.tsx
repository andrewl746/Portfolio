import Image from "next/image";
import { ABOUT, SITE } from "@/lib/content";
import Constellation from "@/components/Constellation";
import ViewfinderLock from "@/components/animations/ViewfinderLock";

// The first section after the name: the portrait, a headline and three short
// paragraphs, and three fun facts in a column of their own on wide screens
// (under the text on narrower ones).
export default function About() {
  const { portrait } = ABOUT;
  return (
    <section id="about-me" className="section m-about">
      <Constellation name="sagittarius" />
      <h2 className="section-title">About</h2>
      <div className="m-about-grid">
        <ViewfinderLock as="figure" className="m-portrait">
          <Image
            src={portrait.src}
            width={portrait.width}
            height={portrait.height}
            alt={portrait.alt}
            sizes="248px"
            quality={90}
            // It is one short scroll under the first screen, so it is
            // fetched with the page.
            loading="eager"
          />
        </ViewfinderLock>
        <div className="m-about-text">
          <p className="m-about-lead">{SITE.tagline}</p>
          {ABOUT.body.map((text) => (
            <p key={text} className="m-prose">
              {text}
            </p>
          ))}
        </div>
        <dl className="m-about-list">
          {ABOUT.facts.map((fact) => (
            <div key={fact.label}>
              <dt className="m-label">{fact.label}</dt>
              <dd className="m-about-line">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

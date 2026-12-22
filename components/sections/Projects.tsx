import { Fragment } from "react";
import { FLAGSHIP, LYNXSAT, PROJECTS, SITE, type Project } from "@/lib/content";
import { formatDownloads, nebulosityDownloads } from "@/lib/downloads";
import { columnBreak, figures } from "@/lib/text";
import Constellation from "@/components/Constellation";
import LivePicture from "@/components/LivePicture";
import LynxSat from "@/components/LynxSat";
import ProjectShot from "@/components/ProjectShot";
import ViewfinderLock from "@/components/animations/ViewfinderLock";

/** Where a link goes, in short: "nebulosity.ca". */
const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

// A stretch of a description, with the project's linked phrase (if it has
// one, and it is in this stretch) as a link, and its results picked out.
function Description({ p, text }: { p: Project; text: string }) {
  const link = p.descriptionLink;
  if (!link) return <>{figures(text)}</>;
  const whole = p.description.join(" ");
  // Fails the build, so rewording the description can't silently drop the link.
  if (!whole.includes(link.text) || whole.indexOf(link.text) !== whole.lastIndexOf(link.text)) {
    throw new Error(
      `${p.name}: descriptionLink text "${link.text}" must appear in the description exactly once.`,
    );
  }
  const at = text.indexOf(link.text);
  if (at === -1) return <>{figures(text)}</>;
  return (
    <>
      {figures(text.slice(0, at))}
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        // nowrap: on phones the phrase stays on one line, one tap target.
        className="whitespace-nowrap text-primary underline decoration-ember/60 underline-offset-4 transition-colors hover:text-ember m-ul"
      >
        {figures(link.text)}
        <span className="sr-only"> ({link.hint})</span>
      </a>
      {figures(text.slice(at + link.text.length))}
    </>
  );
}

// The words of a project: its name, the line under it, the lead and the
// story, then the tools and links. The story is set in two columns when it
// is long enough to fill them.
function Words({ p }: { p: Project }) {
  // Something you can see working first (live site, demo video, then a hackathon demo),
  // the code last.
  const links: { href: string; label: string }[] = [];
  if (p.live) links.push({ href: p.live, label: host(p.live) });
  if (p.video) links.push({ href: p.video, label: "Demo video" });
  if (p.devpost) links.push({ href: p.devpost, label: "Devpost" });
  if (p.github) links.push({ href: p.github, label: "GitHub" });
  // A stat leads with its figure ("1.5k+ downloads"), set as the results in
  // the text are.
  const stat = p.stat?.match(/^([\d.,]+[k%×]?\+?)(\s.*)$/);

  return (
    <div>
      <h3 className="font-serif text-2xl text-primary m-proj-name">{p.name}</h3>
      <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-brass m-meta">
        {p.context}
        {p.stat && (
          <>
            {" / "}
            <span className="text-primary">
              {stat ? (
                <>
                  <span className="m-num m-key">{stat[1]}</span>
                  {stat[2]}
                </>
              ) : (
                p.stat
              )}
            </span>
          </>
        )}
        {p.award && (
          <>
            {" / "}
            <span className="text-primary" style={{ whiteSpace: "nowrap" }}>
              {p.award}
            </span>
          </>
        )}
      </p>
      {p.description.map((text, i) => {
        const cut = i === 0 ? null : columnBreak(text);
        return (
          <p
            key={i}
            className={`mt-3 max-w-2xl text-sm leading-relaxed text-body m-prose${i === 0 ? " m-lead" : ""}${cut === null ? "" : " m-long"}`}
          >
            {cut === null ? (
              <Description p={p} text={text} />
            ) : (
              <>
                <span className="m-col">
                  <Description p={p} text={text.slice(0, cut)} />
                </span>
                <span className="m-col">
                  <Description p={p} text={text.slice(cut)} />
                </span>
              </>
            )}
          </p>
        );
      })}
      {/* Each tool keeps its slash, and the line breaks only between tools. */}
      <p className="mt-3 text-xs text-dim m-techline">
        {p.tech.map((tool, i) => (
          <Fragment key={tool}>
            {i > 0 && " "}
            <span className="m-tool">{i < p.tech.length - 1 ? `${tool} /` : tool}</span>
          </Fragment>
        ))}
      </p>
      {links.length > 0 && (
        <div className="project-links mt-3 flex flex-wrap gap-x-6 gap-y-2 text-xs uppercase tracking-[0.1em]">
          {links.map((l) => (
            <a
              key={l.label}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              className="tap text-primary underline decoration-ember/60 underline-offset-4 transition-colors hover:text-ember m-link m-ul"
            >
              {l.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function Row({ p, id, current = false }: { p: Project; id?: string; current?: boolean }) {
  // On wide screens (.project in globals.css) the screenshot sits beside the
  // words, on alternating sides, so a whole project fits on one screen above
  // the Earth. The scene measures these rows (data-scene) to keep the horizon
  // low enough for the tallest one.
  return (
    <div
      id={id}
      data-scene="project"
      className={`project border-t border-white/8 py-7 pl-5 ${
        current
          ? "border-l-2 border-l-ember bg-gradient-to-r from-ember/8 to-transparent"
          : "border-l-2 border-l-ember/35"
      }`}
    >
      <Words p={p} />
      {p.image && (
        <ViewfinderLock className="project-shot mt-5 max-w-2xl p-2">
          {p.live ? (
            <LivePicture picture={p.image} href={p.live} host={host(p.live)} name={p.name} />
          ) : (
            <ProjectShot src={p.image.src} alt={p.image.alt} />
          )}
        </ViewfinderLock>
      )}
    </div>
  );
}

export default async function Projects() {
  // Nebulosity's card quotes its live download total (lib/downloads.ts).
  const downloads = formatDownloads(await nebulosityDownloads());
  const fill = (text: string) => text.replaceAll("{downloads}", downloads);
  const flagship = {
    ...FLAGSHIP,
    description: FLAGSHIP.description.map(fill),
    stat: FLAGSHIP.stat && fill(FLAGSHIP.stat),
  };
  return (
    <section id="projects" className="section">
      <Constellation name="orion" />
      <h2 className="section-title">Projects</h2>
      <div className="reveal">
        <p className="mt-8 max-w-xl text-sm leading-relaxed text-body m-intro">
          {figures(
            "Featured tools I’ve built to solve real problems, from mapping huge codebases to scheduling a 60+ member team.",
          )}
        </p>
      </div>
      <div className="project-list mt-8">
        {/* LynxSat is still being built, so its live model stands where a
            screenshot would, with a small demo under it. It is taller than
            the other rows on some screens, and the scene leaves it out when
            it measures them (no data-scene). */}
        <div className="reveal m-testbed-wrap">
          <div
            id="lynxsat"
            className="project m-testbed border-t border-white/8 py-7 pl-5 border-l-2 border-l-ember/35"
          >
            <Words p={LYNXSAT} />
            <LynxSat />
          </div>
        </div>
        <div className="reveal">
          <Row p={flagship} id="nebulosity" current />
        </div>
        {PROJECTS.map((p) => (
          <div key={p.name} className="reveal">
            <Row p={p} id={p.name.toLowerCase()} />
          </div>
        ))}
      </div>
      <a
        href={SITE.github}
        target="_blank"
        rel="noopener noreferrer"
        className="tap mt-8 inline-block text-xs uppercase tracking-[0.1em] text-dim transition-colors hover:text-ember m-more m-link"
      >
        More on GitHub
      </a>
    </section>
  );
}

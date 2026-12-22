import { EXPERIENCE, FLAGSHIP, LYNXSAT, PROJECTS } from "@/lib/content";
import { formatDownloads, nebulosityDownloads } from "@/lib/downloads";
import { figures, slug } from "@/lib/text";
import Constellation from "@/components/Constellation";
import TilePicture from "@/components/TilePicture";
import ViewfinderLock from "@/components/animations/ViewfinderLock";

// The page in short, for a reader who skims. The projects come first, as
// pictures: side by side on wide screens, one under the other on narrower
// ones, each with its name, a short note and its one line. Then every job on
// a line of its own: the name and role, what came of it, and its dates. A
// name jumps to the full entry further down, and so does a project's picture.
export default async function Overview() {
  // Nebulosity's note quotes its live download total, as its card does
  // (lib/downloads.ts).
  const downloads = formatDownloads(await nebulosityDownloads());
  const projects = [LYNXSAT, FLAGSHIP, ...PROJECTS];
  return (
    <section id="overview" className="section m-overview">
      <Constellation name="cygnus" />
      <h2 className="section-title">Overview</h2>

      <div className="reveal">
        <p className="mt-8 max-w-xl text-sm leading-relaxed text-body m-intro">
          A summary of everything I’ve worked on.
        </p>
      </div>
      <div className="m-over">
        <div className="m-awards-group">
          <p className="m-cap">Projects</p>
          <ul className="m-strip">
            {projects.map((p) => (
              <li key={p.name} className="m-tile">
                {/* The name under it is the same link, so this one is left out
                    of the tab order and of what is read aloud. */}
                <a className="m-tile-pic" data-drag={p.name} href={`#${slug(p.name)}`} tabIndex={-1} aria-hidden="true">
                  <ViewfinderLock className="m-tile-frame">
                    <TilePicture src={p.small.src} moves={p.small.moves} />
                  </ViewfinderLock>
                </a>
                <a className="m-ul m-tile-name" href={`#${slug(p.name)}`}>
                  {p.name}
                </a>
                <span className="m-tag m-tile-tag">{figures(p.note.replaceAll("{downloads}", downloads))}</span>
                <span className="m-award-result m-tile-line">{figures(p.line)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="m-awards-group">
          <p className="m-cap">Experience</p>
          <ul className="m-jobs">
            {EXPERIENCE.map((e) => (
              <li key={e.org}>
                <span className="m-award-event">
                  <a className="m-ul" href={`#${slug(e.org)}`}>
                    {e.org}
                  </a>
                  <span className="m-tag">{e.role}</span>
                </span>
                <span className="m-award-result">{figures(e.line)}</span>
                <span className="m-award-year">{e.period}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="m-over-note">Read on for the full write-ups, or pick a name to jump straight to it.</p>
    </section>
  );
}

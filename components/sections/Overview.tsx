import { EXPERIENCE, FLAGSHIP, LYNXSAT, PROJECTS } from "@/lib/content";
import { formatDownloads, nebulosityDownloads } from "@/lib/downloads";
import { figures, slug } from "@/lib/text";
import Constellation from "@/components/Constellation";

// The page in short, for a reader who skims: every job and every project in
// one line. Two groups side by side on wide screens, one under the other on
// narrow ones, set as the Awards groups are. Each row: the name, which jumps
// to the full entry further down, a short note beside it, the one line, and
// for a job its dates.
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
      <div className="m-awards m-over">
        <div className="m-awards-group">
          <p className="m-cap">Experience</p>
          <ul>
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
        <div className="m-awards-group">
          <p className="m-cap">Projects</p>
          <ul>
            {projects.map((p) => (
              <li key={p.name}>
                <span className="m-award-event">
                  <a className="m-ul" href={`#${slug(p.name)}`}>
                    {p.name}
                  </a>
                  <span className="m-tag">{figures(p.note.replaceAll("{downloads}", downloads))}</span>
                </span>
                <span className="m-award-result">{figures(p.line)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="m-over-note">Read on for the full write-ups, or pick a name to jump straight to it.</p>
    </section>
  );
}

import { EXPERIENCE } from "@/lib/content";
import { figures, slug } from "@/lib/text";
import Constellation from "@/components/Constellation";

// Each job: its dates, name and role on the left, and beside them the job in
// one line (its result), what the place is and the points, laid out as a ledger (.m-job in globals.css). A
// job still held is marked (m-now) and opens with a filled dot. The points are
// numbered, since they're written to be read in order. Each job carries an id
// from its name, where its row in the Overview links to.
export default function Experience() {
  return (
    <section id="experience" className="section">
      <Constellation name="canisMajor" />
      <h2 className="section-title">Experience</h2>

      <div className="reveal">
        <p className="mt-8 max-w-xl text-sm leading-relaxed text-body m-intro">
          Where I work, have worked, and led.
        </p>
      </div>

      <div className="mt-10 space-y-12">
        {EXPERIENCE.map((e) => (
          <div key={e.org} className="reveal" data-org={e.org} id={slug(e.org)}>
            <div
              className={`grid gap-2 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-8 m-job${
                /present/i.test(e.period) ? " m-now" : ""
              }`}
            >
              <div className="text-xs uppercase tracking-[0.1em] text-dim m-period">{e.period}</div>
              <div className="border-l-2 border-ember/35 pl-5 m-entry">
                <h3 className="font-serif text-xl text-primary m-org">
                  {e.link ? (
                    <a
                      href={e.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tap underline decoration-ember/60 underline-offset-4 transition-colors hover:text-ember m-ul"
                    >
                      {e.org}
                    </a>
                  ) : (
                    e.org
                  )}
                </h3>
                <div className="mt-1 text-[10px] uppercase tracking-[0.12em] text-brass m-role">
                  {e.role}
                </div>
                <div className="m-job-body">
                  <p className="m-result">{figures(e.line)}</p>
                  {e.blurb && (
                    <p className="mt-2 text-xs leading-relaxed text-dim m-blurb">{figures(e.blurb)}</p>
                  )}
                  {e.bullets && e.bullets.length > 0 && (
                    <ol className="mt-3 space-y-2 text-sm leading-relaxed text-body m-bullets">
                      {e.bullets.map((b, i) => (
                        <li key={typeof b === "string" ? b : b.before + b.name + b.after}>
                          <span className="m-pt-n" aria-hidden="true">
                            {i + 1}
                          </span>
                          <span className="m-pt-text">
                            {typeof b === "string" ? (
                              figures(b)
                            ) : (
                              <>
                                {figures(b.before)}
                                <a
                                  href={b.href}
                                  className="m-ul text-primary underline decoration-ember/60 underline-offset-4 transition-colors hover:text-ember"
                                >
                                  {b.name}
                                </a>
                                {figures(b.after)}
                              </>
                            )}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

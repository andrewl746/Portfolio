import { AWARDS } from "@/lib/content";
import { figures } from "@/lib/text";
import Constellation from "@/components/Constellation";

// Two groups side by side on wide screens, one under the other on narrow
// ones. Each row: the event, what was won, and the year.
export default function Awards() {
  return (
    <section id="awards" className="section">
      <Constellation name="coronaBorealis" />
      <h2 className="section-title">Awards</h2>

      <div className="reveal">
        <p className="mt-8 max-w-xl text-sm leading-relaxed text-body m-intro">
          {figures(
            "Hackathons I’ve won at and my competitive programming results. 500+ problems solved across DMOJ and Codeforces.",
          )}
        </p>
      </div>
      <div className="m-awards">
        {AWARDS.map(({ group, awards }) => (
          <div key={group} className="m-awards-group">
            <p className="m-cap">{group}</p>
            <ul>
              {awards.map((a) => (
                <li key={a.event}>
                  <span className="m-award-event">
                    {a.link ? (
                      <a className="m-ul" href={a.link} target="_blank" rel="noopener noreferrer">
                        {a.event}
                      </a>
                    ) : (
                      a.event
                    )}
                  </span>
                  <span className="m-award-result">{figures(a.result)}</span>
                  <span className="m-award-year">{a.year}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

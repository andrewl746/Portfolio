import { TECH_STACK } from "@/lib/techstack";
import Constellation from "@/components/Constellation";

// The stack as an index: what each tool is for, then the tools.
const GROUPS: [string, string[]][] = [
  ["Languages", ["C++", "Java", "Python", "TypeScript", "JavaScript"]],
  ["Web", ["React", "Next.js", "Tailwind CSS", "three.js"]],
  ["Backend", ["Node.js", "FastAPI", "Spring Boot"]],
  ["Data", ["Firebase", "Supabase", "SQLite"]],
  ["Cloud and tools", ["Google Cloud", "Cloudflare", "Vercel", "Git", "Claude Code"]],
];

const ICONS = new Map(TECH_STACK.map((t) => [t.name, t]));

// Fails the build, so a tool added to the stack can't be left out of the index.
const grouped = new Set(GROUPS.flatMap(([, names]) => names));
const missing = TECH_STACK.filter((t) => !grouped.has(t.name)).map((t) => t.name);
if (missing.length) throw new Error(`Tech stack: not in a group: ${missing.join(", ")}`);

export default function Tech() {
  return (
    <section id="tech" className="section">
      <Constellation name="lyra" />
      <h2 className="section-title">Tech Stack</h2>
      <div className="reveal">
        <p className="mt-8 max-w-xl text-sm leading-relaxed text-body m-intro">
          Languages, frameworks, and tools I build with.
        </p>
      </div>
      <div className="m-tech-index">
        {GROUPS.map(([group, names]) => (
          <div key={group} className="m-tech-row">
            <div className="m-label">{group}</div>
            <ul className="m-tech-items">
              {names.map((name) => {
                const icon = ICONS.get(name);
                if (!icon) return null;
                return (
                  <li key={name}>
                    <svg
                      viewBox="0 0 24 24"
                      className="m-tech-icon"
                      fill={icon.hex}
                      aria-hidden="true"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d={icon.path} />
                    </svg>
                    <span>{name}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

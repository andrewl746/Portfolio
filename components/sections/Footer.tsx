// Month and year of the build (next.config.ts), in Waterloo's time zone (build
// servers run on UTC, which would flip the month a few hours early).
const UPDATED = new Date(process.env.BUILT ?? Date.now()).toLocaleDateString("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "America/Toronto",
});

// The date is stamped at build time and refreshes on every deploy: it can't go
// stale or be forgotten.
export default function Footer() {
  return (
    <footer className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-t border-line pt-4 text-[10px] uppercase tracking-[0.1em] text-faint m-foot">
      <span>© {new Date().getFullYear()} Andrew Li.</span>
      <span>Updated {UPDATED}</span>
    </footer>
  );
}

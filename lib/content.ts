// A project's picture, on its card.
export type Picture = {
  // In public/projects/, made with scripts/process-project-image.mjs.
  src: string;
  alt: string;
  // A short silent recording of the app, played in the picture's place while
  // the card is in view. It starts and ends on the picture.
  recording?: string;
  // Whose map is in it, shown in its bottom right corner, or `true` when the
  // picture has the credit there already.
  credit?: string | true;
};

export type Project = {
  name: string;
  context: string;
  // The project in one line, for the Overview.
  line: string;
  // The short note beside its name there: a credit, a count, where it lives.
  // {downloads} is filled in as it is in `stat`.
  note: string;
  // Two paragraphs: what it does and the headline result, then the story
  // behind it, so a reader can stop after the first.
  description: string[];
  tech: string[];
  github?: string;
  live?: string;
  // Demo video, for example on YouTube.
  video?: string;
  // Hackathon write-up.
  devpost?: string;
  // A headline number shown in the subheading after the context, such as a
  // download count.
  stat?: string;
  // An award the project won, shown in the subheading after the context and
  // kept on one line.
  award?: string;
  image?: Picture;
  // Its small picture in the Overview, a closer cut of it, at the two sizes a
  // browser picks from: `src` and -480.webp or -800.webp. One that moves has
  // an .mp4 beside each, played while the mouse is on it, `from` where it
  // first moves (s) if it starts on a standstill.
  small: { src: string; moves: boolean; from?: number };
  // Turns a phrase in the description into a link, such as a claim into the
  // evidence behind it. `text` must appear in the description exactly once
  // (the build fails otherwise); `hint` tells screen readers where it goes.
  descriptionLink?: { text: string; href: string; hint: string };
};

export const SITE = {
  name: "Andrew Li",
  // Where the site is served. andrewli.app (no www) redirects here, so the
  // sitemap, canonical URL and link previews all use this address.
  url: "https://www.andrewli.app",
  identity: "Computer Science student at the University of Waterloo",
  // The same on a phone, where the full line wraps onto two rows.
  identityShort: "CS @ University of Waterloo",
  tagline: "Software engineer working on edge AI.",
  email: "andrewli746@gmail.com",
  linkedIn: "https://www.linkedin.com/in/andrewl746/",
  x: "https://x.com/andrewl746",
  github: "https://github.com/andrewl746",
  resumeHref: "/Andrew_Li_Resume.pdf",
};

// The three facts above the name. The first stands beside the other two on
// wide screens and gives way to the school line (SITE.identity) on narrower
// ones.
export const SCHOOL = { eyebrow: "Studying Computer Science at", value: "University of Waterloo" };
export const STATS = [
  { eyebrow: "Working at", value: "Instant Scaling" },
  { eyebrow: "Award winner at", value: "Hack the North" },
];

// The two sentences under the name, one per line on wider screens. Each
// names a project and links to its row further down the page.
export const HERO_LINES: { before: string; name: string; href: string; after: string }[] = [
  {
    before: "Shipped ",
    name: "Nebulosity",
    href: "#nebulosity",
    after: ", which makes Claude Code up to 4.4× faster.",
  },
  {
    before: "Now building ",
    name: "LynxSat",
    href: "#lynxsat",
    after: ", a desk satellite that tracks a model of space junk.",
  },
];

export const ABOUT = {
  body: [
    "Hey, I’m Andrew. I currently work as an AI engineer at Instant Scaling, where I recently shipped a feature that predicts refunds on purchases made from online ads. At UW Orbital, I’m developing the Mission Control Centre that will command the first satellite launched into space by Waterloo students.",
    "This winter I’m building LynxSat, a desk satellite that tracks a model of space junk. A neural network trained in simulation steers it from a chip inside, and the end goal is to compare it against a PD controller.",
    "Outside of work, you can find me on the tennis court ripping forehands, in my room focused on a game of War Thunder, or on an e-scooter fooling around late at night.",
  ],
  // Three fun facts beside the text: a label, then a short answer.
  facts: [
    { label: "Dream industry", value: "Space" },
    { label: "Tennis", value: "Aiming for varsity" },
    { label: "Favourite food", value: "Sichuan dumplings" },
  ],
  portrait: {
    src: "/about/portrait.webp",
    width: 624,
    height: 780,
    alt: "Andrew Li in a black jacket, looking off to one side, in front of a wall of moss",
  },
};

// The first project: still being built, shown with its live 3D model
// (components/LynxSat.tsx) in place of a screenshot.
export const LYNXSAT: Project = {
  name: "LynxSat",
  context: "In progress / building this winter",
  line: "A desk satellite that tracks a model of space junk.",
  note: "In progress",
  description: [
    "A desk satellite that turns on one axis by spinning an internal reaction wheel, similar to how real-world satellites aim without using fuel. The cube’s microcontroller powers a neural network trained with reinforcement learning in simulation to operate the wheel. It then competes against a traditional PD controller to see which one does better.",
    "An onboard camera and a Raspberry Pi 5 run an AI vision model that keeps the cube pointed at a scale model of the rocket stage that Japan’s ADRAS-J spacecraft inspected in 2024. Similar to the neural network, the vision model is processed entirely on the cube, with nothing sent to a computer.",
  ],
  tech: ["C++", "Python", "PyTorch", "Stable-Baselines3", "YOLO", "NCNN"],
  small: { src: "/projects/small/lynxsat", moves: true, from: 0.85 },
};

export const FLAGSHIP: Project = {
  name: "Nebulosity",
  context: "Live at nebulosity.ca",
  line: "Makes Claude Code up to 4.4× faster on questions that span many files.",
  note: "{downloads} downloads",
  description: [
    "Makes Claude Code up to 4.4× faster on questions that span many files, and fully right in 42 of 42 test runs versus 29 without it. It gives Claude Code a live map of how a large codebase fits together, so it can answer questions with one tool call instead of a chain of searches.",
    "Nebulosity is published on npm, the VS Code Marketplace, and Open VSX, and you can explore its interactive map in VS Code or the browser.",
  ],
  // {downloads} is filled in with the live total from those three stores
  // (lib/downloads.ts).
  stat: "{downloads} downloads",
  // The speedup links to how it was measured, for anyone who doubts it.
  descriptionLink: {
    text: "4.4× faster",
    href: "https://nebulosity.ca/#evaluation",
    hint: "how it was measured",
  },
  tech: ["TypeScript", "MCP", "SQLite", "Next.js"],
  live: "https://nebulosity.ca",
  video: "https://youtu.be/p6-T-qkoOXo",
  github: "https://github.com/andrewl746/Nebulosity",
  image: {
    src: "/projects/nebulosity-map-v6.webp",
    alt: "Nebulosity’s map of how the folders in VS Code’s source depend on each other",
    recording: "/projects/nebulosity-map-v6.mp4",
  },
  small: { src: "/projects/small/nebulosity", moves: true, from: 1 },
};

export const PROJECTS: Project[] = [
  {
    name: "Pyronac",
    context: "NASA Space Apps Toronto 2026",
    line: "Cut the gap between two NASA satellites’ fire counts from 78.5% to 9.2%.",
    note: "NRTH 2027 Startup Pass Award",
    award: "NRTH 2027 Startup Pass Award",
    description: [
      "Merges NASA’s MODIS and VIIRS satellite fire data into one consistent record for Canada, India, and Brazil from 2003 to now. I led the technical design and built a harmonization model that cut the gap between the two satellites’ monthly fire counts from 78.5% to 9.2% on years it was never trained on.",
      "The model is necessary because VIIRS reports about 5 times more hotspots than MODIS, so the raw fire counts jumped when VIIRS came online in 2012 even though nothing had changed on the ground. I also built a tool that picks optimal locations for firefighting bases. On a decade of data it had never seen, its sites covered 3 times more hotspots than bases placed where fires had burned before.",
    ],
    // The error figure links to the method write-up, for anyone who doubts it.
    descriptionLink: {
      text: "from 78.5% to 9.2%",
      href: "https://github.com/andrewl746/pyronac/blob/main/docs/METHOD.md",
      hint: "how it was measured",
    },
    tech: ["Python", "scikit-learn", "DuckDB", "FastAPI", "React"],
    live: "https://pyronac.andrewli.app",
    video: "https://www.youtube.com/watch?v=5FbpRLP47Xo",
    github: "https://github.com/andrewl746/pyronac",
    image: {
      src: "/projects/pyronac-globe.webp",
      alt: "Pyronac’s globe with a year’s fires glowing across Canada",
      recording: "/projects/pyronac-globe.mp4",
      credit: "NASA Black Marble via GIBS | OpenFreeMap © OpenMapTiles, data from OpenStreetMap",
    },
    small: { src: "/projects/small/pyronac", moves: true },
  },
  {
    name: "Suplex",
    context: "Hack the Valley 2026",
    line: "Checks any Toronto address against the City’s 4 multiplex designs in under 50 ms.",
    note: "Featured in Toronto’s Open Data Gallery",
    description: [
      "Checks any Toronto address against the City’s 4 pre-approved multiplex designs and shows the result in 3D. It’s now featured in the City of Toronto’s Open Data Gallery.",
      "I led the technical design and built the rules engine, which screened all 495,456 lots in Toronto against the zoning by-law and answers a single address in under 50 ms. I also built the FastAPI backend and the three.js 3D scene.",
    ],
    // The gallery links to Suplex's entry on the City's site, for anyone who doubts it.
    descriptionLink: {
      text: "Open Data Gallery",
      href: "https://open.toronto.ca/gallery-item/suplex/",
      hint: "Suplex’s entry",
    },
    tech: ["Python", "FastAPI", "Shapely", "three.js", "React"],
    live: "https://suplex.andrewli.app",
    github: "https://github.com/andrewl746/suplex",
    devpost: "https://devpost.com/software/suplex",
    image: {
      src: "/projects/suplex-lot.webp",
      alt: "Suplex showing one of the City’s multiplex designs on a Toronto lot in 3D",
      recording: "/projects/suplex-lot.mp4",
      credit: true,
    },
    small: { src: "/projects/small/suplex", moves: true },
  },
  {
    name: "OlympIQ",
    context: "Live at olympiq.ca",
    line: "Set to run scheduling for a 60+ member Science Olympics team, a job that used to take 10+ hours by hand.",
    note: "Live at olympiq.ca",
    description: [
      "Set to run scheduling for my high school’s Science Olympics team. A custom algorithm assigns 60+ competitors to events instantly, a job that used to take the executives 10+ hours by hand.",
      "It respects everyone’s preferences, avoids time conflicts, flags anything it can’t resolve, and exports the schedule to Excel. It was piloted with the executives in summer 2026 before the full rollout for the 2027 season.",
    ],
    tech: ["Next.js", "TypeScript", "Firebase", "Firestore"],
    live: "https://www.olympiq.ca",
    image: {
      src: "/projects/olympiq-schedule-v10.webp",
      alt: "OlympIQ's schedule page, showing each competitor's assigned events and flagged time conflicts that need review",
    },
    small: { src: "/projects/small/olympiq", moves: false },
  },
];

export type Award = {
  event: string;
  result: string;
  year: string;
  link?: string;
};

// In the two groups the section's opening line names.
export const AWARDS: { group: string; awards: Award[] }[] = [
  {
    group: "Hackathons",
    awards: [
      {
        event: "Hack the North",
        result: "Best Mobile Experience (Expo)",
        year: "2026",
        link: "https://devpost.com/software/fresco-b1riws",
      },
      {
        event: "NASA Space Apps Toronto",
        result: "NRTH 2027 Startup Pass Award",
        year: "2026",
        link: "https://www.spaceappschallenge.org/2026/find-a-team/geesetronauts-ii/?tab=details",
      },
      {
        event: "Hack Canada",
        result: "Best Use of Gemini AI",
        year: "2025",
        link: "https://dorahacks.io/build/23086/milestones",
      },
    ],
  },
  {
    group: "Competitive programming",
    awards: [
      { event: "Canadian Computing Competition", result: "Senior Distinction", year: "2026, 2025, 2024" },
      { event: "DMOJ", result: "Top 2%, 300+ Points", year: "Ongoing" },
      { event: "CALICO (UC Berkeley)", result: "Bronze Brick Winner", year: "2024" },
      { event: "St. Lawrence Coding Competition", result: "1st Place Team", year: "2024" },
    ],
  },
];

// A sentence with one name in it linked, as in HERO_LINES.
export type LinkedText = { before: string; name: string; href: string; after: string };

// One of a job's points: what it is about, in a word or two that stand beside
// it, and the point itself.
export type Point = { about: string; text: string | LinkedText };

export type ExperienceEntry = {
  org: string;
  role: string;
  period: string;
  // The job in one line: it opens the job's entry and is its row in the
  // Overview.
  line: string;
  blurb?: string;
  bullets?: Point[];
  link?: string;
};

// Current jobs first, then the rest from newest to oldest.
export const EXPERIENCE: ExperienceEntry[] = [
  {
    org: "Instant Scaling",
    role: "AI Engineer",
    period: "Nov 2026 to Present",
    line: "Built a feature that predicts ad refunds with 30% less error than a flat rate.",
    blurb:
      "Performance marketing agency that runs Meta ad campaigns for direct-to-consumer brands.",
    link: "https://instantscaling.com/",
    bullets: [
      {
        about: "Prediction",
        text: "Built a prediction feature for a performance marketing company’s analytics tool. It shows media buyers how much of each ad’s sales will likely be refunded within 60 days, weeks before the real figure is in.",
      },
      {
        about: "Accuracy",
        text: "Reduced prediction error by 30% compared to expecting every ad to refund at the same rate, and found 59% of the worst ads versus 17% by chance. Tested on 300+ past ads using only the data known at the time.",
      },
      {
        about: "Training speed",
        text: "Made the machine learning model that predicts refunds from early warning signs learn up to 5.9× faster with identical results.",
      },
      {
        about: "Page speed",
        text: "Made the main page load 40× faster by using results calculated overnight instead of recomputing them on every visit.",
      },
    ],
  },
  {
    org: "UW Orbital",
    role: "Software Engineer, Ground Station",
    period: "Sep 2026 to Present",
    line: "Building the Mission Control Centre for Waterloo’s first student satellite to launch into space.",
    blurb:
      "The University of Waterloo’s satellite design team, building a 3U CubeSat to be the first satellite launched by Waterloo students. Now competing for the Canadian Space Agency’s CUBICS program.",
    bullets: [
      {
        about: "Mission control",
        text: "Developing the Mission Control Centre, the ground station web app operators use to send commands to the CubeSat and monitor the telemetry it sends back.",
      },
      {
        about: "Dashboard",
        text: "Designing and building the operator dashboard, combining satellite status, command history, telemetry, and the satellite’s latest image into one unified interface.",
      },
    ],
    link: "https://www.uworbital.org/",
  },
  {
    org: "Marble Investments",
    role: "Software Engineer",
    period: "Sep 2026 to Nov 2026",
    line: "Built a news pipeline for 194 stocks that filters out noise at 97% precision.",
    blurb:
      "Equity research firm backed by private capital, investing in the trends reshaping the world.",
    link: "https://www.marbleinvestments.ca/",
    bullets: [
      {
        about: "Pipeline",
        text: "Built a news pipeline for the firm’s stock research platform that pulls news and SEC filings for 194 stocks every 10 minutes and merges them into one feed.",
      },
      {
        about: "Noise filter",
        text: "Filtered out noise like ads and opinion pieces, reaching 93% precision on 74 hand-checked articles.",
      },
      {
        about: "LLM classifier",
        text: "Added an LLM classifier (Claude, structured outputs) that raised the precision to 97%, then cut its API cost in half with prompt caching.",
      },
      {
        about: "Themes",
        text: "Prototyped another classifier that sorts industry news into 23 investment themes, with 88% of 89 articles on topic.",
      },
    ],
  },
  {
    org: "Science Olympics Team",
    role: "Head Trainer",
    period: "Feb 2023 to Jun 2026",
    line: "Coached 4 junior teams that all placed 1st at Western University’s Science Olympics.",
    blurb:
      "Victoria Park Collegiate Institute, Toronto. A 60+ member team that competes in science events at Western University and the University of Guelph.",
    bullets: [
      {
        about: "Coaching",
        text: "Led a team of 6 trainers. All 4 junior teams I coached placed 1st at Western University’s Science Olympics.",
      },
      {
        about: "Training",
        text: "Created the first structured training program and recruited experienced competitors as trainers.",
      },
      {
        about: "Scheduling",
        text: {
          before: "Then developed ",
          name: "OlympIQ",
          href: "#olympiq",
          after: ", which is set to run scheduling and signups for the 2027 season.",
        },
      },
    ],
    link: "https://vpciscienceolympics.wixsite.com/vpci-science-olympic",
  },
  {
    org: "Kurius",
    role: "C++ Instructor",
    period: "Jul 2024 to Aug 2024",
    line: "Taught a 5-week C++ course to 11 university students.",
    blurb:
      "Nonprofit coding organization providing free courses and tools to over 2,200 members worldwide.",
    bullets: [
      {
        about: "Course",
        text: "Designed and taught a 5-week introductory C++ course to 11 university students covering syntax, data types, pointers, and functions.",
      },
      {
        about: "Final project",
        text: "Guided every student to build a working library management system with arrays and custom functions as their final project.",
      },
    ],
    link: "https://www.kurius.ca/",
  },
];

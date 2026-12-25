export interface ProjectItem {
  readonly name: string;
  readonly tag: string;
  readonly status: string;
  readonly summary: string;
  readonly details: readonly string[];
  readonly href?: string;
  readonly hrefLabel?: string;
  readonly repoPath?: string;
}

export const PROJECTS: readonly ProjectItem[] = [
  {
    name: "Chestionare Auto",
    tag: "Local-First Web App",
    status: "Live",
    summary:
      "Multilingual Romanian driving exam practice app built for offline study, daily quiz sets, and fast repeat drills.",
    details: [
      "Official question bank in Romanian, English, German, and Hungarian",
      "Interactive 3D UrsSur bear mascot rendered with Three.js",
      "Instant offline study flow with no ads or account wall",
    ],
    href: "https://test.urssur.com",
    hrefLabel: "Open test.urssur.com",
  },
  {
    name: "Vacation Planner",
    tag: "Edge Web App",
    status: "Live",
    summary:
      "Mobile-first annual leave, trip, and expense planner on SolidJS, Cloudflare Workers, and D1, with Austrian holiday workday math.",
    details: [
      "Cloudflare Workers API backed by EU-jurisdiction D1 and Access auth",
      "Annual calendar with Austrian holiday and workday allowance math",
      "Works locally without an account, with plain CSV and JSON export",
    ],
    href: "https://vacation.urssur.com",
    hrefLabel: "Open vacation.urssur.com",
  },
];

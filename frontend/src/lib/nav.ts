import { sitePaths } from "./site";

/** In-page landing sections (must match real `id` attributes). */
export const landingSections = {
  problem: "problem",
  solution: "solution",
  clubs: "clubs",
  community: "community",
  getStarted: "get-started",
} as const;

export const sectionHref = {
  problem: `/#${landingSections.problem}`,
  solution: `/#${landingSections.solution}`,
  clubs: `/#${landingSections.clubs}`,
  community: `/#${landingSections.community}`,
  getStarted: `/#${landingSections.getStarted}`,
} as const;

/** Primary header links — labels match where they actually go. */
export const headerNav = [
  { href: sectionHref.clubs, label: "Community" },
  { href: sitePaths.online, label: "Online events" },
  { href: sectionHref.problem, label: "Problem" },
  { href: sectionHref.solution, label: "Solution" },
  { href: sectionHref.getStarted, label: "How it works" },
] as const;

/** Footer link groups — only real routes / sections, no fake destinations. */
export const footerNav = [
  {
    title: "Explore",
    links: [
      { href: sectionHref.clubs, label: "Clubs & communities" },
      { href: sitePaths.online, label: "Online events" },
      { href: sectionHref.problem, label: "The problem" },
      { href: sectionHref.solution, label: "The solution" },
      { href: sectionHref.community, label: "Proof & creatives" },
      { href: sectionHref.getStarted, label: "How it works" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: sitePaths.legal, label: "Legal" },
      { href: sitePaths.clubSupport, label: "Club support" },
      { href: sitePaths.generalSupport, label: "General support" },
      { href: sitePaths.partnership, label: "Partnership" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: sitePaths.privacy, label: "Privacy Policy" },
      { href: sitePaths.terms, label: "Terms of Service" },
      { href: sitePaths.cookies, label: "Cookie Policy" },
      { href: sitePaths.acceptableUse, label: "Acceptable Use" },
      { href: sitePaths.grievance, label: "Grievance Redressal" },
    ],
  },
] as const;

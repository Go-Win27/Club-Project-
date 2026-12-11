import { SITE_DOMAIN, SITE_URL, sitePaths } from "./site";

/** Legal / compliance identity for SkillCrunch Campus (India). */
export const legalEntity = {
  productName: "SkillCrunch Campus",
  brandName: "SkillCrunch",
  domain: SITE_DOMAIN,
  siteUrl: SITE_URL,
  governingLaw: "Laws of India",
  jurisdiction: "courts in India",
  /** Update when a registered company / LLP address is finalized. */
  registeredAddress: "India",
  effectiveDate: "30 July 2026",
  lastUpdated: "13 September 2026",
  /** Bump when Terms/Privacy material terms change — used in consent UI. */
  consentVersion: "2026-09-13",
  contacts: {
    support: `support@${SITE_DOMAIN.replace(/^campus\./, "")}`,
    clubs: `clubs@${SITE_DOMAIN.replace(/^campus\./, "")}`,
    partnership: `partnership@${SITE_DOMAIN.replace(/^campus\./, "")}`,
    privacy: `privacy@${SITE_DOMAIN.replace(/^campus\./, "")}`,
    legal: `legal@${SITE_DOMAIN.replace(/^campus\./, "")}`,
    grievance: `grievance@${SITE_DOMAIN.replace(/^campus\./, "")}`,
  },
  grievanceOfficer: {
    name: "Grievance Officer",
    title: "Grievance Officer, SkillCrunch Campus",
    email: `grievance@${SITE_DOMAIN.replace(/^campus\./, "")}`,
    /** SPDI Rule 5(9) — redress within one month. */
    responseWindow: "within one (1) month of receipt",
    /** Intermediary Guidelines Rule 3(2)(a)/(b) style timelines we commit to publish. */
    acknowledgementHours: 24,
    resolutionDays: 15,
  },
  intermediaryTimelines: {
    acknowledgementHours: 24,
    resolutionDays: 15,
  },
} as const;

/** Material infrastructure / processors (update when stack changes). */
export const subProcessors = [
  {
    name: "Hosting & application infrastructure",
    purpose: "Serve the web app, APIs, and static assets",
    location: "India and/or regions used by our hosting providers",
  },
  {
    name: "Database & file storage",
    purpose: "Store account, club, event, registration, and media data",
    location: "Primary hosting region for Campus",
  },
  {
    name: "Transactional email delivery",
    purpose: "Send invites, confirmations, reminders, and certificates notices",
    location: "As configured by our email transport providers",
  },
] as const;

export const retentionGuidance = [
  {
    category: "Account profiles",
    period: "While the account is active, then deleted or anonymised on verified deletion request (subject to legal holds and backup cycles).",
  },
  {
    category: "Club & event operational data",
    period: "While the club workspace is active; event records may be retained for club history and certificate verification.",
  },
  {
    category: "Registration & attendance",
    period: "Retained for the organising club’s operational and verification needs; removable on club request or account erasure where feasible.",
  },
  {
    category: "Security & access logs",
    period: "Typically up to 12 months, or longer if needed for security investigations or legal compliance.",
  },
  {
    category: "Support & grievance correspondence",
    period: "As needed to resolve the matter and for a reasonable period thereafter for audit / legal purposes.",
  },
] as const;

/** First-party cookies / storage inventory (Cookie Policy). */
export const cookieInventory = [
  {
    name: "scc-auth (localStorage)",
    type: "Essential",
    purpose: "Keep you signed in and restore session state in the browser.",
  },
  {
    name: "scc-cookie-notice (localStorage)",
    type: "Essential / preference",
    purpose: "Remember that you acknowledged the cookie / essential-storage notice.",
  },
  {
    name: "PWA / cache (service worker)",
    type: "Essential / functional",
    purpose: "Cache shell assets for installable app behaviour when enabled.",
  },
] as const;

export const legalNav = [
  { href: sitePaths.privacy, label: "Privacy Policy" },
  { href: sitePaths.terms, label: "Terms of Service" },
  { href: sitePaths.cookies, label: "Cookie Policy" },
  { href: sitePaths.acceptableUse, label: "Acceptable Use" },
  { href: sitePaths.grievance, label: "Grievance Redressal" },
] as const;

/** Compact link set for app shells / auth footers. */
export const legalQuickLinks = [
  { href: sitePaths.privacy, label: "Privacy" },
  { href: sitePaths.terms, label: "Terms" },
  { href: sitePaths.cookies, label: "Cookies" },
  { href: sitePaths.grievance, label: "Grievance" },
] as const;

/** Public statute / guidance references cited across legal pages. */
export const legalReferences = [
  {
    title: "Information Technology Act, 2000",
    href: "https://www.indiacode.nic.in/handle/123456789/1999",
    note: "Primary Indian cyber / intermediary statute (as amended).",
  },
  {
    title: "SPDI Rules, 2011",
    href: "https://www.meity.gov.in/writereaddata/files/GSR313E_10511%281%29_0.pdf",
    note: "IT (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011 under Section 43A — privacy policy, consent, security, grievance officer.",
  },
  {
    title: "IT Intermediary Guidelines Rules, 2021",
    href: "https://www.meity.gov.in/writereaddata/files/Intermediary_Guidelines_and_Digital_Media_Ethics_Code_Rules-2021.pdf",
    note: "Due-diligence and grievance-related obligations for intermediaries.",
  },
  {
    title: "Digital Personal Data Protection Act, 2023",
    href: "https://www.meity.gov.in/static/uploads/2024/06/2bf1f0e9f04e6fb4f8fef35e82c4aa94.pdf",
    note: "India’s digital personal data protection statute; phased implementation with Rules.",
  },
] as const;

export const cookieNoticeStorageKey = "scc-cookie-notice";

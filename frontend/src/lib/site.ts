/** Production web domain for SkillCrunch Campus. */
export const SITE_DOMAIN = "campus.skillcrunch.in";

function stripSlash(url: string) {
  return url.replace(/\/$/, "");
}

/**
 * Canonical origin for SSR and metadata.
 * Local next dev → http://127.0.0.1:3002
 * Vercel production → https://campus.skillcrunch.in
 * Vercel preview → https://{deployment}.vercel.app
 * Set NEXT_PUBLIC_SITE_URL only when you need to override that.
 */
export function resolveSiteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return stripSlash(explicit);
  if (process.env.VERCEL_ENV === "production") return `https://${SITE_DOMAIN}`;
  if (process.env.VERCEL_URL) return `https://${stripSlash(process.env.VERCEL_URL)}`;
  return "http://127.0.0.1:3002";
}

export const SITE_URL = resolveSiteUrl();

/** Origin of the current page in the browser, otherwise SSR SITE_URL. */
export function siteOrigin() {
  if (typeof window !== "undefined") return window.location.origin;
  return SITE_URL;
}

function isLocalDevHost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

/** True for the web app host — never API, storage, or third-party URLs. */
function isAppOrigin(url: URL) {
  const host = url.hostname.toLowerCase();
  if (host === SITE_DOMAIN || host.endsWith(".vercel.app")) return true;

  try {
    if (url.origin === new URL(SITE_URL).origin) return true;
  } catch {
    // ignore invalid SITE_URL
  }

  if (typeof window !== "undefined" && url.origin === window.location.origin) return true;

  if (isLocalDevHost(host)) {
    const port = url.port || (url.protocol === "https:" ? "443" : "80");
    return port === "3000" || port === "3001" || port === "3002" || port === "3003";
  }

  return false;
}

/** True for mailto:, tel:, sms:, data:, etc. — not site-relative paths. */
function hasNonHttpScheme(urlOrPath: string) {
  return /^[a-z][a-z0-9+.-]*:/i.test(urlOrPath) && !/^https?:/i.test(urlOrPath);
}

/** Path + query + hash, so in-app routing stays on the host that is running. */
export function toAppPath(urlOrPath: string) {
  if (!urlOrPath) return urlOrPath;
  if (hasNonHttpScheme(urlOrPath)) return urlOrPath;
  if (urlOrPath.startsWith("/") && !urlOrPath.startsWith("//")) return urlOrPath;
  try {
    const parsed = new URL(urlOrPath);
    if (!isAppOrigin(parsed)) return urlOrPath;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return urlOrPath;
  }
}

/** Absolute URL on the origin the user is actually using. */
export function toAppUrl(urlOrPath: string) {
  const path = toAppPath(urlOrPath);
  if (/^https?:\/\//i.test(path) || hasNonHttpScheme(path)) return path;
  return `${siteOrigin()}${path.startsWith("/") ? path : `/${path}`}`;
}

export const sitePaths = {
  home: "/",
  online: "/online",
  login: "/login",
  loginStudent: "/login/student",
  loginClub: "/login/club",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  onboard: "/onboard",
  dashboard: "/dashboard",
  profile: "/dashboard/profile",
  profileSignature: "/dashboard/profile#signature",
  profileContact: "/dashboard/profile#contact",
  gallery: "/dashboard/gallery",
  members: "/dashboard/members",
  events: "/dashboard/events",
  emails: "/dashboard/emails",
  templates: "/dashboard/templates",
  certificates: "/dashboard/certificates",
  attendance: "/dashboard/attendance",
  letters: "/dashboard/letters",
  documents: "/dashboard/documents",
  me: "/me",
  join: "/join",
  claim: "/claim",
  privacy: "/privacy",
  terms: "/terms",
  cookies: "/cookies",
  acceptableUse: "/acceptable-use",
  grievance: "/grievance",
  legal: "/legal",
  support: "/support",
  clubSupport: "/support#club",
  generalSupport: "/support#general",
  partnership: "/partnership",
  monitor: "/monitor",
  opsPartnerships: "/ops/partnerships",
  superAdmin: "/super-admin",
  superAdminPartnerships: "/super-admin/partnerships",
  superAdminInvites: "/super-admin/invites",
  superAdminClubs: "/super-admin/clubs",
  superAdminUsers: "/super-admin/users",
  superAdminEmail: "/super-admin/email",
  superAdminSupport: "/super-admin/support",
  superAdminSystem: "/super-admin/system",
  club: (slug: string) => `/club/${slug}`,
  event: (slug: string) => `/e/${slug}`,
  ticket: (code: string) => `/t/${code}`,
  student: (slug: string) => `/u/${slug}`,
} as const;

/**
 * Public early-access onboard code from env (baked in at build time).
 * Must match a valid `platform_club_onboarding` row in the API DB
 * (seeded as PLATFORM_INVITE_CODE / campus-early).
 */
export function publicInviteCode() {
  return (process.env.NEXT_PUBLIC_INVITE_CODE ?? "").trim();
}

/** Path to club onboard — includes ?invite= when a code is known. */
export function onboardPath(code?: string | null) {
  const invite = (code ?? publicInviteCode()).trim();
  return invite
    ? `${sitePaths.onboard}?invite=${encodeURIComponent(invite)}`
    : sitePaths.onboard;
}

export const meTabs = ["events", "clubs", "documents", "certificates", "profile"] as const;
export type MeTab = (typeof meTabs)[number];

export function meTab(value: string | null): MeTab {
  return meTabs.includes(value as MeTab) ? (value as MeTab) : "events";
}

/** Absolute URLs for copy/share — always match the running origin. */
export const siteLinks = {
  home: () => siteOrigin(),
  login: () => `${siteOrigin()}${sitePaths.login}`,
  loginStudent: () => `${siteOrigin()}${sitePaths.loginStudent}`,
  loginClub: () => `${siteOrigin()}${sitePaths.loginClub}`,
  onboard: () => `${siteOrigin()}${sitePaths.onboard}`,
  dashboard: () => `${siteOrigin()}${sitePaths.dashboard}`,
  privacy: () => `${siteOrigin()}${sitePaths.privacy}`,
  terms: () => `${siteOrigin()}${sitePaths.terms}`,
  cookies: () => `${siteOrigin()}${sitePaths.cookies}`,
  acceptableUse: () => `${siteOrigin()}${sitePaths.acceptableUse}`,
  grievance: () => `${siteOrigin()}${sitePaths.grievance}`,
  legal: () => `${siteOrigin()}${sitePaths.legal}`,
  support: () => `${siteOrigin()}${sitePaths.support}`,
  partnership: () => `${siteOrigin()}${sitePaths.partnership}`,
  invite: (code?: string) => `${siteOrigin()}${onboardPath(code)}`,
  event: (slug: string) => `${siteOrigin()}${sitePaths.event(slug)}`,
  club: (slug: string) => `${siteOrigin()}${sitePaths.club(slug)}`,
  ticket: (code: string) => `${siteOrigin()}${sitePaths.ticket(code)}`,
  student: (slug: string) => `${siteOrigin()}${sitePaths.student(slug)}`,
} as const;

/** Short host-style labels for marketing mockups (no protocol). */
function inviteLabel() {
  const code = publicInviteCode();
  return code
    ? `${SITE_DOMAIN}/onboard?invite=${encodeURIComponent(code)}`
    : `${SITE_DOMAIN}/onboard`;
}

export const siteLabels = {
  domain: SITE_DOMAIN,
  invite: inviteLabel(),
  login: `${SITE_DOMAIN}/login`,
  loginStudent: `${SITE_DOMAIN}/login/student`,
  loginClub: `${SITE_DOMAIN}/login/club`,
  event: (slug: string) => `${SITE_DOMAIN}/e/${slug}`,
  club: (slug: string) => `${SITE_DOMAIN}/club/${slug}`,
} as const;

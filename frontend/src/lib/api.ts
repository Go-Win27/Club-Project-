import type { AccessCatalog } from "@/lib/club-access";

export type User = {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  slug?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  college_name?: string | null;
  socials?: Record<string, string | null>;
  is_profile_public?: boolean;
  status: string;
};

export type ClubPhoto = {
  id: number;
  url: string;
  alt?: string | null;
  kind?: string;
  sort_order?: number;
  event_id?: number | null;
  event?: { id: number; title: string; slug?: string; starts_at?: string | null } | null;
  taken_at?: string | null;
  created_at?: string;
};

export type Club = {
  id: number;
  name: string;
  slug: string;
  college_name?: string | null;
  description?: string | null;
  tagline?: string | null;
  contact_email?: string | null;
  website?: string | null;
  socials?: Record<string, string | null>;
  logo_url?: string | null;
  cover_url?: string | null;
  signature_url?: string | null;
  signature_name?: string | null;
  signature_title?: string | null;
  signature_mode?: "upload" | "styled" | null;
  signature_style?: string | null;
  status: string;
  is_public?: boolean;
  members_count?: number;
  events_count?: number;
  registrations_count?: number;
  completion?: { percent: number; checks: Record<string, boolean> };
  gallery?: ClubPhoto[];
  event_covers?: { id: number; url: string; alt?: string | null; kind?: string }[];
  members?: ClubMember[];
  upcoming_events?: EventItem[];
  created_at?: string;
};

export type ClubMember = {
  id: number;
  user_id: number;
  name: string;
  email: string;
  slug?: string | null;
  membership_status: string;
  title?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  is_public: boolean;
  display_order: number;
  roles: string[];
  permissions?: string[];
  access_preset?: string;
  joined_at?: string | null;
};

export type TicketType = {
  id: number;
  name: string;
  description?: string | null;
  capacity?: number | null;
  price_cents: number;
  price?: number;
  currency: string;
  is_active: boolean;
  is_free: boolean;
};

export type FormField = {
  id?: number;
  label: string;
  type: string;
  required: boolean;
  options?: string[] | null;
};

export type EventStaff = {
  id: number;
  user_id: number;
  name?: string;
  email?: string;
  role: string;
  duty?: string | null;
};

export type EventPerson = {
  id: number;
  kind: string;
  name: string;
  designation?: string | null;
  organization?: string | null;
  email?: string | null;
  socials?: Record<string, string | null> | null;
  bio?: string | null;
  photo_url?: string | null;
  session_title?: string | null;
  is_public: boolean;
  sort_order?: number;
  invited_at?: string | null;
};

export type EventPrize = {
  id: number;
  name: string;
  rank?: number | null;
  scope?: "individual" | "team" | string;
  description?: string | null;
  prize_label?: string | null;
  max_winners: number;
  winners?: { id: number; registration_id: number; name?: string; email?: string; notes?: string | null }[];
};

export type EventSponsor = {
  id: number;
  event_id?: number;
  name: string;
  tier: string;
  tier_label?: string;
  logo_url?: string | null;
  website?: string | null;
  contact_name?: string | null;
  contact_email?: string | null;
  blurb?: string | null;
  show_on_certificate: boolean;
  show_on_public: boolean;
  sort_order?: number;
};

export type EventInvite = {
  id: number;
  code: string;
  label: string;
  type: string;
  url: string;
  max_uses?: number | null;
  uses_count: number;
  expires_at?: string | null;
  is_active: boolean;
  ticket_type_id?: number | null;
  role?: string | null;
  duty?: string | null;
};

export type EventChecklist = {
  ready: boolean;
  items: { id: string; label: string; done: boolean; required: boolean }[];
};

export type EventAnalytics = {
  stats: {
    registered: number;
    confirmed: number;
    pending: number;
    waitlisted: number;
    rejected: number;
    cancelled: number;
    checked_in: number;
    certified: number;
    checkin_rate: number;
    remaining_capacity?: number | null;
    capacity?: number | null;
    emails_sent: number;
    campaigns: number;
    winners: number;
  };
  funnel: { id: string; label: string; count: number }[];
  series: { date: string; registrations: number; checkins: number }[];
  tickets: { id: number; name: string; registrations: number; confirmed: number; capacity?: number | null }[];
  colleges: { college: string; count: number }[];
};

export type EventItem = {
  id: number;
  club_id: number;
  title: string;
  slug: string;
  summary?: string | null;
  description?: string | null;
  cover_url?: string | null;
  cover_preset?: string | null;
  venue?: string | null;
  /** "Main Hall", "Online · Google Meet", or "Main Hall + Online". */
  venue_label?: string | null;
  location_type?: EventLocationType;
  is_online?: boolean;
  online_platform?: string | null;
  has_online_link?: boolean;
  join_state?: JoinState | null;
  join_opens_at?: string | null;
  join_closes_at?: string | null;
  /** Organisers only — never sent on public endpoints. */
  online_url?: string | null;
  has_recording?: boolean;
  recording_public?: boolean;
  recording_url?: string | null;
  venue_lat?: number | null;
  venue_lng?: number | null;
  geofence_radius_m?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  registration_opens_at?: string | null;
  registration_closes_at?: string | null;
  checkin_opens_at?: string | null;
  timezone?: string;
  status: string;
  is_public: boolean;
  registration_mode: string;
  allow_club_membership_request?: boolean;
  capacity?: number | null;
  waitlist_enabled: boolean;
  attendance_mode: string;
  certificates_enabled: boolean;
  certificate_trigger?: string | null;
  certificate_template_id?: number | null;
  confirmed_count?: number;
  pending_count?: number;
  checked_in_count?: number;
  registrations_count?: number;
  remaining_capacity?: number | null;
  registration_open?: boolean;
  is_live?: boolean;
  public_url?: string;
  checklist?: EventChecklist;
  club?: Club;
  ticket_types?: TicketType[];
  form_fields?: FormField[];
  staff?: EventStaff[];
  people?: EventPerson[];
  prizes?: EventPrize[];
  sponsors?: EventSponsor[];
};

export type EventLocationType = "in_person" | "online" | "hybrid";
export type JoinState = "upcoming" | "open" | "ended" | "no_link" | "cancelled";

export type TicketOnline = {
  platform?: string | null;
  join_state: JoinState | null;
  join_opens_at?: string | null;
  join_closes_at?: string | null;
  can_join: boolean;
  joined_at?: string | null;
  recording_url?: string | null;
};

export type OnlineHubEvent = {
  id: number;
  title: string;
  slug: string;
  summary?: string | null;
  cover_url?: string | null;
  cover_preset?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  location_type: EventLocationType;
  venue_label: string;
  platform?: string | null;
  join_state: JoinState | null;
  join_opens_at?: string | null;
  registration_open: boolean;
  is_public: boolean;
  public_url: string;
  recording_url?: string | null;
  my_ticket_code?: string | null;
  club?: { name: string; slug: string; logo_url?: string | null } | null;
};

export type OnlineHub = {
  live: OnlineHubEvent[];
  upcoming: OnlineHubEvent[];
  recordings: OnlineHubEvent[];
  mine: OnlineHubEvent[];
  join_lead_minutes: number;
};

export type Registration = {
  id: number;
  event_id?: number;
  ticket_type_id?: number | null;
  user_id?: number | null;
  name: string;
  email: string;
  phone?: string | null;
  college?: string | null;
  custom_answers?: Record<string, string | number | boolean | null> | null;
  requested_club_membership?: boolean;
  status: string;
  payment_status: string;
  ticket_code?: string | null;
  ticket_url?: string | null;
  claim_url?: string | null;
  qr_payload?: string | null;
  checked_in_at?: string | null;
  ticket_type?: TicketType | null;
  event?: EventItem;
  online?: TicketOnline | null;
  certificate?: {
    serial: string;
    verify_code: string;
    pdf_url?: string | null;
    issued_at?: string | null;
  } | null;
  created_at?: string;
};

export type AttendanceRecord = {
  id: number;
  registration_id?: number | null;
  name?: string | null;
  email?: string | null;
  ticket_code?: string | null;
  ticket_type?: string | null;
  source: string;
  lat?: number | null;
  lng?: number | null;
  accuracy?: number | null;
  selfie_url?: string | null;
  marked_at?: string | null;
};

export type EmailTheme = {
  group?: string | null;
  layout?: string;
  accent: string;
  eyebrow?: string;
  heading: string;
  intro: string;
  body: string;
  cta_label: string;
  cta_url: string;
  secondary_label?: string;
  secondary_url?: string;
  google_calendar_url?: string;
  show_details: boolean;
};

export type Template = {
  id: number;
  type: string;
  key?: string | null;
  name: string;
  subject?: string | null;
  body_html: string;
  theme?: EmailTheme | null;
  merge_fields?: string[] | null;
  is_default: boolean;
  updated_at?: string;
};

export type Campaign = {
  id: number;
  subject: string;
  body_html: string;
  audience: string;
  status: string;
  send_on_publish?: boolean;
  recipients?: unknown[];
  sent_at?: string | null;
  created_at?: string | null;
  stats?: { queued?: number; sent?: number; failed?: number; demo?: boolean };
  event?: { id: number; title: string } | null;
  event_id?: number | null;
};

export type Letter = {
  id: number;
  title: string;
  status: string;
  faculty_name: string;
  faculty_email: string;
  faculty_designation?: string | null;
  body_html: string;
  pdf_url?: string | null;
  event_id?: number | null;
  event_title?: string | null;
  template_id?: number | null;
  ref?: string | null;
  created_at?: string;
};

export type LetterPublicPreview = {
  title: string;
  faculty_name: string;
  faculty_designation?: string | null;
  club_name: string;
  college_name?: string | null;
  club_tagline?: string | null;
  club_logo_url?: string | null;
  club_signature_url?: string | null;
  signature_name?: string | null;
  signature_title?: string | null;
  contact_email?: string | null;
  website?: string | null;
  socials?: Record<string, string | null>;
  event_name?: string | null;
  body_html: string;
  ref?: string | null;
  date?: string | null;
  status: string;
  expired: boolean;
  processed: boolean;
};

export type ClubInvite = {
  id: number;
  code: string;
  url: string;
  label?: string | null;
  role: string;
  uses_count: number;
  max_uses?: number | null;
  is_active: boolean;
  expires_at?: string | null;
  emails_sent?: number;
};

export type AuthPayload = {
  user: User;
  club?: Club | null;
  clubs?: Club[];
  active_club_id?: number | null;
  token?: string | null;
  token_type?: string;
  roles: string[];
  permissions: string[];
};

export type DashboardData = {
  club: Club;
  stats: {
    members: number;
    events: number;
    registrations: number;
    upcoming_events: number;
    pending_approvals?: number;
    confirmed?: number;
    checked_in?: number;
    checkin_rate?: number;
    emails_sent?: number;
    letters_pending?: number;
    certificates_issued?: number;
  };
  series?: { date: string; registrations: number; checkins: number }[];
  funnel?: { id: number; title: string; status: string; registrations: number; confirmed: number; checked_in: number }[];
  activity?: {
    type: string;
    title: string;
    status: string;
    at: string;
    name?: string;
    event_id?: number | null;
    event_title?: string | null;
  }[];
  roles: string[];
  permissions: string[];
};

export type ApiSuccess<T> = {
  success: boolean;
  message?: string | null;
  data: T;
  meta?: Record<string, unknown>;
};

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api/v1";

export class ApiError extends Error {
  status: number;
  code?: string | null;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>, code?: string | null) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.code = code;
  }
}

function parseError(body: Record<string, unknown>, status: number): ApiError {
  const message =
    (typeof body.message === "string" && body.message.trim() !== "" ? body.message : null) ??
    (status === 401
      ? "Please sign in again."
      : status === 403
        ? "You don’t have access to do that."
        : status === 404
          ? "Not found."
          : status === 429
            ? ""
            : status >= 500
              ? "Server is briefly unavailable. Try again."
              : "Something went wrong");

  return new ApiError(message, status, body.errors as Record<string, string[]>, body.code as string | null);
}

/**
 * Cap parallel in-flight browser→API calls. Hostinger shared hosting collapses under storms.
 * Keep this low — higher concurrency causes more 429s, not fewer.
 */
const MAX_CONCURRENT = 3;
let activeRequests = 0;
const waitQueue: Array<() => void> = [];

/** Retry window for transient Hostinger/Vercel failures. */
const DEFAULT_RETRY_BUDGET_MS = 25_000;
/** Per-attempt ceiling — hung sockets must not pin concurrency slots forever. */
const DEFAULT_FETCH_TIMEOUT_MS = 12_000;
/** Multipart uploads (covers, gallery, avatars) need more headroom on Hostinger. */
const UPLOAD_FETCH_TIMEOUT_MS = 90_000;

function acquireSlot(signal?: AbortSignal | null): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
  }
  if (activeRequests < MAX_CONCURRENT) {
    activeRequests += 1;
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      const idx = waitQueue.indexOf(entry);
      if (idx !== -1) waitQueue.splice(idx, 1);
      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    const entry = () => {
      signal?.removeEventListener("abort", onAbort);
      activeRequests += 1;
      resolve();
    };
    waitQueue.push(entry);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function releaseSlot() {
  activeRequests = Math.max(0, activeRequests - 1);
  const next = waitQueue.shift();
  if (next) next();
}

/** Collapse identical in-flight GETs (e.g. /auth/me from shell + page). */
const inflightGets = new Map<string, Promise<unknown>>();

function sleep(ms: number, signal?: AbortSignal | null) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function retryAfterMs(response: Response | null, attempt: number) {
  if (response) {
    const header = response.headers.get("Retry-After");
    if (header) {
      const asInt = Number(header);
      if (Number.isFinite(asInt) && asInt >= 0) return Math.min(asInt * 1000, 6_000);
      const asDate = Date.parse(header);
      if (!Number.isNaN(asDate)) return Math.min(Math.max(asDate - Date.now(), 0), 6_000);
    }
  }
  return Math.min(250 * 2 ** Math.min(attempt, 4), 3_000);
}

function isTransientStatus(status: number, method: string) {
  // 429 is always safe to retry (request was rejected before side effects).
  if (status === 429 || status === 502 || status === 503 || status === 504) return true;
  if (status === 500 && (method === "GET" || method === "HEAD")) return true;
  return false;
}

function isTimeoutError(err: unknown) {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String((err as { name?: unknown }).name ?? "") : "";
  const message = "message" in err ? String((err as { message?: unknown }).message ?? "") : "";
  return name === "TimeoutError" || /timed?\s*out/i.test(message);
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const userSignal = init.signal ?? null;
  const attempt = new AbortController();
  const onUserAbort = () => attempt.abort(userSignal?.reason);
  userSignal?.addEventListener("abort", onUserAbort, { once: true });
  const timer = setTimeout(() => {
    attempt.abort(new DOMException("Request timed out", "TimeoutError"));
  }, timeoutMs);
  try {
    return await fetch(url, { ...init, signal: attempt.signal });
  } finally {
    clearTimeout(timer);
    userSignal?.removeEventListener("abort", onUserAbort);
  }
}

export async function api<T>(
  path: string,
  options: RequestInit & {
    token?: string | null;
    clubId?: number | null;
    retries?: number;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  const { token, clubId, headers, retries, timeoutMs, ...rest } = options;
  const isForm = typeof FormData !== "undefined" && rest.body instanceof FormData;
  const method = (rest.method ?? "GET").toUpperCase();
  const isIdempotent = method === "GET" || method === "HEAD";
  // GETs: a few retries. Mutations: still retry 429/502/503/504 a couple times (safe / rejected).
  // FormData uploads: do not retry — multipart bodies are not safely replayable and are slow.
  const maxRetries = retries ?? (isForm ? 0 : isIdempotent ? 5 : 2);
  const fetchTimeoutMs = timeoutMs ?? (isForm ? UPLOAD_FETCH_TIMEOUT_MS : DEFAULT_FETCH_TIMEOUT_MS);
  const signal = rest.signal ?? null;
  const getKey = isIdempotent ? `${method}:${API_URL}${path}:${token ?? ""}:${clubId ?? ""}` : null;

  if (getKey) {
    const existing = inflightGets.get(getKey);
    if (existing) return existing as Promise<T>;
  }

  const run = async (): Promise<T> => {
    let attempt = 0;
    const started = Date.now();

    while (true) {
      await acquireSlot(signal);
      let response: Response | null = null;
      let body: unknown = {};
      let networkError: unknown = null;

      try {
        try {
          response = await fetchWithTimeout(
            `${API_URL}${path}`,
            {
              ...rest,
              headers: {
                Accept: "application/json",
                ...(isForm ? {} : { "Content-Type": "application/json" }),
                "X-Client": "web",
                "X-App-Version": "0.1.0",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...(clubId ? { "X-Club-Id": String(clubId) } : {}),
                ...headers,
              },
            },
            fetchTimeoutMs,
          );
        } catch (err) {
          if (signal?.aborted || (isAbortError(err) && !isTimeoutError(err))) throw err;
          if (!isIdempotent) {
            const detail = err instanceof Error && err.message ? err.message : "network error";
            throw new ApiError(`Could not reach the server (${detail}).`, 0);
          }
          networkError = err;
        }

        if (!networkError && response) {
          if (response.headers.get("content-type")?.includes("text/csv")) {
            return response as unknown as T;
          }

          body = await response.json().catch(() => ({}));
          if (response.ok) return body as T;

          if (!isTransientStatus(response.status, method)) {
            throw parseError(body as Record<string, unknown>, response.status);
          }
        }
      } finally {
        releaseSlot();
      }

      const withinBudget = Date.now() - started < DEFAULT_RETRY_BUDGET_MS;
      const canRetryAgain = attempt < maxRetries && withinBudget;

      if (!canRetryAgain) {
        if (networkError) {
          const detail = networkError instanceof Error && networkError.message ? networkError.message : "network error";
          throw new ApiError(`Could not reach the server (${detail}).`, 0);
        }
        throw parseError(body as Record<string, unknown>, response?.status ?? 0);
      }

      // Evict so a later identical GET isn't stuck behind this retrying promise.
      if (getKey && inflightGets.get(getKey) === promise) {
        inflightGets.delete(getKey);
      }

      attempt += 1;
      await sleep(retryAfterMs(response, attempt), signal);
    }
  };

  const promise = run();
  if (getKey) {
    inflightGets.set(getKey, promise);
    void promise.finally(() => {
      if (inflightGets.get(getKey) === promise) inflightGets.delete(getKey);
    });
  }
  return promise;
}

export const authApi = {
  validateInvite: (code: string) =>
    api<ApiSuccess<{ valid: boolean; code: string; label: string; type: string; role?: string; club?: Club | null }>>(
      "/invites/validate",
      { method: "POST", body: JSON.stringify({ code }) },
    ),
  registerClub: (payload: Record<string, string>) =>
    api<ApiSuccess<AuthPayload>>("/auth/register-club", {
      method: "POST",
      body: JSON.stringify({ ...payload, client: "web", device_name: "browser" }),
    }),
  login: (payload: { email: string; password: string; login_type?: string }) =>
    api<ApiSuccess<AuthPayload>>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ ...payload, client: "web", device_name: "browser" }),
    }),
  forgotPassword: (email: string) =>
    api<ApiSuccess<null>>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (payload: { email: string; token: string; password: string; password_confirmation: string }) =>
    api<ApiSuccess<AuthPayload>>("/auth/reset-password", { method: "POST", body: JSON.stringify(payload) }),
  joinClub: (payload: Record<string, string>) =>
    api<ApiSuccess<AuthPayload>>("/auth/join-club", {
      method: "POST",
      body: JSON.stringify({ ...payload, client: "web", device_name: "browser" }),
    }),
  acceptInvite: (token: string, invite_code: string, clubId?: number) =>
    api<ApiSuccess<AuthPayload>>("/auth/accept-invite", {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify({ invite_code }),
    }),
  claimProfile: (payload: { email: string; token: string; password: string; password_confirmation: string }) =>
    api<ApiSuccess<AuthPayload>>("/auth/claim-profile", { method: "POST", body: JSON.stringify(payload) }),
  me: (token: string, clubId?: number | null) => api<ApiSuccess<AuthPayload>>("/auth/me", { method: "GET", token, clubId }),
  logout: (token: string) => api<ApiSuccess<null>>("/auth/logout", { method: "POST", token }),
  logoutAll: (token: string) => api<ApiSuccess<null>>("/auth/logout-all", { method: "POST", token }),
  switchClub: (token: string, club_id: number) =>
    api<ApiSuccess<AuthPayload>>("/auth/switch-club", {
      method: "POST",
      token,
      clubId: club_id,
      body: JSON.stringify({ club_id }),
    }),
};

export const clubsApi = {
  list: (token: string) => api<ApiSuccess<Club[]>>("/clubs", { token }),
};

export const clubApi = {
  show: (token: string, clubId: number) => api<ApiSuccess<Club>>(`/clubs/${clubId}`, { token, clubId }),
  update: (token: string, clubId: number, payload: Record<string, unknown>) =>
    api<ApiSuccess<Club>>(`/clubs/${clubId}`, { method: "PATCH", token, clubId, body: JSON.stringify(payload) }),
  dashboard: (token: string, clubId: number) =>
    api<ApiSuccess<DashboardData>>(`/clubs/${clubId}/dashboard`, { method: "GET", token, clubId }),
  uploadMedia: (
    token: string,
    clubId: number,
    file: File,
    kind: "logo" | "cover" | "signature" | "gallery" | "event_cover",
    opts?: { alt?: string; eventId?: number | null; takenAt?: string | null },
  ) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    if (opts?.alt) fd.append("alt", opts.alt);
    if (opts?.eventId != null) fd.append("event_id", String(opts.eventId));
    if (opts?.takenAt) fd.append("taken_at", opts.takenAt);
    return api<ApiSuccess<ClubPhoto & { kind: string; club?: { logo_url?: string | null; cover_url?: string | null; signature_url?: string | null } }>>(
      `/clubs/${clubId}/media`,
      {
        method: "POST",
        token,
        clubId,
        body: fd,
      },
    );
  },
  listMedia: (token: string, clubId: number, kind: "gallery" | "event_cover" = "event_cover", eventId?: number) =>
    api<ApiSuccess<ClubPhoto[]>>(
      `/clubs/${clubId}/media?kind=${kind}${eventId != null ? `&event_id=${eventId}` : ""}`,
      { token, clubId },
    ),
  updateMedia: (
    token: string,
    clubId: number,
    mediaId: number,
    payload: { alt?: string | null; event_id?: number | null; taken_at?: string | null },
  ) =>
    api<ApiSuccess<ClubPhoto>>(`/clubs/${clubId}/media/${mediaId}`, {
      method: "PATCH",
      token,
      clubId,
      body: JSON.stringify(payload),
    }),
  deleteMedia: (token: string, clubId: number, mediaId: number) =>
    api<ApiSuccess<null>>(`/clubs/${clubId}/media/${mediaId}`, { method: "DELETE", token, clubId }),
  deleteSignature: (token: string, clubId: number) =>
    api<ApiSuccess<{ signature_url: null }>>(`/clubs/${clubId}/signature`, { method: "DELETE", token, clubId }),
  members: (token: string, clubId: number) =>
    api<ApiSuccess<ClubMember[]>>(`/clubs/${clubId}/members`, { token, clubId }),
  accessCatalog: (token: string, clubId: number) =>
    api<ApiSuccess<AccessCatalog>>(`/clubs/${clubId}/access`, { token, clubId }),
  addMember: (
    token: string,
    clubId: number,
    payload: { name: string; email: string; role: string; title?: string; permissions?: string[] },
  ) =>
    api<ApiSuccess<ClubMember>>(`/clubs/${clubId}/members`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify(payload),
    }),
  updateMember: (token: string, clubId: number, memberId: number, payload: FormData | Record<string, unknown>) =>
    api<ApiSuccess<ClubMember>>(`/clubs/${clubId}/members/${memberId}`, {
      method: "POST",
      token,
      clubId,
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),
  removeMember: (token: string, clubId: number, memberId: number) =>
    api<ApiSuccess<null>>(`/clubs/${clubId}/members/${memberId}`, { method: "DELETE", token, clubId }),
  approveMember: (token: string, clubId: number, memberId: number) =>
    api<ApiSuccess<ClubMember>>(`/clubs/${clubId}/members/${memberId}/approve`, { method: "POST", token, clubId }),
  rejectMember: (token: string, clubId: number, memberId: number) =>
    api<ApiSuccess<null>>(`/clubs/${clubId}/members/${memberId}/reject`, { method: "POST", token, clubId }),
  invites: (token: string, clubId: number) =>
    api<ApiSuccess<ClubInvite[]>>(`/clubs/${clubId}/invites`, { token, clubId }),
  createInvite: (
    token: string,
    clubId: number,
    payload: { role?: string; label?: string; emails?: string[] },
  ) =>
    api<ApiSuccess<ClubInvite>>(`/clubs/${clubId}/invites`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify(payload),
    }),
  revokeInvite: (token: string, clubId: number, inviteId: number) =>
    api<ApiSuccess<ClubInvite>>(`/clubs/${clubId}/invites/${inviteId}`, {
      method: "DELETE",
      token,
      clubId,
    }),
};

export const eventApi = {
  list: (token: string, clubId: number) => api<ApiSuccess<EventItem[]>>(`/clubs/${clubId}/events`, { token, clubId }),
  create: (token: string, clubId: number, payload: Record<string, unknown> | FormData) =>
    api<ApiSuccess<EventItem>>(`/clubs/${clubId}/events`, {
      method: "POST",
      token,
      clubId,
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),
  show: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<EventItem>>(`/events/${eventId}`, { token, clubId }),
  update: (token: string, clubId: number, eventId: number, payload: Record<string, unknown> | FormData) =>
    api<ApiSuccess<EventItem>>(`/events/${eventId}`, {
      method: "POST",
      token,
      clubId,
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),
  setCover: (
    token: string,
    clubId: number,
    eventId: number,
    input: { file?: File; mediaId?: number; preset?: string; alt?: string },
  ) => {
    if (input.file) {
      const fd = new FormData();
      fd.append("cover", input.file, input.file.name || "cover.jpg");
      if (input.alt) fd.append("cover_alt", input.alt);
      return api<ApiSuccess<EventItem>>(`/events/${eventId}/cover`, {
        method: "POST",
        token,
        clubId,
        body: fd,
      });
    }
    return api<ApiSuccess<EventItem>>(`/events/${eventId}/cover`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify({
        ...(input.mediaId != null ? { cover_media_id: input.mediaId } : {}),
        ...(input.preset ? { cover_preset: input.preset } : {}),
      }),
    });
  },
  destroy: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<null>>(`/events/${eventId}`, { method: "DELETE", token, clubId }),
  publish: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<EventItem>>(`/events/${eventId}/publish`, { method: "POST", token, clubId }),
  launch: (token: string, clubId: number, eventId: number, mode: "schedule" | "live_now") =>
    api<ApiSuccess<EventItem>>(`/events/${eventId}/launch`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify({ mode }),
    }),
  unpublish: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<EventItem>>(`/events/${eventId}/unpublish`, { method: "POST", token, clubId }),
  complete: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<EventItem>>(`/events/${eventId}/complete`, { method: "POST", token, clubId }),
  cancel: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<EventItem>>(`/events/${eventId}/cancel`, { method: "POST", token, clubId }),
  analytics: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<EventAnalytics>>(`/events/${eventId}/analytics`, { token, clubId }),
  registrations: (token: string, clubId: number, eventId: number, query = "") =>
    api<ApiSuccess<{ items: Registration[]; meta: { total: number; current_page: number; last_page: number } }>>(
      `/events/${eventId}/registrations${query}`,
      { token, clubId },
    ),
  registration: (token: string, clubId: number, eventId: number, id: number) =>
    api<ApiSuccess<Registration>>(`/events/${eventId}/registrations/${id}`, { token, clubId }),
  approve: (token: string, clubId: number, eventId: number, id: number) =>
    api<ApiSuccess<Registration>>(`/events/${eventId}/registrations/${id}/approve`, { method: "POST", token, clubId }),
  reject: (token: string, clubId: number, eventId: number, id: number) =>
    api<ApiSuccess<Registration>>(`/events/${eventId}/registrations/${id}/reject`, { method: "POST", token, clubId }),
  cancelRegistration: (token: string, clubId: number, eventId: number, id: number) =>
    api<ApiSuccess<Registration>>(`/events/${eventId}/registrations/${id}/cancel`, { method: "POST", token, clubId }),
  bulkRegistrations: (token: string, clubId: number, eventId: number, payload: { action: "approve" | "reject"; ids: number[] }) =>
    api<ApiSuccess<{ updated: number }>>(`/events/${eventId}/registrations/bulk`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify(payload),
    }),
  checkIn: (token: string, clubId: number, eventId: number, ticket_code: string) =>
    api<ApiSuccess<Registration>>(`/events/${eventId}/check-in`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify({ ticket_code }),
    }),
  attendance: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<AttendanceRecord[]>>(`/events/${eventId}/attendance`, { token, clubId }),
  addStaff: (token: string, clubId: number, eventId: number, payload: { user_id: number; role: string; duty?: string }) =>
    api<ApiSuccess<unknown>>(`/events/${eventId}/staff`, { method: "POST", token, clubId, body: JSON.stringify(payload) }),
  removeStaff: (token: string, clubId: number, eventId: number, staffId: number) =>
    api<ApiSuccess<null>>(`/events/${eventId}/staff/${staffId}`, { method: "DELETE", token, clubId }),
  people: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<EventPerson[]>>(`/events/${eventId}/people`, { token, clubId }),
  savePerson: (token: string, clubId: number, eventId: number, payload: FormData | Record<string, unknown>, personId?: number) =>
    api<ApiSuccess<EventPerson>>(`/events/${eventId}/people${personId ? `/${personId}` : ""}`, {
      method: "POST",
      token,
      clubId,
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),
  destroyPerson: (token: string, clubId: number, eventId: number, personId: number) =>
    api<ApiSuccess<null>>(`/events/${eventId}/people/${personId}`, { method: "DELETE", token, clubId }),
  prizes: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<EventPrize[]>>(`/events/${eventId}/prizes`, { token, clubId }),
  savePrize: (token: string, clubId: number, eventId: number, payload: Record<string, unknown>, prizeId?: number) =>
    api<ApiSuccess<EventPrize>>(`/events/${eventId}/prizes${prizeId ? `/${prizeId}` : ""}`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify(payload),
    }),
  destroyPrize: (token: string, clubId: number, eventId: number, prizeId: number) =>
    api<ApiSuccess<null>>(`/events/${eventId}/prizes/${prizeId}`, { method: "DELETE", token, clubId }),
  assignWinner: (token: string, clubId: number, eventId: number, prizeId: number, payload: { registration_id: number; notes?: string }) =>
    api<ApiSuccess<EventPrize>>(`/events/${eventId}/prizes/${prizeId}/winners`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify(payload),
    }),
  unassignWinner: (token: string, clubId: number, eventId: number, prizeId: number, winnerId: number) =>
    api<ApiSuccess<EventPrize>>(`/events/${eventId}/prizes/${prizeId}/winners/${winnerId}`, { method: "DELETE", token, clubId }),
  exportWinners: async (token: string, clubId: number, eventId: number) => {
    const res = await fetch(`${API_URL}/events/${eventId}/prizes/export`, {
      headers: { Accept: "text/csv", Authorization: `Bearer ${token}`, "X-Club-Id": String(clubId), "X-Client": "web" },
    });
    if (!res.ok) throw new ApiError("Export failed.", res.status);
    return res.blob();
  },
  sponsors: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<EventSponsor[]>>(`/events/${eventId}/sponsors`, { token, clubId }),
  saveSponsor: (token: string, clubId: number, eventId: number, payload: FormData | Record<string, unknown>, sponsorId?: number) =>
    api<ApiSuccess<EventSponsor>>(`/events/${eventId}/sponsors${sponsorId ? `/${sponsorId}` : ""}`, {
      method: "POST",
      token,
      clubId,
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),
  destroySponsor: (token: string, clubId: number, eventId: number, sponsorId: number) =>
    api<ApiSuccess<null>>(`/events/${eventId}/sponsors/${sponsorId}`, { method: "DELETE", token, clubId }),
  invites: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<EventInvite[]>>(`/events/${eventId}/invites`, { token, clubId }),
  createEventInvite: (token: string, clubId: number, eventId: number, payload: Record<string, unknown>) =>
    api<ApiSuccess<EventInvite>>(`/events/${eventId}/invites`, { method: "POST", token, clubId, body: JSON.stringify(payload) }),
  revokeInvite: (token: string, clubId: number, eventId: number, inviteId: number) =>
    api<ApiSuccess<EventInvite>>(`/events/${eventId}/invites/${inviteId}`, { method: "DELETE", token, clubId }),
  eventCertificates: (token: string, clubId: number, eventId: number) =>
    api<ApiSuccess<IssuedCertificate[]>>(`/events/${eventId}/certificates`, { token, clubId }),
  issueCertificates: (token: string, clubId: number, eventId: number, templateId?: number) =>
    api<ApiSuccess<{ issued: number }>>(`/events/${eventId}/certificates`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify(templateId ? { template_id: templateId } : {}),
    }),
  issueCertificate: (token: string, clubId: number, eventId: number, registrationId: number, templateId?: number) =>
    api<ApiSuccess<Registration>>(`/events/${eventId}/registrations/${registrationId}/certificate`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify(templateId ? { template_id: templateId } : {}),
    }),
  exportRegistrations: async (token: string, clubId: number, eventId: number) => {
    const res = await fetch(`${API_URL}/events/${eventId}/registrations/export`, {
      headers: {
        Accept: "text/csv",
        Authorization: `Bearer ${token}`,
        "X-Club-Id": String(clubId),
        "X-Client": "web",
      },
    });
    if (!res.ok) throw new ApiError("Export failed.", res.status);
    return res.blob();
  },
};

export const publicApi = {
  clubs: (params?: { limit?: number }) => {
    const q = params?.limit ? `?limit=${params.limit}` : "";
    return api<ApiSuccess<Club[]>>(`/public/clubs${q}`);
  },
  club: (slug: string) => api<ApiSuccess<Club>>(`/public/clubs/${slug}`),
  event: (slug: string) => api<ApiSuccess<EventItem>>(`/public/events/${slug}`),
  register: (slug: string, payload: Record<string, unknown>) =>
    api<ApiSuccess<Registration>>(`/public/events/${slug}/register`, { method: "POST", body: JSON.stringify(payload) }),
  ticket: (code: string) => api<ApiSuccess<Registration>>(`/public/tickets/${code}`),
  /** Ticket code → meeting link (join window only). Marks online attendance. */
  joinOnline: (code: string) =>
    api<ApiSuccess<{ url: string; platform?: string | null; first_join: boolean }>>(
      `/public/tickets/${encodeURIComponent(code)}/join`,
      { method: "POST", retries: 1 },
    ),
  onlineEvents: (token?: string | null) => api<ApiSuccess<OnlineHub>>(`/public/online-events`, { token: token ?? undefined }),
  student: (slug: string) => api<ApiSuccess<StudentPublic>>(`/public/students/${slug}`),
  certificate: (code: string) => api<ApiSuccess<IssuedCertificate>>(`/public/certificates/${code}`),
  letterPreview: (token: string) => api<ApiSuccess<LetterPublicPreview>>(`/public/letters/${token}`),
  letterDecide: (token: string, payload: { otp: string; action: "approve" | "reject" }) =>
    api<ApiSuccess<{ status: string }>>(`/public/letters/${token}/decide`, { method: "POST", body: JSON.stringify(payload) }),
  attendanceLookup: (token: string) => api<ApiSuccess<Record<string, unknown>>>(`/public/attendance/${token}`),
  attendanceMark: (token: string, fd: FormData) =>
    api<ApiSuccess<{ id: number }>>(`/public/attendance/${token}`, { method: "POST", body: fd }),
};

export const templateApi = {
  list: (token: string, clubId: number, type?: string) =>
    api<ApiSuccess<Template[]>>(`/clubs/${clubId}/templates${type ? `?type=${type}` : ""}`, { token, clubId }),
  save: (token: string, clubId: number, payload: Partial<Template> & { type: string; name: string }) =>
    api<ApiSuccess<Template>>(`/clubs/${clubId}/templates`, { method: "POST", token, clubId, body: JSON.stringify(payload) }),
  update: (token: string, clubId: number, id: number, payload: Partial<Template>) =>
    api<ApiSuccess<Template>>(`/clubs/${clubId}/templates/${id}`, { method: "PATCH", token, clubId, body: JSON.stringify(payload) }),
  reset: (token: string, clubId: number, id: number) =>
    api<ApiSuccess<Template>>(`/clubs/${clubId}/templates/${id}/reset`, { method: "POST", token, clubId }),
  destroy: (token: string, clubId: number, id: number) =>
    api<ApiSuccess<null>>(`/clubs/${clubId}/templates/${id}`, { method: "DELETE", token, clubId }),
  preview: (
    token: string,
    clubId: number,
    payload: {
      template_id?: number | null;
      event_id?: number | null;
      subject?: string;
      body_html?: string | null;
      theme?: EmailTheme | null;
      vars?: Record<string, string>;
    },
  ) =>
    api<ApiSuccess<{ html: string; subject: string }>>(`/clubs/${clubId}/templates/preview`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify(payload),
    }),
};

export const campaignApi = {
  list: (token: string, clubId: number, eventId?: number) =>
    api<ApiSuccess<Campaign[]>>(`/clubs/${clubId}/campaigns${eventId ? `?event_id=${eventId}` : ""}`, { token, clubId }),
  create: (token: string, clubId: number, payload: Record<string, unknown>) =>
    api<ApiSuccess<Campaign>>(`/clubs/${clubId}/campaigns`, { method: "POST", token, clubId, body: JSON.stringify(payload) }),
  demo: (
    token: string,
    clubId: number,
    payload: {
      to_email: string;
      template_id?: number | null;
      event_id?: number | null;
      subject?: string;
      body_html?: string;
    },
  ) =>
    api<ApiSuccess<Campaign>>(`/clubs/${clubId}/campaigns/demo`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify(payload),
    }),
  send: (token: string, clubId: number, id: number) =>
    api<ApiSuccess<Campaign>>(`/clubs/${clubId}/campaigns/${id}/send`, { method: "POST", token, clubId }),
  destroy: (token: string, clubId: number, id: number) =>
    api<ApiSuccess<null>>(`/clubs/${clubId}/campaigns/${id}`, { method: "DELETE", token, clubId }),
};

export const letterApi = {
  list: (token: string, clubId: number) => api<ApiSuccess<Letter[]>>(`/clubs/${clubId}/letters`, { token, clubId }),
  create: (token: string, clubId: number, payload: Record<string, unknown>) =>
    api<ApiSuccess<Letter>>(`/clubs/${clubId}/letters`, { method: "POST", token, clubId, body: JSON.stringify(payload) }),
  update: (token: string, clubId: number, id: number, payload: Record<string, unknown>) =>
    api<ApiSuccess<Letter>>(`/clubs/${clubId}/letters/${id}`, {
      method: "PATCH",
      token,
      clubId,
      body: JSON.stringify(payload),
    }),
  send: (token: string, clubId: number, id: number) =>
    api<ApiSuccess<Letter>>(`/clubs/${clubId}/letters/${id}/send`, { method: "POST", token, clubId }),
};

export type IssuedCertificate = {
  id?: number;
  serial: string;
  verify_code?: string;
  verify_url: string;
  pdf_url?: string | null;
  issued_at?: string | null;
  title?: string | null;
  template_name?: string | null;
  participant_name?: string | null;
  event_name?: string | null;
  event_id?: number | null;
  event_slug?: string | null;
  club_name?: string | null;
  college_name?: string | null;
  club_logo_url?: string | null;
  sponsors?: { name: string; tier?: string; tier_label?: string; logo_url?: string | null }[];
  verified?: boolean;
  platform?: string;
};

export const certificateApi = {
  list: (token: string, clubId: number) =>
    api<ApiSuccess<IssuedCertificate[]>>(`/clubs/${clubId}/certificates`, { token, clubId }),
};

export type ProfileCertificate = {
  id: string;
  source: "platform" | "external";
  title: string;
  issuer?: string | null;
  issued_at?: string | null;
  verified: boolean;
  verify_url?: string | null;
  file_url?: string | null;
  file_kind?: "pdf" | "image" | null;
  serial?: string | null;
  event_slug?: string | null;
  club_name?: string | null;
  club_slug?: string | null;
  club_logo_url?: string | null;
  is_public?: boolean;
  credential_id?: number;
};

export type StudentPublic = {
  name: string;
  slug?: string;
  bio?: string | null;
  college_name?: string | null;
  avatar_url?: string | null;
  socials?: Record<string, string | null>;
  verified?: boolean;
  badges?: {
    event_name: string;
    event_slug?: string;
    event_cover_url?: string | null;
    club_name: string;
    club_slug?: string;
    club_logo_url?: string | null;
    date?: string;
    checked_in?: boolean;
    certificate?: { serial?: string; verify_url: string } | null;
  }[];
  clubs?: {
    club_name: string;
    club_slug?: string;
    club_logo_url?: string | null;
    title?: string | null;
    joined_at?: string | null;
  }[];
  certificates?: ProfileCertificate[];
};

export type UserProfilePayload = {
  user: User;
  public_url?: string | null;
  badges?: unknown[];
  registrations?: {
    id: number;
    event_id: number;
    event_title?: string;
    event_slug?: string;
    event_cover_url?: string;
    starts_at?: string;
    venue?: string;
    club_name?: string;
    club_slug?: string;
    ticket_type_name?: string;
    status: string;
    ticket_code?: string;
    checked_in_at?: string;
    certificate?: { serial: string; verify_url: string } | null;
  }[];
  memberships?: {
    id: number;
    club_id: number;
    club_name?: string;
    club_slug?: string;
    club_logo_url?: string;
    membership_status: string;
    title?: string;
    role?: string;
    workspace_access?: boolean;
    joined_at?: string;
  }[];
  certificates?: ProfileCertificate[];
};

export const meApi = {
  profile: (token: string) => api<ApiSuccess<UserProfilePayload>>("/me/profile", { token }),
  update: (token: string, payload: FormData | Record<string, unknown>) =>
    api<ApiSuccess<UserProfilePayload>>("/me/profile", {
      method: "POST",
      token,
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),
  addCredential: (token: string, payload: FormData) =>
    api<ApiSuccess<UserProfilePayload>>("/me/credentials", { method: "POST", token, body: payload }),
  updateCredential: (token: string, id: number, payload: FormData | Record<string, unknown>) =>
    api<ApiSuccess<UserProfilePayload>>(`/me/credentials/${id}`, {
      method: "POST",
      token,
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    }),
  deleteCredential: (token: string, id: number) =>
    api<ApiSuccess<UserProfilePayload>>(`/me/credentials/${id}`, { method: "DELETE", token }),
};

export const geoApi = {
  search: (token: string, q: string) =>
    api<ApiSuccess<{ label: string; lat: string; lng: string }[]>>(`/geo/search?q=${encodeURIComponent(q)}`, { token }),
  fromUrl: (token: string, url: string) =>
    api<ApiSuccess<{ lat: number; lng: number; label?: string }>>("/geo/from-url", {
      method: "POST",
      token,
      body: JSON.stringify({ url }),
    }),
};

export function qrImage(data: string, size = 220) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(data)}`;
}

export function isAbortError(err: unknown) {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String((err as { name?: unknown }).name ?? "") : "";
  const message = "message" in err ? String((err as { message?: unknown }).message ?? "") : "";
  return name === "AbortError" || /aborted|AbortError/i.test(message);
}

/** Hostinger/Vercel burst limits — never toast these; pages should keep prior data or retry quietly. */
export function isTransientApiError(err: unknown) {
  if (!(err instanceof ApiError)) {
    if (err && typeof err === "object" && "status" in err) {
      const status = Number((err as { status?: unknown }).status);
      return status === 429 || status === 502 || status === 503 || status === 504 || status === 0;
    }
    return false;
  }
  if (err.status === 429 || err.status === 502 || err.status === 503 || err.status === 504 || err.status === 0) {
    return true;
  }
  if (err.code === "RATE_LIMITED" || err.code === "TRANSIENT") return true;
  // Do not treat generic 500 "unavailable" copy as silent — that hides real failures
  // (e.g. registration QueryException was swallowed and looked like a dead button).
  return false;
}

export function firstError(err: unknown) {
  // Navigating away aborts in-flight fetches — never surface that as a toast.
  if (isAbortError(err)) return "";
  // Burst / shared-hosting pressure — silent. UI keeps last good data.
  if (isTransientApiError(err)) return "";
  if (err instanceof ApiError) {
    return ((err.errors ? Object.values(err.errors)[0]?.[0] : null) ?? err.message) || "Request failed.";
  }
  // Duck-type across bundler duplicates of ApiError / DOMException, etc.
  if (err && typeof err === "object" && "message" in err) {
    const message = (err as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) {
      return message;
    }
  }
  if (typeof err === "string" && err.trim()) {
    return err;
  }
  return "Something went wrong.";
}

// ── Document vault ─────────────────────────────────────────────────────────

export type VaultDocumentKind = "pdf" | "image" | "office" | "other";
export type VaultVisibility = "members" | "admins";

export type VaultDocument = {
  id: number;
  title: string;
  description?: string | null;
  original_name: string;
  mime: string;
  extension: string;
  kind: VaultDocumentKind;
  size_bytes: number;
  page_count?: number | null;
  academic_year?: string | null;
  document_date?: string | null;
  tags: string[];
  visibility: VaultVisibility;
  folder?: { id: number; name: string } | null;
  event?: { id: number; title: string } | null;
  uploaded_by?: { id: number; name: string } | null;
  created_at?: string | null;
  deleted_at?: string | null;
  purges_at?: string | null;
  can_edit: boolean;
};

export type VaultFolder = { id: number; name: string; count: number };

export type VaultMeta = {
  pagination: { page: number; last_page: number; total: number };
  folders: VaultFolder[];
  counts: { all: number; unfiled: number; trash: number };
  years: string[];
  tags: string[];
  events: { id: number; title: string; starts_at?: string | null }[];
  usage: { used_bytes: number; quota_bytes: number };
  limits: { max_upload_bytes: number; allowed_extensions: string[]; trash_days: number };
  abilities: { upload: boolean; manage: boolean };
};

export type VaultQuery = {
  folder?: string;
  trash?: boolean;
  q?: string;
  year?: string;
  event_id?: number | string;
  type?: "pdf" | "image" | "office" | "";
  tag?: string;
  page?: number;
};

export type VaultDocumentPayload = {
  title?: string;
  description?: string | null;
  folder_id?: number | null;
  event_id?: number | null;
  academic_year?: string | null;
  document_date?: string | null;
  tags?: string[];
  visibility?: VaultVisibility;
  page_count?: number | null;
};

function vaultQueryString(query: VaultQuery) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "" || value === false) continue;
    params.set(key, value === true ? "1" : String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/**
 * Multipart upload with progress (fetch has no upload progress). Not retried:
 * a half-sent body is not safely replayable, and the user can simply retry.
 */
function uploadWithProgress<T>(
  path: string,
  form: FormData,
  { token, clubId, onProgress, signal }: { token: string; clubId: number; onProgress?: (fraction: number) => void; signal?: AbortSignal },
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}${path}`);
    xhr.timeout = UPLOAD_FETCH_TIMEOUT_MS * 2;
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("X-Client", "web");
    xhr.setRequestHeader("X-App-Version", "0.1.0");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("X-Club-Id", String(clubId));

    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
      };
    }

    const fail = (message: string, status = 0) => reject(new ApiError(message, status));
    xhr.onerror = () => fail("Could not reach the server. Check your connection and try again.");
    xhr.ontimeout = () => fail("The upload took too long. Try a smaller file or a better connection.");
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    xhr.onload = () => {
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText || "{}");
      } catch {
        body = {};
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(body as T);
        return;
      }
      if (xhr.status === 413) {
        fail("This file is larger than the server accepts.", 413);
        return;
      }
      reject(parseError(body, xhr.status));
    };

    if (signal) {
      if (signal.aborted) {
        xhr.abort();
        return;
      }
      signal.addEventListener("abort", () => xhr.abort(), { once: true });
    }

    xhr.send(form);
  });
}

export const documentApi = {
  list: (token: string, clubId: number, query: VaultQuery = {}, signal?: AbortSignal) =>
    api<ApiSuccess<VaultDocument[]> & { meta: VaultMeta }>(`/clubs/${clubId}/documents${vaultQueryString(query)}`, {
      token,
      clubId,
      signal,
    }),
  upload: (
    token: string,
    clubId: number,
    file: File,
    payload: VaultDocumentPayload,
    opts: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
  ) => {
    const fd = new FormData();
    fd.append("file", file);
    for (const [key, value] of Object.entries(payload)) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) {
        value.forEach((item) => fd.append(`${key}[]`, String(item)));
      } else {
        fd.append(key, String(value));
      }
    }
    return uploadWithProgress<ApiSuccess<VaultDocument> & { meta?: { usage?: VaultMeta["usage"] } }>(
      `/clubs/${clubId}/documents`,
      fd,
      { token, clubId, ...opts },
    );
  },
  update: (token: string, clubId: number, id: number, payload: VaultDocumentPayload) =>
    api<ApiSuccess<VaultDocument>>(`/clubs/${clubId}/documents/${id}`, {
      method: "PATCH",
      token,
      clubId,
      body: JSON.stringify(payload),
    }),
  trash: (token: string, clubId: number, id: number) =>
    api<ApiSuccess<null>>(`/clubs/${clubId}/documents/${id}`, { method: "DELETE", token, clubId }),
  restore: (token: string, clubId: number, id: number) =>
    api<ApiSuccess<VaultDocument>>(`/clubs/${clubId}/documents/${id}/restore`, { method: "POST", token, clubId }),
  purge: (token: string, clubId: number, id: number) =>
    api<ApiSuccess<null>>(`/clubs/${clubId}/documents/${id}/purge`, { method: "DELETE", token, clubId }),
  link: (token: string, clubId: number, id: number) =>
    api<ApiSuccess<{ view_path: string; download_path: string; expires_at: string }>>(
      `/clubs/${clubId}/documents/${id}/link`,
      { token, clubId, retries: 1 },
    ),
  createFolder: (token: string, clubId: number, name: string) =>
    api<ApiSuccess<VaultFolder>>(`/clubs/${clubId}/document-folders`, {
      method: "POST",
      token,
      clubId,
      body: JSON.stringify({ name }),
    }),
  renameFolder: (token: string, clubId: number, id: number, name: string) =>
    api<ApiSuccess<VaultFolder>>(`/clubs/${clubId}/document-folders/${id}`, {
      method: "PATCH",
      token,
      clubId,
      body: JSON.stringify({ name }),
    }),
  deleteFolder: (token: string, clubId: number, id: number) =>
    api<ApiSuccess<null>>(`/clubs/${clubId}/document-folders/${id}`, { method: "DELETE", token, clubId }),
};

/** Absolute URL for a signed vault path returned by documentApi.link (paths are relative to /api/v1). */
export function vaultFileUrl(path: string) {
  return `${API_URL}${path}`;
}

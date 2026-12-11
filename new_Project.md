# SkillCrunch Campus: Complete Project Overview

> This file explains the whole project for any person or AI assistant reading it for the first time.
> It covers what the product does, who uses it, how the code is organised, how data flows, and how to run and deploy it.

**Contents**
1. What is this project?
2. The problem it solves
3. Features in brief
4. Who uses it
5. Tech stack
6. Repository layout
7. High-level architecture
8. API conventions
9. Data model
10. Core business logic
11. Roles and permissions
12. Frontend pages
13. Key user flows
14. Scheduled jobs
15. Running locally
16. Testing and quality
17. Deployment
18. Contact mailboxes
19. Roadmap
20. Quick orientation for an AI assistant
21. Example: one event from start to finish
22. Security and privacy
23. Project in numbers
24. Known limits and constraints
25. Glossary

---

## 1. What is this project?

**SkillCrunch Campus** is a **"Community OS" for college clubs and students**. It gives a club one place to run its whole community life:

- Create and publish **events** with public registration pages
- Handle **registrations**, approvals, waitlists and **digital QR tickets**
- **Check people in** at the door (QR scan), or let them mark **self-attendance** with location (geofence) and a selfie
- Run **online/hybrid events**, with a join link that opens only around the event time and records attendance
- Send **emails** (transactional emails and marketing campaigns) from editable templates
- Issue **certificates** (PDF) that anyone can verify by code
- Send **permission letters** to faculty, who approve or reject them with a one-time code (OTP)
- Manage **members**, roles and fine-grained permissions
- Keep a private **document vault** (folders, tags, trash) and a public **photo gallery**
- Show public **club profiles**, **student profiles** and a **club directory**

**Business model:** free for clubs and students.
**Production web app:** https://campus.skillcrunch.in
**Platform strategy:** web first (Next.js). A Flutter iOS/Android app comes later and will use the **same API**.

---

## 2. The problem it solves

College clubs usually run on a patchwork of tools: Google Forms for sign-ups, spreadsheets for attendee lists, WhatsApp groups for updates, Canva for certificates, paper or email for faculty permission letters, and shared drives for documents. This causes:

- **Lost data:** attendee lists, certificates and letters live in different places and are lost when the core team graduates.
- **Manual work:** certificates are made one by one, attendance is taken on paper, and reminder emails are sent by hand.
- **Fake attendance and certificates:** there is no easy way to prove someone attended or that a certificate is real.
- **Slow approvals:** permission letters wait for a faculty signature in person.

SkillCrunch Campus replaces this with **one platform** where the club's events, people, emails, certificates, letters and files all live together and carry over from one batch of club leaders to the next.

---

## 3. Features in brief

A short summary of every feature, grouped by area. Later sections explain how each one works.

### Club workspace
- **Invite-based onboarding:** a club signs up with an invite code and lands straight in its dashboard.
- **Multi-club support:** one person can belong to several clubs and switch between them.
- **Club profile and branding:** logo, cover, tagline, socials, and an official signature used on certificates and letters.
- **Dashboard ("command centre"):** key numbers, charts, registration funnel and recent activity at a glance.

### Members and access
- **Member invites** by link or email, plus join requests that admins approve.
- **Roles** (owner, admin, member) and **fine-grained permissions** given per member (for example "can check people in" but "cannot send emails").

### Events
- **Step-by-step event setup wizard:** details → banner → people → team → rewards → announce → preview → launch.
- **In-person, online or hybrid** events, with venue map picker or meeting link.
- **Public event page** with a shareable link and a custom registration form.
- **Ticket types** with capacity limits.
- **Speakers and guests, sponsors, prizes and winners, staff and volunteers** managed per event.
- **Publish checklist**, unpublish (only before check-in starts), complete, and cancel (registrants are told automatically).
- **Event analytics:** registration funnel, sign-ups over time, ticket types and colleges.

### Registrations and tickets
- **Auto-accept or approval mode**, with an automatic **waitlist** that promotes people when someone cancels.
- **Digital ticket** with a QR code, sent by email with a calendar (.ics) invite.
- **Bulk approve/reject** and **export** of registrations (CSV/PDF).
- **Automatic student accounts** for registrants, which they can claim later.

### Attendance
- **QR check-in** at the door using a phone camera.
- **Self-attendance** from the attendee's phone, checked by **location (geofence)** and an optional **selfie**.
- **Online attendance:** the join link unlocks only near the event time and records who joined.

### Certificates
- **PDF certificates** issued one by one, in bulk, on check-in, or automatically after the event ends.
- Five built-in designs (participation, achievement, speaker, volunteer, winner) with club logo, signature and sponsors.
- **Public verification page** where anyone can confirm a certificate is real using its code.

### Communication
- **Email template editor** with live preview and merge tags such as `{{participant_name}}`.
- **Ready-made templates:** 33 email, 11 letter and 5 certificate templates (confirmations, reminders, waitlists, thank-you notes, sponsors, budget approval and more).
- **Email campaigns** to registrants or members, sent in the background through a queue.

### Permission letters
- Write a letter from a template and send it to a faculty member.
- Faculty **approve or reject with a 6-digit OTP** from their email, with no account needed.
- The club and faculty are notified and a signed PDF is stored.

### Files and media
- **Document vault:** private folders, tags, academic year, trash with 30-day restore, storage quota per club, and secure time-limited download links.
- **Photo gallery** shown on the public club page, optionally linked to events.

### Student side
- **"My space" (`/me`):** all tickets, certificates and credentials in one place.
- **Public student profile** with achievements, which works like a mini portfolio.

### Public pages
- **Club directory** and public club profiles.
- **Online events hub:** live, upcoming and recorded sessions.
- **Partnership** and **support** request forms, plus legal pages.

### Platform administration (SkillCrunch team)
- **Super admin panel:** manage clubs, users, invites and partnership requests.
- **Shared inbox** for support@ and other mailboxes (read, reply, compose) synced over IMAP.
- **System health:** failed background jobs with a retry button.

### Technical features
- **Installable PWA:** works like an app on phones.
- **Responsive layout:** bottom navigation on mobile, icon rail on tablet, sidebar on desktop.
- **One API for web and the future mobile app.**

---

## 4. Who uses it (user types)

| User | What they do | Where in the app |
|------|--------------|------------------|
| **Club owner** | Creates the club through an invite link and has full control | `/onboard`, `/dashboard/*` |
| **Club admin** | Manages the club; same as owner except they cannot delete the club | `/dashboard/*` |
| **Club member** | Core team member. Their access depends on the permissions they are given | `/dashboard/*` (needs `workspace.access`) |
| **Student / attendee** | Registers for events, gets tickets and certificates, has a public profile | `/e/[slug]`, `/t/[code]`, `/me`, `/u/[slug]` |
| **Faculty** | Approves or rejects permission letters with an OTP (no account needed) | `/approve/[token]` |
| **Platform admin (SkillCrunch ops)** | Manages invites, clubs, users, partnerships, support inbox, email, system health | `/super-admin/*` (password-gated) |
| **Public visitor** | Browses clubs and events, verifies certificates, requests a partnership | `/`, `/club/[clubname]`, `/verify/[code]`, `/partnership` |

There is **no "college" entity in v1**. Clubs onboard directly with an invite code.

---

## 5. Tech stack

### Backend (`backend/`)
- **Laravel 12** (PHP 8.2+), API only
- **Laravel Sanctum**: Bearer-token auth (no cookies, so it works for mobile too)
- **spatie/laravel-permission** with **teams** turned on: roles and permissions are scoped **per club**
- **barryvdh/laravel-dompdf**: PDFs for certificates, letters and tickets
- **chillerlan/php-qrcode**: QR codes for tickets
- **Database:** SQLite locally, **MySQL** in production (Hostinger)
- **Queue:** `database` driver (shared hosting has no long-running worker; cron drains the queue)
- **Mail:** Hostinger SMTP (`no-reply@skillcrunch.in`) and IMAP to sync platform inboxes
- **Tests:** PHPUnit 11 (about 30 test files in `tests/Feature` and `tests/Unit`)
- **Code style:** Laravel Pint (enforced in CI and by a pre-commit hook)

### Frontend (`frontend/`)
- **Next.js 16** (App Router), **React 19**, **TypeScript 5**
- **Tailwind CSS v4**
- **Zustand** (with `persist`) for auth/session state, in `src/store/auth.ts`
- **framer-motion** for landing-page animation
- **html5-qrcode** for the QR check-in scanner
- **jsPDF** for client-side PDFs (registration export, scan-to-PDF)
- **Leaflet / react-leaflet** for venue map picking and display
- **PWA:** web manifest, icons and a lightweight service worker (`public/sw.js`), so it installs like an app

> Note for AI assistants: `frontend/AGENTS.md` warns that this Next.js version has breaking changes compared with older versions. Check the docs in `node_modules/next/dist/docs/` before writing Next.js code.

### Infrastructure
| Piece | Where |
|-------|-------|
| Web app | **Vercel** at `campus.skillcrunch.in` |
| API + file storage | **Hostinger shared hosting** at `skillcrunch.in/campus/public` |
| Database | Hostinger MySQL |
| Email | Hostinger Email (SMTP + IMAP) |
| CI/CD | GitHub Actions |

---

## 6. Repository layout

```
skillcrunch-campus-main/
├── backend/              # Laravel 12 API
│   ├── app/
│   │   ├── Enums/        # PlatformRole, Permission
│   │   ├── Http/
│   │   │   ├── Controllers/Api/           # All API controllers
│   │   │   ├── Controllers/Api/Platform/  # Super-admin (platform) controllers
│   │   │   ├── Middleware/   # ForceJsonResponse, SetPermissionsClubContext, EnsurePermission, EnsureMonitorPassword
│   │   │   ├── Requests/     # Form validation
│   │   │   └── Resources/    # Stable JSON output (ClubResource, EventResource, ...)
│   │   ├── Jobs/         # SendCampaignJob
│   │   ├── Mail/         # ~20 Mailable classes (registration, certificate, letter, invites, ...)
│   │   ├── Models/       # Eloquent models (see section 9)
│   │   ├── Services/     # Business logic (see section 10)
│   │   └── Support/      # Helpers: ApiResponse, ClubAccess, EmailHtml, MediaUrl, FrontendUrl, EventIcsInvite, ...
│   ├── config/           # Includes custom campus.php, documents.php, email_theme.php, events.php
│   ├── database/migrations, seeders, factories
│   ├── routes/api.php    # All routes, under /api/v1
│   ├── routes/console.php# Artisan commands + scheduler
│   └── tests/
├── frontend/             # Next.js web app
│   ├── src/app/          # Pages (App Router), see section 12
│   ├── src/components/   # UI grouped by feature (events, documents, emails, landing, ui, ...)
│   ├── src/lib/          # api.ts (types + client), nav, formatting, geo, PDF helpers, legal text, ...
│   ├── src/store/auth.ts # Zustand auth store
│   └── public/           # Icons, service worker
├── deploy/               # Deploy scripts (fresh-deploy, redeploy, hostinger post-deploy, mail queue fix)
├── docs/                 # API.md, ARCHITECTURE.md, DEPLOY.md, EMAIL.md
├── .github/workflows/    # ci.yml, deploy-api.yml, deploy-production.yml
├── .githooks/pre-commit  # Runs Pint before commit
├── run.sh                # One-command local dev script
├── vercel.json           # Vercel "services" config pointing at frontend/
└── README.md
```

---

## 7. High-level architecture

```
┌─────────────────┐   ┌──────────────────┐
│  Next.js Web    │   │ Flutter App      │  (future)
│  (browser/PWA)  │   │ (iOS / Android)  │
└────────┬────────┘   └────────┬─────────┘
         │  HTTPS + Bearer token
         └──────────┬──────────┘
                    ▼
         ┌──────────────────────┐
         │ Laravel API /api/v1  │
         │ Sanctum tokens       │
         │ Spatie RBAC (teams)  │
         └──────────┬───────────┘
                    ▼
         ┌──────────────────────┐
         │ MySQL  ·  SMTP/IMAP  │
         │ Local file storage   │
         └──────────────────────┘
```

In production the browser calls **same-origin `/api/v1`** on Vercel. Next.js rewrites proxy `/api/*` and `/storage/*` to Hostinger using `CAMPUS_API_ORIGIN` (see `frontend/next.config.ts`). `NEXT_PUBLIC_API_URL` can point the browser straight at Hostinger instead.

### Key design decisions
- **All business logic lives in Laravel.** Clients are thin.
- **One API for web and mobile**: Bearer tokens only, no cookie or CSRF dependency.
- **Versioned routes** (`/api/v1/...`) so the API can change without breaking apps.
- **Stable JSON envelope** on every response (see section 8).
- **Multi-tenant by club.** The `Club` is the tenant unit. The active club is sent in the `X-Club-Id` header.
- **Client headers:** `X-Client: web|ios|android`, `X-Device-Name`, `X-App-Version`. Tokens are named `{client}:{device}` so they can be revoked per device.
- **Shared-hosting friendly:** no Redis and no long-running worker. Everything is driven by a cron that runs every minute.

---

## 8. API conventions

**Base URL:** `{APP_URL}/api/v1`

**Auth header:** `Authorization: Bearer {token}`
**Club context:** `X-Club-Id: {club_id}`

**Success response**
```json
{ "success": true, "message": "Logged in successfully.", "data": {}, "meta": { "client": "web" } }
```

**Error response**
```json
{ "success": false, "message": "Validation failed.", "code": "VALIDATION_ERROR",
  "errors": { "email": ["The email field is required."] }, "data": null }
```

Common error codes: `VALIDATION_ERROR`, `UNAUTHENTICATED`, `PERMISSION_DENIED`, `INVITE_INVALID`, `CLUB_FORBIDDEN`, `HTTP_ERROR`.

### Endpoint groups (summary; the full list is in `backend/routes/api.php` and `docs/API.md`)

**Public (no login)**
- `GET /health`
- `POST /invites/validate`, `POST /auth/register-club`, `POST /auth/login`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/join-club`, `POST /auth/claim-profile`
- `GET /public/clubs`, `GET /public/clubs/{slug}`: club directory and profile
- `GET /public/events/{slug}`, `POST /public/events/{slug}/register`
- `GET /public/tickets/{code}`, `POST /public/tickets/{code}/join` (online join)
- `GET /public/online-events`: hub with live, upcoming, recordings and "mine"
- `GET /public/students/{slug}`, `GET /public/certificates/{code}` (verify)
- `GET /public/letters/{token}`, `POST /public/letters/{token}/decide` (faculty OTP)
- `GET|POST /public/attendance/{token}` (geo + selfie self-attendance)
- `POST /public/partnership-requests`, `POST /public/support-tickets`
- `GET /documents/{id}/file?expires=&signature=`: streams a vault file through a signed URL only

**Authenticated (`auth:sanctum`)**
- Auth/session: `/auth/me`, `/auth/logout`, `/auth/logout-all`, `/auth/switch-club`, `/auth/accept-invite`
- Student profile: `/me/profile`, `/me/credentials`
- Geo helpers: `/geo/search`, `/geo/from-url` (parses a maps link into coordinates)
- Clubs: `/clubs`, `/clubs/{club}`, `/clubs/{club}/dashboard`, `/clubs/{club}/media`, `/clubs/{club}/signature`
- Members and invites: `/clubs/{club}/members[...]`, `/clubs/{club}/access` (permission catalogue), `/clubs/{club}/invites`
- Events: `/clubs/{club}/events`, `/events/{event}` plus `cover`, `publish`, `launch`, `unpublish`, `complete`, `cancel`, `analytics`, `staff`
- Event sub-resources: `people` (speakers/guests), `prizes` and `winners` (CSV export), `sponsors`, `invites`
- Registrations: list, export, bulk approve/reject, approve, reject, cancel
- Operations: `check-in`, `attendance`, `certificates` (single or bulk issue)
- Communication: `/clubs/{club}/templates` (plus preview/reset), `/clubs/{club}/campaigns` (plus demo/send)
- Letters: `/clubs/{club}/letters` (create, update, send)
- Document vault: `/clubs/{club}/documents` (list, upload, edit, trash, restore, purge, signed link) and `/clubs/{club}/document-folders`

**Platform / super-admin** (header `X-Monitor-Password`, not a user token)
- `/platform/overview`, `/platform/partnership-requests` (invite/reject), `/platform/invites`, `/platform/clubs`, `/platform/users` (plus password reset), `/platform/emails`, `/platform/mailboxes` (IMAP sync, read, reply, compose), `/platform/support-tickets`, `/platform/system` (failed jobs, retry)

---

## 9. Data model (main tables)

| Table | Purpose |
|-------|---------|
| `users` | Everyone: club leaders and students. Has profile fields (slug, bio, socials, avatar, college, public flag) |
| `clubs` | Club workspace: name, slug, college, description, tagline, logo, cover, socials, public flag, **signature** (upload or styled, signer name/title) |
| `club_members` | User ↔ club membership: status (active or requested), title, bio, public flag, order |
| `invite_links` | Codes for platform onboarding (`campus-early`), member invites and event invites, with max uses and expiry |
| `roles`, `permissions`, `model_has_*` | Spatie RBAC, scoped by `club_id` (team) |
| `personal_access_tokens` | Sanctum tokens per device |
| `events` | Title, slug, description, cover, venue + lat/lng + geofence radius, start/end, registration window, check-in opening time, status, registration mode, capacity, waitlist, attendance mode, certificate settings, **location type (in_person / online / hybrid)**, online URL, recording URL |
| `ticket_types` | Ticket tiers per event (capacity, price, currency) |
| `event_form_fields` | Custom registration questions |
| `event_staff` | Staff assigned to an event (role, duty) |
| `event_people` | Speakers and guests (bio, photo, session, contact, invite status) |
| `event_prizes`, `event_winners` | Prize categories (individual or team) and winners |
| `event_sponsors` | Sponsors (tier, logo, show on certificate or public page) |
| `registrations` | One per attendee: status, ticket code, QR payload, attendance token, check-in time, custom answers |
| `attendances` | Attendance records (source: QR check-in, geo/selfie, online join), lat/lng, selfie |
| `certificates` | Issued certificate PDFs with serial number and `verify_code` |
| `templates` | Per-club email, letter and certificate templates (`key`, HTML, merge fields, theme) |
| `email_campaigns`, `email_messages` | Marketing campaigns and the log of every email sent |
| `letters`, `letter_approvals` | Permission letters; approvals store a hashed OTP, token and expiry |
| `club_media` | Logo, cover and gallery photos (optionally linked to an event) |
| `document_folders`, `club_documents` | Private document vault (soft delete / trash, tags, academic year, visibility) |
| `user_credentials` | Student-added credentials and achievements on their profile |
| `partnership_requests` | Club partnership applications from the public form |
| `support_tickets` | Support requests from the public form |
| `mailbox_messages` | Platform inbox messages synced over IMAP |
| `jobs`, `failed_jobs`, `cache`, `sessions` | Laravel framework tables |

---

## 10. Core business logic (backend services)

All of these are in `backend/app/Services/`.

| Service | What it does |
|---------|--------------|
| `ClubOnboardingService` | Registers a club from an invite code: creates the user and club and gives the `club_owner` role (team = club) |
| `MemberInviteService` / `ClubAccessService` | Member invites and per-member permission presets |
| `RegistrationService` | Event registration, capacity checks, status decisions, waitlist promotion, ticket issuing, confirmation emails, creating student accounts |
| `CheckInService` | QR check-in at the door (normalises ticket codes and checks staff permissions) |
| `AttendanceService` | Self-attendance with a time window and **geofence** (haversine distance, default radius 150 m plus GPS accuracy up to 50 m) and an optional selfie |
| `OnlineJoinService` | Returns the meeting link only during the join window (15 min before start until 30 min after end) and records attendance |
| `CertificateService` | Generates certificate PDFs with a serial and verify code. Auto-issues after an event ends when the trigger is `on_event_end` |
| `LetterService` | Faculty letters: makes the PDF, emails a 6-digit OTP (valid 7 days, stored hashed), handles approve/reject, notifies the club and faculty |
| `CampaignService` + `SendCampaignJob` | Queued marketing emails |
| `EmailRenderService` / `MergeTagService` / `DefaultTemplateService` | Template rendering with `{{merge_tags}}` and seeded default templates |
| `EventInviteService` / `EventPersonInviteService` / `EventRegistrantNotifyService` | Event invite links, speaker invites, notifying registrants (for example on cancellation) |
| `AnalyticsService` | Dashboard and event analytics (funnel, time series, ticket types, colleges) |
| `MediaService` | Image uploads (logo, cover, gallery, selfies) |
| `ClubDocumentService` | Document vault: quota, upload limits, trash retention, purge |
| `TicketPdfService` | Ticket PDFs |
| `PartnershipRequestService` | Partnership intake. Approving sends a single-use onboarding invite |
| `PasswordResetService` | Password reset and "claim profile" tokens |
| `Mail/MailboxSyncService`, `Mail/ImapClient` | Syncs platform inboxes (support@ and others) over IMAP |

### Registration status logic
- Registration mode **`approval`**: a new registration is `pending`. If the event is full it is `waitlisted` (when the waitlist is on); otherwise registration fails.
- Otherwise (auto-accept): `confirmed`. If full it is `waitlisted` or registration fails.
- Statuses: `pending`, `confirmed`, `waitlisted`, `rejected`, `cancelled`.
- Cancelling a registration **promotes the waitlist** automatically.
- Cancelling an event cancels its registrations and notifies registrants.

### Event lifecycle
`draft` → `published` (a checklist must pass) → `completed` (by hand, or automatically 1 hour after `ends_at`) or `cancelled`.
An event can only be unpublished back to draft if nobody has checked in yet.

### Certificates
Triggers: `on_checkin` or `on_event_end` (handled by the hourly scheduler). Each certificate has a public verify page at `/verify/{code}`.
Built-in certificate templates: participation, achievement, speaker, volunteer, winner.

### Email templates (default keys)
Includes: `email.registration_confirmed`, `registration_pending`, `registration_rejected`, `registration_cancelled`, `waitlist`, `waitlist_promoted`, `event_announcement`, `event_reminder`, `event_update`, `event_cancelled`, `last_call`, `certificate_issued`, `thank_you`, `feedback`, `winner`, `speaker_invite`, `volunteer_briefing`, `member_welcome`, `meeting_reminder`, `permission_request`, `letter_approved`, `letter_rejected`, sponsor emails (`sponsor_outreach`, `sponsor_announcement`, `sponsor_thank_you`), and social/story emails. There are also letter templates (for example `letter.appreciation`, `letter.budget_approval`).

**Merge tags** (used as `{{tag}}`): `participant_name`, `event_name`, `event_url`, `starts_at`, `starts_date_label`, `starts_time_label`, `venue`, `venue_clause`, `ticket_code`, `ticket_url`, `qr_url`, `attend_url`, `verify_url`, `google_calendar_url`, `club_name`, `club_logo_url`, `club_url`, `club_tagline`, `college_name`, `faculty_name`, `faculty_designation`, `letter_url`, `approve_url`, `otp`, `sponsor_name`, `sponsors_line`, and others.

Event emails can include an **.ics calendar invite** (`Support/EventIcsInvite`).

---

## 11. Roles and permissions (RBAC)

**Roles** (`app/Enums/PlatformRole.php`):

| Role | Scope | Permissions |
|------|-------|-------------|
| `platform_admin` | Global | Everything |
| `club_owner` | Per club | All club permissions |
| `club_admin` | Per club | Same as owner except `clubs.delete` |
| `club_member` | Per club | None by default. Permissions are granted one by one |
| `student` | Global | `events.view` |

**Permissions** (`app/Enums/Permission.php`), grouped the way the UI shows them (`Support/ClubAccess.php`):
- **Workspace:** `workspace.access`. Required to open the club dashboard. Without it a user only sees the student side.
- **Events:** `events.view`, `events.create`, `events.update`, `events.delete`, `events.manage_registrations`, `events.checkin`
- **Members:** `clubs.view`, `clubs.manage_members`, `members.invite`
- **Club profile:** `clubs.update`, `media.upload`, `clubs.delete`
- **Communications:** `emails.send`, `notifications.send`, `templates.manage`, `letters.view`, `letters.create`, `letters.send`
- **Operations:** `certificates.issue`, `attendance.manage`, `reports.view`
- **Documents:** `documents.manage`. Every active member can already view and upload; this permission adds full control.
- **Platform:** `platform.manage_invites`, `platform.manage_clubs`

The club context is set from the `X-Club-Id` header or from the route by the `SetPermissionsClubContext` middleware. `EnsurePermission` checks permissions per route.

---

## 12. Frontend pages (Next.js App Router, `frontend/src/app/`)

### Public / marketing
| Route | Page |
|-------|------|
| `/` | Landing page |
| `/club/[clubname]` | Public club profile (gallery, members, upcoming events) |
| `/e/[slug]` | Public event page and registration |
| `/t/[code]` | Digital ticket (QR, online join button) |
| `/u/[slug]` | Public student profile |
| `/verify/[code]` | Certificate verification |
| `/online` | Online events hub |
| `/attend/[token]` | Self-attendance (geo + selfie) |
| `/approve/[token]` | Faculty letter approval with OTP |
| `/partnership` | Partnership request form |
| `/support` | Support request form |
| `/privacy`, `/terms`, `/cookies`, `/acceptable-use`, `/grievance`, `/legal` | Legal pages |

### Auth
`/login` (chooser), `/login/club`, `/login/student`, `/onboard?invite=...` (club sign-up), `/join` (member invite), `/claim` (set password after registering for an event), `/forgot-password`, `/reset-password`

### Student
`/me`: the student's tickets, certificates, profile and credentials

### Club dashboard ("Club OS"), `/dashboard/*`
| Route | Feature |
|-------|---------|
| `/dashboard` | Command centre: stats, charts, funnel, activity |
| `/dashboard/events`, `/dashboard/events/new` | Events list and creation |
| `/dashboard/events/[id]/setup` | Step-by-step setup: details → banner → people → team → rewards → announce → preview → launch |
| `/dashboard/events/[id]/...` | `registrations` (and `[regId]`), `check-in` (QR scanner), `attendance`, `certificates`, `emails`, `invites`, `people`, `prizes`, `sponsors`, `volunteers`, `analytics`, `settings` |
| `/dashboard/members` | Members, roles, permissions, invites, join requests |
| `/dashboard/emails` | Campaigns |
| `/dashboard/templates` | Email, letter and certificate template editor with live preview |
| `/dashboard/certificates` | All issued certificates |
| `/dashboard/attendance` | Attendance overview |
| `/dashboard/letters` | Permission letters |
| `/dashboard/documents` | Document vault |
| `/dashboard/gallery` | Club photo gallery |
| `/dashboard/profile` | Club profile, branding, signature |

Layout: bottom navigation on mobile, an icon rail on tablet, a sidebar on desktop, plus a club switcher.

### Super admin (`/super-admin/*`, unlocked with the monitor password)
Overview, `clubs`, `users`, `invites`, `partnerships`, `email` (mailboxes), `support`, `system` (health, failed jobs). The older `/monitor` and `/ops/partnerships` routes redirect here.

### Frontend state and API
- `src/lib/api.ts`: TypeScript types (User, Club, EventItem, Registration, ...) and the fetch wrapper that sends the token and `X-Club-Id`
- `src/store/auth.ts`: Zustand store with token, user, active club, clubs list, roles, permissions and `hasPermission()`. Saved to localStorage.

---

## 13. Key user flows

1. **Club onboarding:** the club owner opens `/onboard?invite=campus-early`, then `POST /auth/register-club` creates the user, the club and the `club_owner` role. They go straight to the dashboard with no manual approval. (Partnership requests approved in Super Admin send a single-use invite link.)
2. **Event:** create a draft → run the setup wizard → publish → share the public link `/e/{slug}`.
3. **Registration:** a student fills in the form → status is decided (confirmed / pending / waitlisted) → a ticket with a QR code is emailed → a student account is created if needed (they can claim it later through `/claim`).
4. **Attendance:** staff scan the QR at `/dashboard/events/[id]/check-in`, **or** the student uses `/attend/{token}` (inside the window and geofence, with a selfie), **or** joins online from the ticket page.
5. **Certificates:** issued on check-in or automatically after the event ends → emailed → anyone can verify at `/verify/{code}`.
6. **Letters:** the club writes a letter from a template → it is sent to faculty with an OTP → faculty approve or reject at `/approve/{token}` → the club and faculty are notified and a PDF is stored.
7. **Members:** invite by link or email → set roles and permissions → approve membership requests.

---

## 14. Scheduled jobs (`backend/routes/console.php`)

A cron job runs `php artisan schedule:run` **every minute** on the server. It runs:

| Command | Frequency | Purpose |
|---------|-----------|---------|
| `queue:work --stop-when-empty --max-time=50` | every minute | Sends queued emails and jobs (there is no persistent worker on shared hosting) |
| `mailboxes:sync-light` | every minute | Light IMAP sync of one platform mailbox |
| `certificates:issue-due` | hourly | Auto-issues certificates for events that have ended |
| `events:complete-due` | hourly | Marks published events as completed 1 hour after they end |
| `documents:purge-trash` | daily 03:30 | Permanently deletes vault files after the trash retention period |

Manual tool: `php artisan mail:smoke [--send]` renders (and optionally sends) every transactional email as a test.

> If the cron is missing, emails stay stuck in the `jobs` table.

---

## 15. Running locally

**Requirements:** PHP 8.2+, Composer, Node 20+, npm.

```bash
./run.sh            # install deps, migrate, run checks, start both servers
./run.sh setup      # deps + env + migrate only
./run.sh check      # pint + phpunit + eslint + tsc
./run.sh start      # start servers only   (SKIP_CHECKS=1 ./run.sh start to skip checks)
./run.sh stop       # stop servers
./run.sh reset      # migrate:fresh --seed, then start
./run.sh status     # health check
```

- API: http://127.0.0.1:8001 (health check: `/api/v1/health`)
- Web: http://127.0.0.1:3002
- Default invite code: **`campus-early`**
- Local database: SQLite (`backend/database/database.sqlite`)

### Manual setup
```bash
# Backend
cd backend
cp .env.example .env
php artisan key:generate
php artisan migrate:fresh --seed
php artisan serve --host=127.0.0.1 --port=8001

# Frontend
cd frontend
cp .env.local.example .env.local
npm install
npm run dev     # http://127.0.0.1:3002
```

### Important environment variables (names only, never commit values)
**Backend `.env`:** `APP_URL`, `DB_CONNECTION` (sqlite/mysql), `DB_*`, `QUEUE_CONNECTION=database`, `MAIL_*` (Hostinger SMTP), `MAIL_IMAP_*`, `FRONTEND_URL`, `PLATFORM_INVITE_CODE`, `PARTNERSHIP_INBOX`, `SANCTUM_STATEFUL_DOMAINS`, `CORS_ALLOWED_ORIGINS`, `MONITOR_PASSWORD` (super admin), `DOCUMENTS_MAX_FILE_MB` (20), `DOCUMENTS_CLUB_QUOTA_MB` (1024), `DOCUMENTS_TRASH_DAYS` (30), `MAIL_ASSET_URL`.

**Frontend `.env.local`:** `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_INVITE_CODE`, `CAMPUS_API_ORIGIN` (for rewrites), `NEXT_PUBLIC_SITE_URL` (production only).

---

## 16. Testing and quality

- **Backend:** `php artisan test` (PHPUnit). Feature tests cover event registration, check-in integrity, member invites, letter approval emails, email templates, the club document vault, the public club directory, platform admin and more. Unit tests cover the ICS invite, maps location parsing, email HTML, the email theme, media URLs and more.
- **Backend style:** `./vendor/bin/pint` (also run by `.githooks/pre-commit` and in CI)
- **Frontend:** `npm run lint` (ESLint) and `npx tsc --noEmit`
- **CI** (`.github/workflows/ci.yml`): a backend job (PHP 8.3, Pint, PHPUnit) and a frontend job (Node 20, ESLint, tsc)

---

## 17. Deployment

| Part | How |
|------|-----|
| Frontend | Vercel Git integration (`vercel.json` points at the `frontend/` service). Domain: `campus.skillcrunch.in` |
| API | GitHub Actions rsyncs `backend/` to Hostinger over SSH, then runs `deploy/hostinger/post-deploy.sh` (composer install, migrate, cache) |
| Workflows | `ci.yml` (checks), `deploy-api.yml` (manual API deploy), `deploy-production.yml` (runs after green CI: deploys and checks health) |
| Server cron | Every minute: `php artisan schedule:run` (set up in hPanel) |
| Uploads | Vault files are in `storage/app/private/documents` (never served directly; included in backups). PHP `upload_max_filesize` ≥ 25M |
| Email | SMTP `smtp.hostinger.com:465` (SSL) as `no-reply@skillcrunch.in`. SPF/DKIM/DMARC setup is in `docs/EMAIL.md` |

Smoke tests:
```bash
curl -fsS https://skillcrunch.in/campus/public/api/v1/health
curl -fsS https://skillcrunch.in/campus/public/up
```

Full runbooks: `docs/DEPLOY.md`, `docs/EMAIL.md`, `deploy/README.md`.

---

## 18. Contact mailboxes used by the product

`support@`, `clubs@`, `partnership@`, `privacy@`, `legal@`, `grievance@` and `no-reply@`, all on `skillcrunch.in`. The legal pages read these from `frontend/src/lib/legal.ts`.

---

## 19. Roadmap

| Phase | Focus | Status |
|-------|-------|--------|
| 0 | Scaffold, RBAC, invite onboarding, dashboard shell | Done |
| 1 | Club profile, members, settings, SMTP | Done |
| 2 | Events and public registration | Done |
| 3 | Email templates, alerts, notifications | Done |
| 4 | Attendance, certificates, media/photos | Done |
| 5 | Letters, reports | Done |
| — | Extras already built: document vault, online/hybrid events, sponsors, prizes, super admin, PWA, partnership/support intake | Done |
| 6 | AI templates and banners | Planned |
| 7 | Flutter iOS/Android app on the same `/api/v1` | Planned |

Possible future additions: a `college` entity and `college_admin` / faculty roles. The RBAC design already allows this without a rewrite.

---

## 20. Quick orientation for an AI assistant

- **Where do I add an API endpoint?** In `backend/routes/api.php`, with a controller in `app/Http/Controllers/Api/`, logic in `app/Services/` and output in `app/Http/Resources/`. Return responses with `App\Support\ApiResponse`.
- **Where do I add a permission?** Add it to `app/Enums/Permission.php`, add it to the UI groups in `app/Support/ClubAccess.php`, then reseed with `RolePermissionSeeder`.
- **Where do I add a page?** In `frontend/src/app/<route>/page.tsx`. Put API types and calls in `frontend/src/lib/api.ts`, and read the session from `useAuthStore`.
- **Where do I add an email?** Create a Mailable in `app/Mail/`, add a default template in `DefaultTemplateService`, and add merge tags in `MergeTagService`.
- **Rules:** keep the JSON envelope and `/api/v1` contract stable (the mobile app depends on it). Scope everything by club. Run Pint, PHPUnit, ESLint and tsc before committing. Never commit `.env` files.

---

## 21. Example: one event from start to finish

A worked example that ties the features together. A coding club runs a workshop called "Intro to Git".

1. **Setup.** The club secretary (a member with `events.create`) creates a draft at `/dashboard/events/new` and goes through the wizard: adds the venue on the map with a 150 m geofence, uploads a banner, adds the speaker, assigns two volunteers, sets "Participation" certificates to issue on event end, and chooses **approval** mode with a 60-seat limit and a waitlist.
2. **Launch.** The publish checklist passes, the event goes live at `/e/intro-to-git`, and the club sends an `event_announcement` campaign.
3. **Registration.** 80 students register. Each one is `pending`. The secretary bulk-approves 60; the other 20 are `waitlisted`. Approved students get an email with their QR ticket (`SC-XXXXXXXX`) and a calendar invite.
4. **Changes.** 5 students cancel, so the first 5 on the waitlist are promoted automatically and get a `waitlist_promoted` email.
5. **Event day.** Volunteers scan tickets at `/dashboard/events/[id]/check-in`. Latecomers mark attendance from `/attend/{token}` on their phone, inside the geofence, with a selfie.
6. **After the event.** The hourly job issues certificates to everyone who attended and emails them. One hour after the end time, the event is marked `completed`. The club checks the analytics page and sends a `thank_you` or `feedback` email.
7. **Later.** A recruiter opens `/verify/{code}` to confirm a student's certificate is real. The student's certificate also appears on their `/me` page and public profile.

---

## 22. Security and privacy

- **Token auth:** Laravel Sanctum Bearer tokens, one per device, which can be revoked one at a time or all at once (`/auth/logout-all`).
- **Per-club data isolation:** every club request is scoped by `X-Club-Id`, and permissions are checked per route by `EnsurePermission`.
- **Hashed secrets:** passwords, password-reset tokens and letter OTPs are stored as hashes, never in plain text.
- **Letter OTPs** are 6 digits, single use, and expire after 7 days.
- **Private files:** vault documents are stored outside the public folder and served only through **temporary signed URLs**.
- **Super admin** access uses a separate monitor password, compared in constant time (`hash_equals`).
- **Ticket codes** are random (`SC-` plus 8 characters) and checked for uniqueness.
- **Attendance checks:** time window, geofence distance and optional selfie make proxy attendance harder.
- **Secrets** live only in `.env` / `.env.local`, which must never be committed.
- **Legal pages** (privacy, terms, cookies, acceptable use, grievance) are part of the product.

---

## 23. Project in numbers

Approximate counts at the time of writing:

| Item | Count |
|------|-------|
| API routes (`routes/api.php`) | ~157 |
| API controllers | 36 |
| Eloquent models | 27 |
| Service classes | 25 |
| Database migrations | 37 |
| Mailable (email) classes | 20 |
| Backend test files | 27 |
| Frontend pages (`page.tsx`) | 63 |
| Frontend components | 83 |

---

## 24. Known limits and constraints

- **Shared hosting:** there is no Redis and no always-on queue worker. Emails can take up to about a minute to go out because the cron drains the queue once a minute.
- **No app-level rate limiting:** the API rate limiter is turned off on purpose (`Limit::none()`); Hostinger's firewall handles throttling instead.
- **No payments yet:** ticket types have a price field, but there is no payment gateway.
- **No college entity in v1:** clubs are independent; college-level admins are a future addition.
- **Geofence accuracy** depends on the phone's GPS; indoor venues can give weak readings.
- **Vault storage:** default limits are 20 MB per file and 1 GB per club.
- **Mobile app** is not built yet; the web PWA is the only client today.

---

## 25. Glossary

| Term | Meaning |
|------|---------|
| **Club** | The main "tenant". All events, members, files and templates belong to a club. |
| **Club OS / dashboard** | The club's private workspace at `/dashboard`. |
| **Invite code** | A code needed to create a club (default `campus-early`) or to join one. |
| **Registration** | One person's sign-up for one event. Holds the ticket and attendance token. |
| **Ticket code** | The code (`SC-XXXXXXXX`) inside the QR on a ticket. |
| **Check-in** | Staff scanning a ticket QR at the venue. |
| **Self-attendance** | The attendee marking their own attendance with location and selfie. |
| **Geofence** | A circle around the venue (default 150 m); attendance only counts inside it. |
| **Waitlist** | The queue for a full event; people move up automatically when seats free up. |
| **Merge tag** | A placeholder like `{{event_name}}` that is filled in when an email is sent. |
| **Campaign** | A bulk email sent to many people at once. |
| **Verify code** | The code on a certificate used to check it at `/verify/{code}`. |
| **Letter / approval** | A permission letter sent to faculty, approved or rejected with an OTP. |
| **Vault** | The club's private document storage. |
| **Monitor password** | The password that unlocks the super admin panel. |
| **Envelope** | The fixed JSON shape every API response uses (`success`, `message`, `data`, ...). |
| **RBAC** | Role-based access control: roles and permissions, here scoped per club. |
| **PWA** | Progressive Web App: a website that can be installed like a phone app. |

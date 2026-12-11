---
name: Platform UI Club OS
overview: Codify SkillCrunch Campus’s existing visual language, ship an installable PWA with distinct Club OS / student / marketing shells, and complete club-management UI against APIs that already exist—so mobile feels like an app, tablet/desktop like a real operations platform, and public profiles look like a showcase.
todos:
  - id: tokens-primitives
    content: Fix design tokens (alias brand-primary/border), add safe-area CSS, build shared UI primitives
    status: completed
  - id: pwa-shell-meta
    content: Add web manifest, Apple/PWA meta, icons, viewport-fit, lightweight service worker
    status: completed
  - id: club-app-shell
    content: "Rebuild dashboard layout: mobile bottom nav, tablet icon rail, desktop sidebar, club switcher"
    status: completed
  - id: student-public-shell
    content: "Upgrade PublicChrome: student bottom tabs, public sticky CTAs, BrandMark tokens"
    status: completed
  - id: club-members-settings
    content: Complete members (roles, invites, requests, remove) and club profile (gallery delete, completion, preview)
    status: completed
  - id: events-home-ops
    content: Dashboard command center + event create sheet, ticket types, form fields, cover, staff, CSV export, delete
    status: completed
  - id: public-showcase
    content: Showcase club and student public profiles; polish event, ticket, /me with avatar upload
    status: completed
  - id: modules-auth-polish
    content: Polish emails/templates/certs/attendance/letters/auth; wire template delete, campaign send, accept-invite, logout-all
    status: completed
isProject: false
---

# Platform UI standard + Club OS completion

## What exists today

Visual language already lives in [`frontend/src/app/globals.css`](frontend/src/app/globals.css): Plus Jakarta Sans, indigo `--primary` `#3d4fb2`, pink `--accent`, canvas/surface/line tokens, `.btn-primary` / `.surface-panel` / `.field-input`. The **marketing landing** uses this well. The **product** does not.

Gaps that make it feel unfinished:

- Product pages use **undefined** Tailwind classes (`bg-brand-primary`, `border-border`, `bg-surface-secondary`) while the theme only exports `primary`, `line`, `canvas`. Login, public chrome, members tabs, and event pages are visually broken or inconsistent.
- No shared components. Every dashboard page reimplements a sticky header + form. [`frontend/src/components/`](frontend/src/components/) is marketing-only plus `PublicChrome`.
- Club dashboard is a **desktop sidebar** that stacks as a long top list on phones — not a mobile web app. No safe areas, no bottom tabs, no PWA.
- Backend is ahead of UI. Client methods already exist but are unused: `deleteMedia`, `removeMember`, `invites`, `addStaff`, `acceptInvite`. Not even in [`api.ts`](frontend/src/lib/api.ts): `switch-club`, `GET /clubs`, event delete, registration CSV export, template delete, campaign send, single-certificate issue, logout-all.

Scope: **PWA + complete existing features**. Out of scope: announcements/calendar/tasks, platform admin, push notifications, club delete (permission exists, no route).

```mermaid
flowchart LR
  subgraph surfaces [Three product surfaces]
    Marketing["Marketing site"]
    ClubOS["Club OS PWA"]
    Campus["Student and public app"]
  end
  Marketing --> Landing["/, legal, support"]
  ClubOS --> Dash["/dashboard"]
  Campus --> Me["/me, /t, /club, /e, /u"]
```

---

## 1. Lock the UI standard

**Tokens** — in [`globals.css`](frontend/src/app/globals.css) `@theme inline`, alias the broken names so existing pages stop failing, then standardize on the canonical names:

- Canonical: `primary`, `primary-soft`, `ink`, `muted`, `line`, `surface`, `canvas`, `success`, `warning`, `danger`
- Aliases: `brand-primary` → `primary`, `border` → `line`, `surface-secondary` → `canvas`

**Add safe-area + app chrome CSS**: `viewport-fit=cover`, `padding-bottom: env(safe-area-inset-bottom)`, 44px min tap targets, `overscroll-behavior: none` on app shells.

**Primitives** (new `frontend/src/components/ui/`):

- `Button`, `Card`, `Field`, `Tabs`, `Badge`, `Avatar`, `EmptyState`, `StatCard`, `ListRow`, `Skeleton`, `Toast`, `Sheet` (bottom sheet on mobile / dialog on desktop), `PageHeader`, `SegmentedControl`

Reuse existing `.btn-primary` / `.field-input` / `.surface-panel` as the CSS backbone; components wrap those classes so pages stop inventing one-off markup.

**Do not introduce shadcn.** The stack is Tailwind 4 + custom tokens; keep it that way.

---

## 2. Installable PWA

Add Next App Router PWA surface (no extra product features):

- [`frontend/src/app/manifest.ts`](frontend/src/app/manifest.ts) — name `SkillCrunch Campus`, `display: standalone`, `start_url: /me`, `theme_color: #3d4fb2`, `background_color: #f5f6fb`, shortcuts to Dashboard / My tickets
- Root [`layout.tsx`](frontend/src/app/layout.tsx) viewport: `viewportFit: "cover"`, `themeColor`, Apple web-app capable + status bar
- Icons from the existing SC mark ([`BrandMark.tsx`](frontend/src/components/BrandMark.tsx)) exported as `apple-touch-icon` / maskable PNGs under `frontend/public/`
- Lightweight service worker: network-first for API, cache-first for static assets/icons; register from a small client component. Offline = last shell, not full offline club ops.

Logged-in club owners opening the installed app should land on `/dashboard`; students on `/me`. Use `start_url` `/` plus post-login redirects that already exist.

---

## 3. Three shells, three breakpoints

### Club OS — replace [`dashboard/layout.tsx`](frontend/src/app/dashboard/layout.tsx)

| Breakpoint         | Chrome                                                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mobile (`<md`)     | Top bar (club name + avatar) + **bottom tab bar** (Home, Events, Members, More). Extra modules (Emails, Templates, Certificates, Attendance, Letters, Club profile) live in a **More sheet**. |
| Tablet (`md`–`lg`) | Compact **icon rail** (always visible) + same pages                                                                                                                                           |
| Desktop (`lg+`)    | Current full sidebar, cleaned up, with club switcher                                                                                                                                          |

Wire **club switcher** to `POST /auth/switch-club` (exists in [`AuthController`](backend/app/Http/Controllers/Api/AuthController.php); store already has `clubs[]`).

### Student / public — upgrade [`PublicChrome.tsx`](frontend/src/components/public/PublicChrome.tsx)

- Logged-out public pages: marketing-quality header (use `BrandMark`, real `primary` tokens, no emoji menu).
- Logged-in student: mobile bottom tabs — **Tickets**, **Clubs**, **Profile** (`/me` tabs become routes or hash-free sections). Sticky safe-area bar.
- Public club/event: sticky bottom CTA (Register / View events / Join).

### Marketing

Keep [`SiteHeader`](frontend/src/components/SiteHeader.tsx) / landing. Only token alignment and a “Open app” path when already logged in.

---

## 4. Complete club management (existing APIs)

These are the core club-OS screens. Backend already supports them; UI does not.

**Members** ([`dashboard/members/page.tsx`](frontend/src/app/dashboard/members/page.tsx) + [`ClubMemberController`](backend/app/Http/Controllers/Api/ClubMemberController.php))

- Active directory as `ListRow` cards (avatar, title, roles) — not a raw table on mobile
- Join-request inbox with approve/reject (already started)
- Member sheet: title, bio, role (`club_admin` / `club_member`), public toggle, avatar upload, remove
- Invite manager: list existing invites (`GET /clubs/{id}/invites`), create, copy link
- Logged-in join: wire `authApi.acceptInvite` on `/join` when a session already exists

**Club profile / settings** ([`dashboard/profile/page.tsx`](frontend/src/app/dashboard/profile/page.tsx))

- Sections: Public presence, Branding (logo/cover), Gallery (upload + **delete** via existing `deleteMedia`), Contact/socials, Visibility
- Completion checklist from `club.completion`
- “View public page” preview

**Events** ([`dashboard/events`](frontend/src/app/dashboard/events/page.tsx) + `[id]/page.tsx`)

- Create in a **Sheet** instead of an inline wall of fields
- Event home as an ops page: status, public link, cover upload, registrations, check-in, certificates, membership-request toggle, delete
- Ticket types + custom form fields (backend already nested-syncs these; UI currently uses the default "General" ticket only)
- Staff assignment (`eventApi.addStaff`)
- Registrations: search (`?q=`), CSV export (`/events/{id}/registrations/export`)

**Home** ([`dashboard/page.tsx`](frontend/src/app/dashboard/page.tsx))

- Command center: pending approvals, upcoming events, check-in rate, tappable stats, empty states with one primary action
- Funnel as cards on mobile, table on desktop

**Emails / templates / certificates / attendance / letters**

- Same `PageHeader` + `EmptyState` + list/sheet pattern
- Wire remaining endpoints: template delete, send a draft campaign (`POST .../campaigns/{id}/send`), per-registration certificate issue
- Account: logout-all-devices from the More/profile sheet

---

## 5. Public showcase profiles

Treat public pages as the product’s face.

**Club** [`/club/[clubname]`](frontend/src/app/club/[clubname]/page.tsx) — already has cover, logo, team, gallery, events from [`PublicClubController`](backend/app/Http/Controllers/Api/PublicClubController.php):

- Real hero (cover + overlapping logo), college/tagline, socials as icons
- Stats row (members, upcoming events)
- Team cards with avatars linking to `/u/{slug}` when public
- Gallery grid (lightbox on tap)
- Upcoming events as posters
- Mobile sticky CTA

**Student** [`/u/[slug]`](frontend/src/app/u/[slug]/page.tsx)

- Identity header (avatar, college, bio, socials)
- Clubs + verified event badges with certificate links
- Share-friendly layout (looks like a portfolio, not a dump)

**Event / ticket / me**

- Event: keep the richer layout in [`e/[slug]/page.tsx`](frontend/src/app/e/[slug]/page.tsx); fix tokens; sticky register bar
- Ticket [`t/[code]`](frontend/src/app/t/[code]/page.tsx): wallet-card + QR, add-to-home feel
- [`/me`](frontend/src/app/me/page.tsx): avatar upload (`meApi.update` already accepts `FormData`), public profile toggle, copy public URL

Small backend-only tweaks if public payloads are thin (no new features): include member `slug`/`avatar_url` on public club (already in `ClubMemberResource`); ensure public student payload includes clubs + badges + socials.

---

## 6. Auth screens as app screens

[`login`](frontend/src/app/login/page.tsx), onboard, join, claim: keep the split-panel on desktop; on mobile make them full-bleed app screens using `SegmentedControl` + `Field` + `Button`. Fix `brand-primary` usage as part of the token aliases.

---

## Implementation order

Work in this sequence so each step is usable:

1. Tokens + UI primitives + PWA manifest/viewport (unbreaks current UI immediately)
2. Club OS shell (bottom nav / rail / sidebar + club switcher)
3. Student/public shell + sticky CTAs
4. Members + club settings (core club management)
5. Dashboard home + events ops (staff, export, sheet create)
6. Public club + student showcase
7. Remaining modules + auth screens

Frontend-only except tiny public-resource completeness if needed. No Flutter, no new Laravel modules.

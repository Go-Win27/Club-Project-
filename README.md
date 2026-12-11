# SkillCrunch Campus

Community OS for college clubs and students — events, registrations, email automation, certificates, attendance, and more.

**Free for clubs and students.** Web first (Next.js), then Flutter iOS/Android. One Laravel API powers all clients.

**Production domain:** [campus.skillcrunch.in](https://campus.skillcrunch.in)

---

## Repository layout

```
SkillCrunch Campus/
├── backend/     # Laravel 12 API (MySQL on Hostinger, Sanctum + RBAC)
├── frontend/    # Next.js web app
└── README.md
```

Future: `mobile/` for Flutter (consumes the same `/api/v1` endpoints).

---

## Architecture (CTO view)

```
┌─────────────────┐   ┌──────────────────┐
│  Next.js Web    │   │ Flutter App      │
│  (browser)      │   │ (iOS / Android)  │
└────────┬────────┘   └────────┬─────────┘
         │  HTTPS + Bearer     │
         └──────────┬──────────┘
                    ▼
         ┌──────────────────────┐
         │  Laravel API  /api/v1 │
         │  Sanctum tokens       │
         │  Spatie RBAC (teams)  │
         └──────────┬────────────┘
                    ▼
         ┌──────────────────────┐
         │  MySQL (Hostinger)    │
         │  Hostinger SMTP       │
         └───────────────────────┘
```

### Why one API for web + mobile

- **Bearer tokens** (Sanctum) — no cookie/session dependency for Flutter
- **Versioned routes** — `/api/v1/...` so we can evolve without breaking apps
- **Stable JSON envelope** — `{ success, message, data, errors, code, meta }`
- **Club context header** — `X-Club-Id` for multi-club / future roles
- **Client headers** — `X-Client: web|ios|android`, `X-Device-Name`, `X-App-Version`
- **RBAC with Spatie teams** — permissions scoped per club; add `college`, `faculty`, etc. later without redesign

### Roles (seeded, extensible)

| Role | Scope | Purpose |
|------|--------|---------|
| `platform_admin` | Global | SkillCrunch ops |
| `club_owner` | Per club | Onboarded club creator |
| `club_admin` | Per club | Club managers |
| `club_member` | Per club | Core team |
| `student` | Future | Event attendees |

College entity is **not** required for v1 — clubs onboard directly via invite link.

---

## Phase roadmap

| Phase | Focus |
|-------|--------|
| **0 (now)** | Project scaffold, RBAC, invite onboarding, club dashboard shell |
| **1** | Club profile, members, settings, Hostinger SMTP mailer |
| **2** | Events + public registration links |
| **3** | Email templates, alerts, notifications |
| **4** | Attendance, certificates, media/photos |
| **5** | Letters (permission / college), reports |
| **6** | AI templates & banners |
| **7** | Flutter SkillCrunch Campus app (same APIs) |

---

## Local setup

### One-command (recommended)

From the repo root:

```bash
./run.sh
```

This installs dependencies, runs migrations, lint/typecheck/tests, then starts:

- API → http://127.0.0.1:8001 (`/api/v1/health`)
- Web → http://127.0.0.1:3002

Other useful commands:

```bash
./run.sh setup    # deps + env + migrate only
./run.sh check    # pint + phpunit + eslint + tsc
./run.sh start    # start servers only
./run.sh stop     # stop servers
./run.sh reset    # wipe DB (migrate:fresh --seed) then start
./run.sh status   # health check
```

Skip checks when restarting quickly: `SKIP_CHECKS=1 ./run.sh start`

### Backend (manual)

```bash
cd backend
cp .env.example .env   # if needed
php artisan key:generate
# Local default: sqlite. For MySQL set DB_CONNECTION=mysql and credentials.
php artisan migrate:fresh --seed
php artisan serve --host=127.0.0.1 --port=8001
```

API base: `http://127.0.0.1:8001/api/v1`  
Default invite code: **`campus-early`**

### Frontend (manual)

```bash
cd frontend
cp .env.local.example .env.local   # or use existing .env.local
npm install
npm run dev        # http://localhost:3002
```

### Smoke-test API

```bash
curl http://127.0.0.1:8001/api/v1/health
```
---

## Production deploy (hybrid)

| Host | Platform | Role |
|------|----------|------|
| `https://campus.skillcrunch.in` | Vercel | Next.js web app |
| `https://skillcrunch.in/campus/public` | Hostinger shared (PHP 8.2+, MySQL) | Laravel API + storage |
| `skillcrunch.in` mail | Hostinger Email | SMTP + support / legal inboxes |

- Browser calls same-origin `/api/v1`; Vercel rewrites proxy to Hostinger via `CAMPUS_API_ORIGIN`
- CI + API deploy: GitHub Actions (`.github/workflows/`)
- Frontend deploy: Vercel Git integration (root directory `frontend`)
- SMTP: `smtp.hostinger.com` as `no-reply@skillcrunch.in`

Full runbook: [docs/DEPLOY.md](./docs/DEPLOY.md) · Email / DNS: [docs/EMAIL.md](./docs/EMAIL.md)

---

## Invite onboarding (v1)

1. Share link: `https://campus.skillcrunch.in/onboard?invite=campus-early`
2. Club owner registers → user + club + `club_owner` role (team = club id)
3. Lands in dashboard — no manual approval

---

## Docs

- [API contract for Web + Flutter](./docs/API.md)
- [Architecture & RBAC](./docs/ARCHITECTURE.md)
- [Production deploy (Hostinger + Vercel)](./docs/DEPLOY.md)
- [Email & DNS (skillcrunch.in)](./docs/EMAIL.md)

## Legal (web)

Published on **https://campus.skillcrunch.in**:

| Page | Path |
|------|------|
| Privacy Policy | `/privacy` |
| Terms of Service | `/terms` |
| Cookie Policy | `/cookies` |
| Acceptable Use | `/acceptable-use` |
| Grievance Redressal | `/grievance` |

Contact emails: `privacy@skillcrunch.in`, `legal@skillcrunch.in`, `grievance@skillcrunch.in`, `support@skillcrunch.in` (plus `clubs@`, `partnership@`, `no-reply@`). Create mailboxes and DNS per [docs/EMAIL.md](./docs/EMAIL.md). Update registered address / officer name in `frontend/src/lib/legal.ts` before production launch.

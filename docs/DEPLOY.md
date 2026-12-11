# Production deploy — Hostinger API + Vercel web

Hybrid layout for **SkillCrunch Campus**:


| Host                           | Platform                    | Role                           |
| ------------------------------ | --------------------------- | ------------------------------ |
| `campus.skillcrunch.in`        | Vercel                      | Next.js frontend               |
| `skillcrunch.in/campus/public` | Hostinger shared (PHP 8.2+) | Laravel `/api/v1` + `/storage` |
| `skillcrunch.in` mail          | Hostinger Email             | SMTP + human inboxes           |


Email setup (mailboxes, SPF/DKIM/DMARC): see [EMAIL.md](./EMAIL.md).

---



## Architecture

```
Browser → https://campus.skillcrunch.in  (Vercel Next.js)
              │  rewrite /api/* and /storage/*
              ▼
         https://skillcrunch.in/campus/public  (Hostinger Laravel)
              │
              ├─ MySQL (Hostinger)
              └─ smtp.hostinger.com (no-reply@skillcrunch.in)
```

Frontend uses same-origin `/api/v1` in the browser. Vercel rewrites proxy to Hostinger via `CAMPUS_API_ORIGIN` (see [frontend/next.config.ts](../frontend/next.config.ts)).

**API origin (production):** `https://skillcrunch.in/campus/public`  
Do **not** use `api.campus.skillcrunch.in`.

---



## One-time Hostinger setup



### 1. App path + PHP

Current production layout (GitHub Actions `HOSTINGER_API_PATH`):

```
~/domains/skillcrunch.in/public_html/campus/          # full Laravel tree (rsync target)
~/domains/skillcrunch.in/public_html/campus/public/   # web-reachable API root
```

Public base URL: `https://skillcrunch.in/campus/public`

1. Set PHP version to **8.2+** for the site.
2. Ensure `Authorization` headers reach PHP (Laravel’s `public/.htaccess` already handles this).
3. **Document vault uploads:** in hPanel → PHP Configuration set `upload_max_filesize` ≥ **25M** and
   `post_max_size` ≥ **30M**. The API reports the effective limit to the app, so smaller values still
   work — members just see a lower "up to … MB" limit.
4. Vault files live in `storage/app/private/documents` (never web-served; deploys never touch
   `storage/app`). Include that folder in your Hostinger backups — it holds the clubs' only digital
   copies of their paperwork. Optional env: `DOCUMENTS_MAX_FILE_MB` (20), `DOCUMENTS_CLUB_QUOTA_MB`
   (1024), `DOCUMENTS_TRASH_DAYS` (30). The existing every-minute `schedule:run` cron purges expired trash daily.



### 2. MySQL

1. hPanel → **Databases** → MySQL → create database + user.
2. Note host (often `localhost` or `127.0.0.1`), database name, username, password.



### 3. SSH key for GitHub Actions

1. hPanel → **Advanced** → **SSH Access** → enable SSH.
2. Locally generate a deploy key (no passphrase):
  ```bash
   ssh-keygen -t ed25519 -C "github-campus-api-deploy" -f ./campus-api-deploy -N ""
  ```
3. Add **public** key to Hostinger SSH keys / `~/.ssh/authorized_keys`.
4. Store the **private** key as GitHub secret `HOSTINGER_SSH_KEY`.



### 4. First install on the server

```bash
# After first Actions deploy (or manual rsync), on the server:
cd ~/domains/skillcrunch.in/public_html/campus
cp .env.production.example .env   # if you uploaded the example; else create .env from docs
# Edit .env — never commit it
php artisan key:generate --force
# composer + migrate run via deploy/hostinger/post-deploy.sh
```

Use [backend/.env.production.example](../backend/.env.production.example) as the template. Keep `.env` **only on the server**.

### 5. Cron (required)

Hostinger shared SSH often has **no** `crontab` **binary** — create the job in **hPanel**, not over SSH.

hPanel → **Advanced** → **Cron Jobs** → every minute:

```bash
cd /home/u490498838/domains/skillcrunch.in/public_html/campus && php artisan schedule:run >> /dev/null 2>&1
```

Replace the path if your `HOSTINGER_API_PATH` differs.

Without this cron, partnership / invite / registration emails stay stuck in the `jobs` table (`QUEUE_CONNECTION=database`) and never send. The schedule also issues certificates and marks events complete.

If mail is missing after a form submit, SSH once and drain:

```bash
cd /home/u490498838/domains/skillcrunch.in/public_html/campus
php artisan queue:work --stop-when-empty --max-time=55 --tries=3
```



### 6. Smoke test

```bash
curl -fsS https://skillcrunch.in/campus/public/api/v1/health
curl -fsS https://skillcrunch.in/campus/public/up
```

Ops Super Admin (password-gated): `https://campus.skillcrunch.in/super-admin` — unlock with `MONITOR_PASSWORD` (same secret as before). Sections cover partnerships, invite codes, clubs, users, custom email, support inbox, and system health. Legacy `/monitor` and `/ops/partnerships` redirect into Super Admin. Platform APIs live under `GET/POST /api/v1/platform/*` with header `X-Monitor-Password`.

Partnership intake: public form at `https://campus.skillcrunch.in/partnership`. Approving in Super Admin sends a single-use `/onboard?invite=` email immediately (sync SMTP).

---



## One-time Vercel setup (frontend)

Repo root [vercel.json](../vercel.json) defines a single **Services** entry for `frontend/` (Laravel stays on Hostinger; Next.js still proxies `/api` + `/storage` via `CAMPUS_API_ORIGIN`).

1. [Vercel](https://vercel.com) → **Add New Project** → import this GitHub repo.
2. **Root Directory**: leave as repo root (`.`) — required with `services` in `vercel.json`.
3. Framework: **Services** (or leave auto-detect if it picks up `vercel.json`).
4. Environment variables (Production):


| Name                      | Value                                               | Visibility                                                             |
| ------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------- |
| `CAMPUS_API_ORIGIN`       | `https://skillcrunch.in/campus/public`              | config or secret — `/storage/*` rewrite fallback                       |
| `NEXT_PUBLIC_API_URL`     | `https://skillcrunch.in/campus/public/api/v1`       | **config** (not secret) — browser → Hostinger directly (skips rewrite) |
| `NEXT_PUBLIC_SITE_URL`    | `https://campus.skillcrunch.in`                     | **config** (not secret)                                                |
| `NEXT_PUBLIC_INVITE_CODE` | your production invite (e.g. `campus-early`)        | **config** — invite CTAs use `/onboard?invite=…`; must exist in API DB |

Hostinger Laravel `.env` must allow CORS from the campus site (`CORS_ALLOWED_ORIGINS` / `SANCTUM_STATEFUL_DOMAINS` include `https://campus.skillcrunch.in`). Set matching `PLATFORM_INVITE_CODE=campus-early` (optional; defaults to `campus-early`). Post-deploy seeds/activates that invite automatically.

1. Domains → add `campus.skillcrunch.in` → copy the DNS records Vercel shows.
2. At DNS host:


| Type  | Name     | Value                                           |
| ----- | -------- | ----------------------------------------------- |
| CNAME | `campus` | `cname.vercel-dns.com` (or values Vercel shows) |


1. Deploy. Confirm `https://campus.skillcrunch.in` loads and browser calls to `/api/v1/health` succeed (Network tab → same origin).

Vercel Git integration deploys the frontend on every push to the production branch. No FTP for Next.js.

---



## GitHub Actions secrets

Repo → **Settings** → **Secrets and variables** → **Actions**:


| Secret                   | Purpose                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------- |
| `HOSTINGER_SSH_HOST`     | SSH hostname (e.g. server IP)                                                           |
| `HOSTINGER_SSH_USER`     | SSH username                                                                            |
| `HOSTINGER_SSH_KEY`      | Private key PEM (full contents)                                                         |
| `HOSTINGER_SSH_PORT`     | Optional; default `22` (Hostinger shared often `65002`)                                 |
| `HOSTINGER_API_PATH`     | Absolute remote path, e.g. `/home/u123456789/domains/skillcrunch.in/public_html/campus` |
| `VERCEL_DEPLOY_HOOK_URL` | Optional; Deploy Hook if you want an explicit Vercel trigger in addition to Git         |


---



## Production flow (every PR merged to `main`)

```
PR → CI (backend + frontend)
 ↓ merge
main push → CI again
 ↓ success only
Deploy Production
 ├─ rsync backend → Hostinger
 ├─ ssh: bash post-deploy.sh   ← composer (if lock changed), migrate --force, caches
 ├─ Vercel frontend (Production Branch = main; optional deploy hook)
 └─ curl health: API + campus site + /api/v1/health proxy
```

- **No data loss:** `.env`, `storage/app`, and `storage/logs` are never rsynced/deleted; migrations are additive only.
- **Fast:** rsync checksums; Hostinger skips `composer install` when `composer.lock` is unchanged.
- **Do not** run `./deploy/fresh-deploy.sh` on the server — that script is for your laptop. On Hostinger only `post-deploy.sh` runs (automatically).

Workflows:

- `[.github/workflows/ci.yml](../.github/workflows/ci.yml)` — lint/tests on PR + push to `main`
- `[.github/workflows/deploy-production.yml](../.github/workflows/deploy-production.yml)` — after CI succeeds on `main`
- `[.github/workflows/deploy-api.yml](../.github/workflows/deploy-api.yml)` — **manual** API-only emergency deploy

Optional secret: `VERCEL_DEPLOY_HOOK_URL` (Vercel → Project → Settings → Git → Deploy Hooks).  
If unset, Vercel still deploys from Git when Production Branch is `main`.

Optional repo **Variables**: `API_PUBLIC_URL`, `FRONTEND_URL` (defaults match skillcrunch production hosts).

The `deploy` branch is for staging work; production CI/CD runs from `main` only.

Post-deploy on the server: [deploy/hostinger/post-deploy.sh](../deploy/hostinger/post-deploy.sh).

---



## One-command scripts (local / emergency)

From the repo root, after copying `deploy/.env.deploy.example` → `deploy/.env.deploy`:

```bash
./deploy/fresh-deploy.sh     # first production setup + verify (laptop only)
./deploy/redeploy.sh         # manual API rsync + post-deploy + verify
./deploy/redeploy.sh --verify-only
./deploy/redeploy.sh --via-github   # trigger Deploy Production on main
```

Details: [deploy/README.md](../deploy/README.md).

## Runbook (first production launch)

1. Confirm MySQL + app path `…/public_html/campus` + SSH deploy key.
2. Create mailboxes per [EMAIL.md](./EMAIL.md); put `MAIL_PASSWORD` in server `.env` only.
3. Fill `deploy/.env.deploy` and run `./deploy/fresh-deploy.sh` **from your laptop** (or create server `.env` manually + run `bash post-deploy.sh` over SSH).
4. Add GitHub secrets (`HOSTINGER_*`). Optional: `VERCEL_DEPLOY_HOOK_URL`.
5. Enable SSL for `skillcrunch.in`; confirm API health URL above.
6. Add cron for `schedule:run` (script / docs print the exact line).
7. Vercel: Production Branch = `main`, set `CAMPUS_API_ORIGIN=https://skillcrunch.in/campus/public`, attach `campus.skillcrunch.in`.
8. Merge any PR to `main` — CI then Deploy Production should go green. Or verify:
  - `https://skillcrunch.in/campus/public/api/v1/health`
  - `https://campus.skillcrunch.in`
  - `https://campus.skillcrunch.in/api/v1/health` (same-origin rewrite)
9. Seed production data if needed (`php artisan db:seed` only when intentional).

---



## Troubleshooting


| Symptom                     | Check                                                                                                      |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 500 on API / many tabs fail | Hostinger shared MySQL connection limits under burst load — see “Multiple API errors” below                |
| 401 / CORS                  | `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`, `SANCTUM_STATEFUL_DOMAINS` include `https://campus.skillcrunch.in` |
| `/api` 404 on campus domain | Vercel env `CAMPUS_API_ORIGIN=https://skillcrunch.in/campus/public`; redeploy frontend                     |
| Mail not sending            | Mailbox `no-reply@` exists; `MAIL_*` in `.env`; see [EMAIL.md](./EMAIL.md)                                 |
| Jobs stuck                  | Cron running? `QUEUE_CONNECTION=database`; schedule includes queue drain                                   |
| Deploy fails SSH            | Key auth, correct `HOSTINGER_API_PATH`, PHP/composer on PATH over SSH                                      |




### Multiple API errors only on Hostinger (works locally)

Local `artisan serve` has almost no MySQL connection cap. Hostinger shared hosting does. Club OS / Super Admin fire many `/api/v1` calls at once (via Vercel rewrite → PHP → MySQL). When the plan’s connection limit is hit, Laravel returns `QueryException` / 500 (“Server is briefly unavailable”).

**Required Hostinger** `.env` **(on the server — not in git):**


| Variable                   | Production value                       | Why                                       |
| -------------------------- | -------------------------------------- | ----------------------------------------- |
| `APP_URL`                  | `https://skillcrunch.in/campus/public` | Correct asset / URL generation            |
| `FRONTEND_URL`             | `https://campus.skillcrunch.in`        | CORS / redirects                          |
| `CORS_ALLOWED_ORIGINS`     | `https://campus.skillcrunch.in,...`    | Browser preflight                         |
| `SANCTUM_STATEFUL_DOMAINS` | `campus.skillcrunch.in,...`            | Cookie domains if used                    |
| `CACHE_STORE`              | `file`                                 | Avoid extra MySQL hits for cache/throttle |
| `SESSION_DRIVER`           | `file`                                 | Avoid a MySQL round-trip on every request |
| `APP_DEBUG`                | `false`                                | Never expose stack traces                 |


After changing `.env` on the server:

```bash
cd ~/domains/skillcrunch.in/public_html/campus
php artisan config:cache
php artisan route:cache
```

**Vercel (frontend) must have:** `CAMPUS_API_ORIGIN=https://skillcrunch.in/campus/public`, `NEXT_PUBLIC_API_URL=https://skillcrunch.in/campus/public/api/v1` (direct API — faster than same-origin `/api/v1` rewrite).

**hPanel checklist:** PHP **8.2+**, SSL on `skillcrunch.in`, cron for `schedule:run` (see above). There is no separate “enable API” switch — failures under load are almost always MySQL connections / missing env, not a Hostinger API toggle.

App-side mitigations (shipped in code): API throttle removed, browser concurrency capped with an unlimited wait queue, identical GETs deduped, transient 429/5xx retries with backoff (slot released while waiting), dashboard/event analytics use grouped SQL, Club OS paints from cached session without waiting on `/auth/me`, and production browser API should call Hostinger directly (`NEXT_PUBLIC_API_URL=…/api/v1`).

---



## Security notes

- Never commit `.env` or mailbox passwords.
- `APP_DEBUG=false` in production.
- Prefer deploy key limited to the app path.
- Rotate `MAIL_PASSWORD` / `APP_KEY` only with a coordinated outage plan.
- Keep Laravel `.env` outside direct public listing; only `public/` should be web-served when possible.


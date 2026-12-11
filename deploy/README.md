# Deploy helpers

## Automatic production flow (preferred)

```
PR opened → CI (lint/tests)
     ↓
PR merged into main
     ↓
CI runs on main
     ↓ (only if CI succeeds)
Deploy Production workflow
     ├─ Backend: rsync → Hostinger → post-deploy.sh
     │            (composer if lock changed, migrate --force, caches)
     ├─ Frontend: Vercel (Git production branch = main)
     │            + optional VERCEL_DEPLOY_HOOK_URL
     └─ Verify: API + site + /api/v1/health via campus domain
```

You do **not** need to SSH and run scripts after every merge. Composer / migrate / cache always run on the **server** inside `post-deploy.sh`.

## Scripts (run from repo root — local / emergency)

| Script | When |
| --- | --- |
| [`fresh-deploy.sh`](./fresh-deploy.sh) | **First** production setup only |
| [`redeploy.sh`](./redeploy.sh) | Manual API redeploy from your Mac |
| [`hostinger/post-deploy.sh`](./hostinger/post-deploy.sh) | Runs **on Hostinger** after every backend upload |

```bash
cp deploy/.env.deploy.example deploy/.env.deploy   # once
chmod +x deploy/fresh-deploy.sh deploy/redeploy.sh

./deploy/fresh-deploy.sh              # first time only
./deploy/redeploy.sh                  # manual API sync + verify
./deploy/redeploy.sh --verify-only
./deploy/redeploy.sh --via-github     # trigger Deploy Production workflow
```

## Config

`deploy/.env.deploy` (gitignored). See [`.env.deploy.example`](./.env.deploy.example).

## GitHub secrets / vars

| Name | Required | Purpose |
| --- | --- | --- |
| `HOSTINGER_SSH_*` + `HOSTINGER_API_PATH` | yes | API rsync |
| `VERCEL_DEPLOY_HOOK_URL` | optional | Explicit Vercel prod redeploy (Git integration is enough if Production Branch = `main`) |
| Variable `API_PUBLIC_URL` | optional | default `https://skillcrunch.in/campus/public` |
| Variable `FRONTEND_URL` | optional | default `https://campus.skillcrunch.in` |

## Data safety

- `.env` never uploaded or deleted
- `storage/app` + `storage/logs` preserved (uploads, deploy state, logs)
- `migrate --force` only (no `migrate:fresh` / `db:wipe`)
- Composer skipped when `composer.lock` hash unchanged

## Hostinger notes

- Document root = Laravel `public/`. See [docs/DEPLOY.md](../docs/DEPLOY.md).
- Cron every minute: `cd …/campus && php artisan schedule:run >> /dev/null 2>&1`

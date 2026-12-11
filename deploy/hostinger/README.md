# Hostinger deploy helpers

`post-deploy.sh` runs **on the server** after every backend rsync (GitHub Actions Deploy Production, or local `./deploy/redeploy.sh`).

It handles the slow work:

- `composer install` (skipped when `composer.lock` unchanged)
- `php artisan migrate --force` (additive only — never wipes data)
- config / route / view caches

Normal merges to `main` trigger this automatically. See [../README.md](../README.md) and [../../docs/DEPLOY.md](../../docs/DEPLOY.md).

## Cron

```bash
cd /home/USER/domains/skillcrunch.in/public_html/campus && php artisan schedule:run >> /dev/null 2>&1
```

## public/.htaccess

Laravel ships Authorization / X-XSRF-Token passthrough and front-controller rewrite. Prefer SSL force in hPanel when available.

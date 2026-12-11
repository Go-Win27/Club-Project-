#!/usr/bin/env bash
# Runs ON Hostinger after each backend rsync (GitHub Actions or ./deploy/redeploy.sh).
# Heavy work stays here: composer, migrate, caches.
#
# Safety:
#   - Never wipes DB (no migrate:fresh / db:wipe)
#   - Never overwrites .env
#   - Never deletes storage/app or storage/logs (rsync excludes them)
#
# Usage:
#   cd ~/domains/.../campus && bash ./post-deploy.sh

set -euo pipefail

APP="${1:-.}"
cd "$APP"

if [[ ! -f artisan ]]; then
  echo "artisan not found in $(pwd). Pass the Laravel root as \$1." >&2
  exit 1
fi

echo "==> post-deploy in $(pwd)"
START="$(date +%s)"

if [[ ! -f .env ]]; then
  echo "Missing .env — create it once from .env.production.example. Deploy will not invent secrets." >&2
  exit 1
fi

# Refuse destructive artisan invocations if someone edits this script later.
assert_safe() {
  if grep -Eiq 'migrate:fresh|migrate:refresh|db:wipe|schema:wipe' <<<"$*"; then
    echo "Refusing destructive command: $*" >&2
    exit 1
  fi
}

mkdir -p storage/framework/{cache,sessions,views} storage/logs bootstrap/cache storage/app/.deploy
chmod -R ug+rwx storage bootstrap/cache || true

if ! command -v composer >/dev/null 2>&1; then
  echo "composer not found on PATH" >&2
  exit 1
fi

# --- Composer (skip when lock unchanged — biggest time save) ---
LOCK_FILE="composer.lock"
STATE_FILE="storage/app/.deploy/composer.lock.sha"
if [[ ! -f "$LOCK_FILE" ]]; then
  echo "composer.lock missing" >&2
  exit 1
fi

if command -v sha256sum >/dev/null 2>&1; then
  LOCK_HASH="$(sha256sum "$LOCK_FILE" | awk '{print $1}')"
else
  LOCK_HASH="$(shasum -a 256 "$LOCK_FILE" | awk '{print $1}')"
fi

NEED_COMPOSER=1
if [[ -f vendor/autoload.php && -f "$STATE_FILE" && "$(cat "$STATE_FILE")" == "$LOCK_HASH" ]]; then
  NEED_COMPOSER=0
  echo "==> composer install skipped (composer.lock unchanged)"
fi

if [[ "$NEED_COMPOSER" -eq 1 ]]; then
  echo "==> composer install (no-dev, optimized)"
  COMPOSER_ALLOW_SUPERUSER=1 composer install \
    --no-dev \
    --prefer-dist \
    --optimize-autoloader \
    --no-interaction \
    --no-progress \
    --no-ansi
  printf '%s\n' "$LOCK_HASH" >"$STATE_FILE"
fi

# First boot only: generate APP_KEY if blank.
if ! grep -qE '^APP_KEY=base64:' .env 2>/dev/null; then
  echo "==> generating APP_KEY"
  php artisan key:generate --force
fi

# --- Schema: additive migrations only (preserves all data) ---
echo "==> migrate --force (additive only; no data wipe)"
assert_safe "migrate --force"
php artisan down --retry=30 --secret=deploying 2>/dev/null || true
MIGRATE_OK=0
if php artisan migrate --force --no-interaction; then
  MIGRATE_OK=1
fi
php artisan up 2>/dev/null || true
if [[ "$MIGRATE_OK" -ne 1 ]]; then
  echo "migrate failed — site brought back up; fix migrations and redeploy" >&2
  exit 1
fi

php artisan storage:link --force 2>/dev/null || php artisan storage:link || true

# Idempotent: ensures PLATFORM_INVITE_CODE / campus-early exists (does not wipe data).
echo "==> seed platform invite (InviteLinkSeeder)"
php artisan db:seed --class=InviteLinkSeeder --force --no-interaction

# Flush caches so stale route/config artifacts cannot linger after deploy.
echo "==> clearing application + route cache"
php artisan cache:clear 2>/dev/null || true
php artisan route:clear 2>/dev/null || true
php artisan config:clear 2>/dev/null || true

echo "==> caching config / routes / views"
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan event:cache 2>/dev/null || true

# Clear any stale bootstrap files that could point at old code paths
php artisan optimize 2>/dev/null || true

ELAPSED="$(( $(date +%s) - START ))"
echo "==> post-deploy complete (${ELAPSED}s)"

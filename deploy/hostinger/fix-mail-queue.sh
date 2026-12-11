#!/usr/bin/env bash
# One-shot: ensure mail-related env, install schedule cron, drain queued mail.
# Run ON the Hostinger Laravel root (directory that contains artisan).
set -euo pipefail

APP="${1:-.}"
cd "$APP"

if [[ ! -f artisan || ! -f .env ]]; then
  echo "Need artisan + .env in $(pwd)" >&2
  exit 1
fi

add_env_if_missing() {
  local key="$1"
  local value="$2"
  if ! grep -qE "^${key}=" .env; then
    printf '%s=%s\n' "$key" "$value" >> .env
    echo "added ${key}"
  fi
}

add_env_if_missing PARTNERSHIP_INBOX partnership@skillcrunch.in
add_env_if_missing PLATFORM_INVITE_CODE campus-early
add_env_if_missing MONITOR_PASSWORD 092003

php artisan config:clear
php artisan config:cache

CRON_CMD="* * * * * cd $(pwd) && php artisan schedule:run >> /dev/null 2>&1"
if command -v crontab >/dev/null 2>&1; then
  EXISTING="$(crontab -l 2>/dev/null || true)"
  if echo "$EXISTING" | grep -Fq "artisan schedule:run"; then
    echo "cron already present"
  else
    {
      echo "$EXISTING"
      echo "$CRON_CMD"
    } | sed '/^$/d' | crontab -
    echo "cron installed"
  fi
  echo "=== crontab ==="
  crontab -l
else
  echo "WARNING: crontab binary not available on this host."
  echo "Add this in hPanel → Advanced → Cron Jobs (every minute):"
  echo "  $CRON_CMD"
fi

echo "=== pending jobs before ==="
php -r 'require "vendor/autoload.php"; $app=require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); foreach (DB::table("jobs")->orderBy("id")->get() as $row) { $p=json_decode($row->payload,true); echo $row->id." | ".($p["displayName"]??"?").PHP_EOL; } echo "jobs=".DB::table("jobs")->count().PHP_EOL;'

echo "=== draining queue ==="
php artisan queue:work --stop-when-empty --max-time=55 --tries=3 -v

echo "=== after ==="
php -r 'require "vendor/autoload.php"; $app=require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); echo "jobs=".DB::table("jobs")->count().PHP_EOL; echo "failed=".DB::table("failed_jobs")->count().PHP_EOL;'

echo "=== smtp raw test ==="
php -r 'require "vendor/autoload.php"; $app=require "bootstrap/app.php"; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap(); try { Illuminate\Support\Facades\Mail::raw("Campus SMTP OK at ".now()->toIso8601String(), function ($m) { $m->to("honritesh@gmail.com")->subject("SkillCrunch Campus SMTP test"); }); echo "SMTP_TEST_SENT".PHP_EOL; } catch (Throwable $e) { echo "SMTP_TEST_FAIL: ".$e->getMessage().PHP_EOL; exit(1); }'

echo "=== done ==="

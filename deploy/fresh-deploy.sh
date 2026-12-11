#!/usr/bin/env bash
# First-time / fresh production setup for SkillCrunch Campus
# (Hostinger Laravel API + Vercel Next.js).
#
# Usage (from repo root):
#   cp deploy/.env.deploy.example deploy/.env.deploy   # once
#   # edit deploy/.env.deploy
#   ./deploy/fresh-deploy.sh
#
# Options:
#   --skip-rsync     Only ensure env / print checklists / verify (no upload)
#   --verify-only    Health checks only
#   --with-vercel    Also run `vercel --prod` if CLI is installed

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$SCRIPT_DIR/lib.sh"

SKIP_RSYNC=0
VERIFY_ONLY=0
WITH_VERCEL=0

for arg in "$@"; do
  case "$arg" in
    --skip-rsync) SKIP_RSYNC=1 ;;
    --verify-only) VERIFY_ONLY=1 ;;
    --with-vercel) WITH_VERCEL=1 ;;
    -h|--help)
      sed -n '2,16p' "$0"
      exit 0
      ;;
    *)
      die "Unknown option: $arg"
      ;;
  esac
done

cd "$REPO_ROOT"
load_deploy_env

if [[ "$VERIFY_ONLY" -eq 1 ]]; then
  verify_connection
  exit $?
fi

echo
echo "SkillCrunch Campus — FRESH DEPLOY"
echo "API:      $API_PUBLIC_URL"
echo "Frontend: $FRONTEND_URL"
echo

cat <<'EOF'
Before continuing, confirm once:
  [ ] MySQL database + user created in hPanel
  [ ] SSH key authorized on Hostinger
  [ ] deploy/.env.deploy filled
  [ ] Vercel project exists (or you will create it after API is up)
  [ ] Mailbox no-reply@ + partnership@ ready (see docs/EMAIL.md)
EOF
echo
read -r -p "Type YES to continue: " confirm
[[ "$confirm" == "YES" ]] || die "Aborted"

require_ssh_config

if [[ "$SKIP_RSYNC" -eq 0 ]]; then
  rsync_backend
  upload_post_deploy
  ensure_remote_env
  run_remote_post_deploy
else
  info "Skipping rsync (--skip-rsync)"
  ensure_remote_env
fi

print_cron_hint
print_vercel_env_hint

cat <<EOF
Remote Laravel checklist (SSH once if needed):
  APP_URL=${API_PUBLIC_URL}
  FRONTEND_URL=${FRONTEND_URL}
  SANCTUM_STATEFUL_DOMAINS=$(echo "$FRONTEND_URL" | sed 's#https://##')
  CORS_ALLOWED_ORIGINS=${FRONTEND_URL}
  MAIL_ASSET_URL=${API_PUBLIC_URL}
  Then: php artisan config:cache

EOF

if [[ "$WITH_VERCEL" -eq 1 ]]; then
  redeploy_vercel_if_available
fi

info "Waiting 3s for caches / CDN…"
sleep 3
verify_connection || {
  warn "Fresh API deploy finished, but frontend proxy is not healthy yet."
  warn "Finish Vercel env + DNS, then run: ./deploy/redeploy.sh --verify-only"
  exit 1
}

echo
ok "Fresh deploy complete — API live and frontend proxy OK"

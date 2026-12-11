#!/usr/bin/env bash
# Redeploy / after-deploy for SkillCrunch Campus.
# Syncs API, runs Hostinger post-deploy, optionally redeploys Vercel,
# then verifies frontend ↔ backend.
#
# Usage (from repo root):
#   ./deploy/redeploy.sh
#
# Options:
#   --api-only       Rsync + post-deploy only (no Vercel)
#   --web-only       Vercel production redeploy only
#   --via-github     Trigger GitHub Actions deploy-api.yml instead of local rsync
#   --verify-only    Health checks only (no deploy)
#   --with-vercel    Also redeploy frontend via vercel CLI (default: off)
#   --skip-verify    Skip health checks

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$SCRIPT_DIR/lib.sh"

API_ONLY=0
WEB_ONLY=0
VIA_GITHUB=0
VERIFY_ONLY=0
WITH_VERCEL=0
SKIP_VERIFY=0

for arg in "$@"; do
  case "$arg" in
    --api-only) API_ONLY=1 ;;
    --web-only) WEB_ONLY=1 ;;
    --via-github) VIA_GITHUB=1 ;;
    --verify-only) VERIFY_ONLY=1 ;;
    --with-vercel) WITH_VERCEL=1 ;;
    --skip-verify) SKIP_VERIFY=1 ;;
    -h|--help)
      sed -n '2,18p' "$0"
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
echo "SkillCrunch Campus — REDEPLOY"
echo "API:      $API_PUBLIC_URL"
echo "Frontend: $FRONTEND_URL"
echo

if [[ "$WEB_ONLY" -eq 1 ]]; then
  redeploy_vercel_if_available
elif [[ "$VIA_GITHUB" -eq 1 ]]; then
  trigger_github_api_deploy
  info "Waiting for Actions can take a few minutes — verifying current live endpoints…"
else
  require_ssh_config
  rsync_backend
  upload_post_deploy
  run_remote_post_deploy
fi

if [[ "$API_ONLY" -eq 0 && "$WEB_ONLY" -eq 0 && "$WITH_VERCEL" -eq 1 ]]; then
  redeploy_vercel_if_available
fi

if [[ "$SKIP_VERIFY" -eq 1 ]]; then
  warn "Skipped health checks (--skip-verify)"
  exit 0
fi

info "Waiting 3s…"
sleep 3
verify_connection

echo
ok "Redeploy finished — connection verified"
echo "Super Admin: ${FRONTEND_URL}/super-admin"

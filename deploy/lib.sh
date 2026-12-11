#!/usr/bin/env bash
# Shared helpers for deploy/fresh-deploy.sh and deploy/redeploy.sh
# shellcheck disable=SC2034

set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$DEPLOY_DIR/.." && pwd)"

die() {
  echo "ERROR: $*" >&2
  exit 1
}

info() { echo "==> $*"; }
ok() { echo "  OK  $*"; }
warn() { echo "  WARN $*"; }

load_deploy_env() {
  local file="${DEPLOY_ENV_FILE:-$DEPLOY_DIR/.env.deploy}"
  if [[ -f "$file" ]]; then
    # shellcheck disable=SC1090
    set -a
    source "$file"
    set +a
    info "Loaded $file"
  else
    warn "No $file — using environment / defaults"
    warn "Copy: cp deploy/.env.deploy.example deploy/.env.deploy"
  fi

  HOSTINGER_SSH_HOST="${HOSTINGER_SSH_HOST:-}"
  HOSTINGER_SSH_USER="${HOSTINGER_SSH_USER:-}"
  HOSTINGER_SSH_PORT="${HOSTINGER_SSH_PORT:-22}"
  HOSTINGER_SSH_KEY="${HOSTINGER_SSH_KEY:-$REPO_ROOT/campus-api-deploy}"
  HOSTINGER_API_PATH="${HOSTINGER_API_PATH:-}"
  API_PUBLIC_URL="${API_PUBLIC_URL:-https://skillcrunch.in/campus/public}"
  FRONTEND_URL="${FRONTEND_URL:-https://campus.skillcrunch.in}"

  # Resolve relative key path from repo root
  if [[ -n "$HOSTINGER_SSH_KEY" && "$HOSTINGER_SSH_KEY" != /* ]]; then
    HOSTINGER_SSH_KEY="$REPO_ROOT/${HOSTINGER_SSH_KEY#./}"
  fi
}

require_ssh_config() {
  [[ -n "$HOSTINGER_SSH_HOST" ]] || die "HOSTINGER_SSH_HOST is required (set in deploy/.env.deploy)"
  [[ -n "$HOSTINGER_SSH_USER" ]] || die "HOSTINGER_SSH_USER is required"
  [[ -n "$HOSTINGER_API_PATH" ]] || die "HOSTINGER_API_PATH is required"
  [[ -f "$HOSTINGER_SSH_KEY" ]] || die "SSH key not found: $HOSTINGER_SSH_KEY"
}

ssh_base() {
  ssh -i "$HOSTINGER_SSH_KEY" \
    -p "$HOSTINGER_SSH_PORT" \
    -o IdentitiesOnly=yes \
    -o StrictHostKeyChecking=accept-new \
    "$@"
}

remote_ssh() {
  ssh_base "${HOSTINGER_SSH_USER}@${HOSTINGER_SSH_HOST}" "$@"
}

remote_scp() {
  scp -i "$HOSTINGER_SSH_KEY" \
    -P "$HOSTINGER_SSH_PORT" \
    -o IdentitiesOnly=yes \
    -o StrictHostKeyChecking=accept-new \
    "$@"
}

rsync_backend() {
  require_ssh_config
  info "Rsync backend → ${HOSTINGER_SSH_USER}@${HOSTINGER_SSH_HOST}:${HOSTINGER_API_PATH}/"
  remote_ssh "mkdir -p '$HOSTINGER_API_PATH'"
  rsync -az --delete \
    -e "ssh -i '$HOSTINGER_SSH_KEY' -p '$HOSTINGER_SSH_PORT' -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new" \
    --exclude '.env' \
    --exclude '.env.backup' \
    --exclude 'vendor/' \
    --exclude 'node_modules/' \
    --exclude 'storage/app/' \
    --exclude 'storage/logs/' \
    --exclude 'storage/framework/' \
    --exclude 'storage/pail/' \
    --exclude 'bootstrap/cache/*.php' \
    --exclude '.phpunit.result.cache' \
    --exclude 'tests/' \
    --exclude 'phpunit.xml' \
    "$REPO_ROOT/backend/" \
    "${HOSTINGER_SSH_USER}@${HOSTINGER_SSH_HOST}:${HOSTINGER_API_PATH}/"
  ok "rsync complete"
}

upload_post_deploy() {
  require_ssh_config
  remote_scp "$DEPLOY_DIR/hostinger/post-deploy.sh" \
    "${HOSTINGER_SSH_USER}@${HOSTINGER_SSH_HOST}:${HOSTINGER_API_PATH}/post-deploy.sh"
  remote_ssh "chmod +x '$HOSTINGER_API_PATH/post-deploy.sh'"
}

run_remote_post_deploy() {
  require_ssh_config
  info "Running remote post-deploy (composer, migrate, cache)"
  remote_ssh "cd '$HOSTINGER_API_PATH' && bash ./post-deploy.sh"
  ok "post-deploy complete"
}

ensure_remote_env() {
  require_ssh_config
  if remote_ssh "test -f '$HOSTINGER_API_PATH/.env'"; then
    ok "Remote .env already exists (left untouched)"
    return 0
  fi

  info "Remote .env missing — uploading template from backend/.env.production.example"
  remote_scp "$REPO_ROOT/backend/.env.production.example" \
    "${HOSTINGER_SSH_USER}@${HOSTINGER_SSH_HOST}:${HOSTINGER_API_PATH}/.env"
  warn "Edit remote .env NOW (DB_*, MAIL_*, APP_KEY, MONITOR_PASSWORD, etc.)"
  warn "  ssh -p $HOSTINGER_SSH_PORT -i $HOSTINGER_SSH_KEY ${HOSTINGER_SSH_USER}@${HOSTINGER_SSH_HOST}"
  warn "  nano $HOSTINGER_API_PATH/.env"
  echo
  read -r -p "Press Enter after you have filled remote .env (or Ctrl+C to abort) "
}

print_cron_hint() {
  cat <<EOF

Cron (hPanel → Advanced → Cron Jobs → every minute):
  cd ${HOSTINGER_API_PATH} && php artisan schedule:run >> /dev/null 2>&1

EOF
}

print_vercel_env_hint() {
  cat <<EOF

Vercel Production env (set once, then redeploy):
  CAMPUS_API_ORIGIN=${API_PUBLIC_URL}
  NEXT_PUBLIC_API_URL=/api/v1          ← visibility: config (not secret)
  NEXT_PUBLIC_SITE_URL=${FRONTEND_URL}
  NEXT_PUBLIC_INVITE_CODE=campus-early

EOF
}

check_url() {
  local label="$1"
  local url="$2"
  local code
  code="$(curl -sS -o /tmp/campus-deploy-check.body -w '%{http_code}' --max-time 25 "$url" || true)"
  if [[ "$code" == "200" ]]; then
    ok "$label → $url ($code)"
    return 0
  fi
  warn "$label → $url (HTTP ${code:-fail})"
  if [[ -f /tmp/campus-deploy-check.body ]]; then
    head -c 200 /tmp/campus-deploy-check.body >&2 || true
    echo >&2
  fi
  return 1
}

verify_connection() {
  local fail=0
  info "Health checks"
  check_url "API direct" "${API_PUBLIC_URL}/api/v1/health" || fail=1
  check_url "API via frontend proxy" "${FRONTEND_URL}/api/v1/health" || fail=1
  check_url "Frontend" "${FRONTEND_URL}/" || fail=1

  if [[ "$fail" -ne 0 ]]; then
    cat <<EOF >&2

Connection incomplete. Typical fixes:
  1. Vercel: set CAMPUS_API_ORIGIN=${API_PUBLIC_URL} then Redeploy
  2. Hostinger .env: FRONTEND_URL / CORS_ALLOWED_ORIGINS / SANCTUM_STATEFUL_DOMAINS
  3. php artisan config:clear && php artisan config:cache  (on server)

EOF
    return 1
  fi
  ok "Frontend ↔ backend connected"
  return 0
}

redeploy_vercel_if_available() {
  if ! command -v vercel >/dev/null 2>&1; then
    warn "vercel CLI not found — skip web redeploy (push to Vercel production branch, or install vercel)"
    return 0
  fi
  info "Redeploying frontend on Vercel (production)"
  (
    cd "$REPO_ROOT"
    local args=(--prod --yes)
    if [[ -n "${VERCEL_SCOPE:-}" ]]; then
      args+=(--scope "$VERCEL_SCOPE")
    fi
    vercel deploy "${args[@]}"
  )
  ok "Vercel deploy triggered"
}

trigger_github_api_deploy() {
  if ! command -v gh >/dev/null 2>&1; then
    die "gh CLI not found — cannot --via-github"
  fi
  info "Triggering GitHub Actions: Deploy Production"
  (
    cd "$REPO_ROOT"
    gh workflow run deploy-production.yml --ref main
    ok "workflow_dispatch sent (watch: gh run watch)"
  )
}

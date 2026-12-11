#!/usr/bin/env bash
# SkillCrunch Campus — one script to set up, check, and run the full stack.
#
# Usage:
#   ./run.sh              # setup + checks + start API + web
#   ./run.sh setup        # install deps, env, migrate (no servers)
#   ./run.sh check        # lint + typecheck + tests (no servers)
#   ./run.sh test         # backend PHPUnit only
#   ./run.sh start        # start servers only (assumes setup done)
#   ./run.sh reset        # migrate:fresh --seed (wipes local DB), then start
#   ./run.sh stop         # stop servers started by this script
#   ./run.sh status       # show ports / health
#
# Ports (match README / package.json):
#   API  http://127.0.0.1:8001   → /api/v1
#   Web  http://127.0.0.1:3002

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
PID_DIR="$ROOT/.run"
API_PID_FILE="$PID_DIR/api.pid"
WEB_PID_FILE="$PID_DIR/web.pid"
API_LOG="$PID_DIR/api.log"
WEB_LOG="$PID_DIR/web.log"

API_HOST="127.0.0.1"
API_PORT="8001"
WEB_PORT="3002"
API_BASE="http://${API_HOST}:${API_PORT}"
API_HEALTH="${API_BASE}/api/v1/health"
WEB_URL="http://127.0.0.1:${WEB_PORT}"

SKIP_CHECKS="${SKIP_CHECKS:-0}"

# Local PHP overrides (upload size for the document vault). Leading ":" keeps PHP's default scan dir.
export PHP_INI_SCAN_DIR="${PHP_INI_SCAN_DIR:-}:$ROOT/dev/php"
SKIP_INSTALL="${SKIP_INSTALL:-0}"

# ── helpers ──────────────────────────────────────────────────────────────

c_blue=$'\033[34m'
c_green=$'\033[32m'
c_yellow=$'\033[33m'
c_red=$'\033[31m'
c_dim=$'\033[2m'
c_reset=$'\033[0m'

log()  { printf '%s→%s %s\n' "$c_blue" "$c_reset" "$*"; }
ok()   { printf '%s✓%s %s\n' "$c_green" "$c_reset" "$*"; }
warn() { printf '%s!%s %s\n' "$c_yellow" "$c_reset" "$*"; }
die()  { printf '%s✗%s %s\n' "$c_red" "$c_reset" "$*" >&2; exit 1; }
hr()   { printf '%s────────────────────────────────────────%s\n' "$c_dim" "$c_reset"; }

need_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "Missing required command: $1"
}

port_in_use() {
  local port="$1"
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
  else
    return 1
  fi
}

wait_http() {
  local url="$1" label="$2" tries="${3:-40}"
  local i
  for ((i = 1; i <= tries; i++)); do
    if curl -fsS --max-time 2 "$url" >/dev/null 2>&1; then
      ok "$label is up ($url)"
      return 0
    fi
    sleep 0.5
  done
  warn "$label did not respond at $url — check $API_LOG / $WEB_LOG"
  return 1
}

ensure_dirs() {
  mkdir -p "$PID_DIR"
  mkdir -p "$BACKEND/storage/framework/"{cache,sessions,views}
  mkdir -p "$BACKEND/storage/logs" "$BACKEND/bootstrap/cache"
}

# ── prerequisites ────────────────────────────────────────────────────────

check_prereqs() {
  hr
  log "Checking prerequisites"
  need_cmd php
  need_cmd composer
  need_cmd node
  need_cmd npm
  need_cmd curl

  local php_major php_minor
  php_major="$(php -r 'echo PHP_MAJOR_VERSION;')"
  php_minor="$(php -r 'echo PHP_MINOR_VERSION;')"
  if (( php_major < 8 || (php_major == 8 && php_minor < 2) )); then
    die "PHP 8.2+ required (found $(php -r 'echo PHP_VERSION;'))"
  fi

  ok "PHP $(php -r 'echo PHP_VERSION;')"
  ok "Composer $(composer --version 2>/dev/null | head -1 | awk '{print $3}')"
  ok "Node $(node -v) · npm $(npm -v 2>/dev/null | head -1)"
}

# ── setup ────────────────────────────────────────────────────────────────

setup_backend() {
  hr
  log "Backend setup"

  if [[ ! -f "$BACKEND/.env" ]]; then
    cp "$BACKEND/.env.example" "$BACKEND/.env"
    ok "Created backend/.env from .env.example"
  else
    ok "backend/.env present"
  fi

  # Ensure sqlite file exists when using sqlite
  if grep -qE '^DB_CONNECTION=sqlite' "$BACKEND/.env" 2>/dev/null; then
    mkdir -p "$BACKEND/database"
    [[ -f "$BACKEND/database/database.sqlite" ]] || touch "$BACKEND/database/database.sqlite"
    ok "SQLite database file ready"
  fi

  if [[ "$SKIP_INSTALL" != "1" ]]; then
    log "composer install"
    (cd "$BACKEND" && composer install --no-interaction --prefer-dist)
    if [[ -f "$BACKEND/package.json" ]]; then
      log "backend npm install (vite assets)"
      (cd "$BACKEND" && npm install --no-fund --no-audit)
    fi
  fi

  if ! grep -qE '^APP_KEY=base64:' "$BACKEND/.env"; then
    log "Generating APP_KEY"
    (cd "$BACKEND" && php artisan key:generate --force)
  else
    ok "APP_KEY set"
  fi

  # Storage link (idempotent)
  (cd "$BACKEND" && php artisan storage:link >/dev/null 2>&1 || true)

  log "Running migrations"
  (cd "$BACKEND" && php artisan migrate --force)

  ok "Backend ready"
}

setup_frontend() {
  hr
  log "Frontend setup"

  if [[ ! -f "$FRONTEND/.env.local" ]]; then
    if [[ -f "$FRONTEND/.env.local.example" ]]; then
      cp "$FRONTEND/.env.local.example" "$FRONTEND/.env.local"
      ok "Created frontend/.env.local from example"
    else
      cat > "$FRONTEND/.env.local" <<EOF
NEXT_PUBLIC_API_URL=http://127.0.0.1:8001/api/v1
EOF
      ok "Wrote frontend/.env.local defaults"
    fi
  else
    ok "frontend/.env.local present"
  fi

  if [[ "$SKIP_INSTALL" != "1" ]]; then
    log "npm install (frontend)"
    (cd "$FRONTEND" && npm install --no-fund --no-audit)
  fi

  ok "Frontend ready"
}

reset_db() {
  hr
  warn "Resetting database (migrate:fresh --seed) — local data will be wiped"
  (cd "$BACKEND" && php artisan migrate:fresh --seed --force)
  ok "Database reset and seeded (invite: campus-early)"
}

# ── checks ───────────────────────────────────────────────────────────────

run_checks() {
  hr
  log "Running checks"

  log "Laravel Pint (style)"
  (cd "$BACKEND" && ./vendor/bin/pint --test) || {
    warn "Pint reported style issues — auto-fixing"
    (cd "$BACKEND" && ./vendor/bin/pint)
  }

  log "Backend tests (PHPUnit)"
  (cd "$BACKEND" && php artisan test)

  log "Frontend lint"
  (cd "$FRONTEND" && npm run lint)

  log "Frontend TypeScript"
  (cd "$FRONTEND" && npx tsc --noEmit)

  ok "All checks passed"
}

run_tests_only() {
  hr
  log "Backend tests"
  (cd "$BACKEND" && php artisan test)
}

# ── servers ──────────────────────────────────────────────────────────────

stop_servers() {
  hr
  log "Stopping servers"

  for file in "$API_PID_FILE" "$WEB_PID_FILE"; do
    if [[ -f "$file" ]]; then
      local pid
      pid="$(cat "$file" 2>/dev/null || true)"
      if [[ -n "${pid:-}" ]] && kill -0 "$pid" 2>/dev/null; then
        kill "$pid" 2>/dev/null || true
        # also kill child process group if any
        kill -- -"$pid" 2>/dev/null || true
        ok "Stopped PID $pid ($(basename "$file"))"
      fi
      rm -f "$file"
    fi
  done

  # Fallback: free known ports if leftover
  if command -v lsof >/dev/null 2>&1; then
    for port in "$API_PORT" "$WEB_PORT"; do
      local pids
      pids="$(lsof -t -nP -iTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
      if [[ -n "$pids" ]]; then
        # shellcheck disable=SC2086
        kill $pids 2>/dev/null || true
        warn "Freed port $port"
      fi
    done
  fi
}

start_api() {
  if port_in_use "$API_PORT"; then
    warn "Port $API_PORT already in use — reusing existing API"
    return 0
  fi

  log "Starting Laravel API on ${API_BASE}"
  (
    cd "$BACKEND"
    # Prefer queue sync in local .env; still start serve only here
    nohup php artisan serve --host="$API_HOST" --port="$API_PORT" >"$API_LOG" 2>&1 &
    echo $! >"$API_PID_FILE"
  )
  wait_http "$API_HEALTH" "API health"
}

start_web() {
  if port_in_use "$WEB_PORT"; then
    warn "Port $WEB_PORT already in use — reusing existing Next.js"
    return 0
  fi

  log "Starting Next.js on ${WEB_URL}"
  (
    cd "$FRONTEND"
    nohup npm run dev >"$WEB_LOG" 2>&1 &
    echo $! >"$WEB_PID_FILE"
  )
  wait_http "$WEB_URL" "Web app" 60
}

show_status() {
  hr
  log "Status"

  if curl -fsS --max-time 2 "$API_HEALTH" >/dev/null 2>&1; then
    ok "API   $API_HEALTH"
  else
    warn "API   down ($API_HEALTH)"
  fi

  if curl -fsS --max-time 2 "$WEB_URL" >/dev/null 2>&1; then
    ok "Web   $WEB_URL"
  else
    warn "Web   down ($WEB_URL)"
  fi

  [[ -f "$API_PID_FILE" ]] && printf '  api pid: %s\n' "$(cat "$API_PID_FILE")"
  [[ -f "$WEB_PID_FILE" ]] && printf '  web pid: %s\n' "$(cat "$WEB_PID_FILE")"
  printf '  logs: %s\n' "$PID_DIR"
}

print_ready() {
  hr
  printf '\n%sSkillCrunch Campus is running%s\n\n' "$c_green" "$c_reset"
  printf '  Web app     %s\n' "$WEB_URL"
  printf '  API         %s\n' "$API_BASE/api/v1"
  printf '  Health      %s\n' "$API_HEALTH"
  printf '  Invite code campus-early\n'
  printf '  Onboard     %s/onboard?invite=campus-early\n\n' "$WEB_URL"
  printf '  Logs        %s\n' "$PID_DIR"
  printf '  Stop        ./run.sh stop\n\n'
}

# ── main ─────────────────────────────────────────────────────────────────

usage() {
  cat <<'EOF'
SkillCrunch Campus — one script to set up, check, and run the full stack.

Usage:
  ./run.sh              # setup + checks + start API + web
  ./run.sh setup        # install deps, env, migrate (no servers)
  ./run.sh check        # lint + typecheck + tests (no servers)
  ./run.sh test         # backend PHPUnit only
  ./run.sh start        # start servers only (assumes setup done)
  ./run.sh reset        # migrate:fresh --seed (wipes local DB), then start
  ./run.sh stop         # stop servers started by this script
  ./run.sh status       # show ports / health

Ports:
  API  http://127.0.0.1:8001/api/v1
  Web  http://127.0.0.1:3002

Env:
  SKIP_CHECKS=1 ./run.sh start   # skip lint/tests
  SKIP_INSTALL=1 ./run.sh setup  # skip composer/npm install
EOF
}

cmd="${1:-up}"

case "$cmd" in
  -h|--help|help)
    usage
    exit 0
    ;;
  setup)
    ensure_dirs
    check_prereqs
    setup_backend
    setup_frontend
    ok "Setup complete"
    ;;
  check)
    ensure_dirs
    check_prereqs
    [[ -d "$BACKEND/vendor" ]] || die "Run ./run.sh setup first"
    [[ -d "$FRONTEND/node_modules" ]] || die "Run ./run.sh setup first"
    run_checks
    ;;
  test)
    ensure_dirs
    check_prereqs
    [[ -d "$BACKEND/vendor" ]] || die "Run ./run.sh setup first"
    run_tests_only
    ;;
  start)
    ensure_dirs
    check_prereqs
    [[ -d "$BACKEND/vendor" ]] || die "Run ./run.sh setup first"
    [[ -d "$FRONTEND/node_modules" ]] || die "Run ./run.sh setup first"
    start_api
    start_web
    show_status
    print_ready
    ;;
  stop)
    stop_servers
    ok "Stopped"
    ;;
  status)
    show_status
    ;;
  reset)
    ensure_dirs
    check_prereqs
    setup_backend
    setup_frontend
    reset_db
    if [[ "$SKIP_CHECKS" != "1" ]]; then
      run_checks
    fi
    stop_servers
    start_api
    start_web
    show_status
    print_ready
    ;;
  up|run|dev|"")
    ensure_dirs
    check_prereqs
    setup_backend
    setup_frontend
    if [[ "$SKIP_CHECKS" != "1" ]]; then
      run_checks
    else
      warn "Skipping checks (SKIP_CHECKS=1)"
    fi
    stop_servers
    start_api
    start_web
    show_status
    print_ready
    ;;
  *)
    die "Unknown command: $cmd (try ./run.sh help)"
    ;;
esac

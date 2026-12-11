#!/usr/bin/env bash
# Auto-format backend PHP with Laravel Pint after agent edits.
# Prevents CI `./vendor/bin/pint --test` failures from style drift.
set -euo pipefail

input=$(cat)
file_path=$(printf '%s' "$input" | python3 -c "
import json, sys
try:
    data = json.load(sys.stdin)
except Exception:
    sys.exit(0)
print(data.get('file_path') or '')
" 2>/dev/null || true)

[[ -z "${file_path:-}" ]] && exit 0
[[ "$file_path" == *.php ]] || exit 0

# Only format files under backend/
case "$file_path" in
  */backend/*|backend/*) ;;
  *) exit 0 ;;
esac

root=$(printf '%s' "$input" | python3 -c "
import json, sys
data = json.load(sys.stdin)
roots = data.get('workspace_roots') or []
print(roots[0] if roots else '')
" 2>/dev/null || true)

if [[ -z "$root" ]]; then
  root=$(cd "$(dirname "$0")/../.." && pwd)
fi

pint="$root/backend/vendor/bin/pint"
[[ -x "$pint" ]] || exit 0
[[ -f "$file_path" ]] || exit 0

# Format the single edited file; ignore exit noise — never block the agent.
"$pint" "$file_path" >/dev/null 2>&1 || true
exit 0

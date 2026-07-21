#!/usr/bin/env bash
# Lightweight secret scanner for the HireStuff repo. Scans tracked source
# files (not node_modules/.next/build output/the local SQLite DB) for
# patterns that commonly indicate a leaked credential. This is a best-effort
# guard, not a substitute for a dedicated secret-scanning service.
set -euo pipefail

cd "$(dirname "$0")/.."

PATTERNS=(
  'AKIA[0-9A-Z]{16}'                          # AWS access key id
  '-----BEGIN (RSA|EC|OPENSSH|PGP) PRIVATE KEY-----'
  'xox[baprs]-[0-9A-Za-z-]{10,}'              # Slack tokens
  'sk-[A-Za-z0-9]{20,}'                       # generic "sk-" style API keys
  'AIza[0-9A-Za-z_-]{35}'                     # Google API key
  'ghp_[0-9A-Za-z]{36}'                       # GitHub personal access token
)

EXCLUDE_DIRS=(
  ./node_modules
  ./.next
  ./.git
  ./uploads
  ./prisma/dev.db
)

PRUNE_ARGS=()
for dir in "${EXCLUDE_DIRS[@]}"; do
  PRUNE_ARGS+=(-path "$dir" -o)
done
# drop the trailing -o
unset 'PRUNE_ARGS[${#PRUNE_ARGS[@]}-1]'

FOUND=0

for pattern in "${PATTERNS[@]}"; do
  MATCHES=$(find . \( "${PRUNE_ARGS[@]}" \) -prune -o -type f -print \
    | xargs grep -lIE "$pattern" 2>/dev/null || true)
  if [ -n "$MATCHES" ]; then
    echo "Potential secret matching pattern '$pattern' found in:"
    echo "$MATCHES" | sed 's/^/  /'
    FOUND=1
  fi
done

# Also flag a real (non-example) SESSION_SECRET value if .env is accidentally
# staged for commit.
if git ls-files --error-unmatch .env >/dev/null 2>&1; then
  echo "ERROR: .env is tracked by git — it should only ever exist locally (see .gitignore)."
  FOUND=1
fi

if [ "$FOUND" -ne 0 ]; then
  echo ""
  echo "Secret scan FAILED — resolve the findings above before committing/deploying."
  exit 1
fi

echo "Secret scan passed — no known credential patterns found."

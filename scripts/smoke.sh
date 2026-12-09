#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SANDBOX="$(mktemp -d "${TMPDIR:-/tmp}/next-template-smoke.XXXXXX")"
PORT="${SMOKE_PORT:-4317}"
BASE_URL="http://localhost:$PORT"

cleanup() {
  if [[ -n "${SERVER_PID:-}" ]]; then kill "$SERVER_PID" 2>/dev/null || true; fi
  rm -rf "$SANDBOX"
}
trap cleanup EXIT

step() { printf '\n→ %s\n' "$1"; }
fail() { echo "✗ $1" >&2; exit 1; }

step "copy the template into $SANDBOX"
cd "$REPO_ROOT"
git ls-files -z --cached --others --exclude-standard --deduplicate |
  while IFS= read -r -d '' file; do
    case "${file##*/}" in .env.example) ;; .env*) continue ;; esac
    if [[ -e "$file" ]]; then printf '%s\0' "$file"; fi
  done |
  rsync -a --from0 --files-from=- ./ "$SANDBOX/"
cd "$SANDBOX"

step "bun install --frozen-lockfile"
bun install --frozen-lockfile

for script in check:latest audit typecheck lint test build build-storybook; do
  step "bun run $script"
  bun run "$script"
done

step "serve the production build on $BASE_URL"
if curl -s "$BASE_URL" >/dev/null; then
  fail "something already answers on port $PORT. Stop it or set SMOKE_PORT."
fi
bunx next start --port "$PORT" > start.log 2>&1 &
SERVER_PID=$!
for _ in {1..60}; do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    cat start.log
    fail "next start exited. Is port $PORT free? Set SMOKE_PORT to use another."
  fi
  if curl -fs "$BASE_URL" >/dev/null; then break; fi
  sleep 0.5
done
kill -0 "$SERVER_PID"

step "the page renders projects from the server"
curl -fsD headers.txt "$BASE_URL/" -o served-index.html
grep -q 'Atlas billing migration' served-index.html || fail 'the page has no project from the sample'
grep -q '<title>Projects · Workspace</title>' served-index.html || fail 'the page title is missing'

step "security headers"
for header in content-security-policy x-frame-options x-content-type-options referrer-policy \
  permissions-policy strict-transport-security; do
  grep -qi "^$header:" headers.txt || fail "missing $header"
done
if grep -qi '^x-powered-by:' headers.txt; then fail 'x-powered-by is still sent'; fi

step "an unknown URL answers 404 with the not-found page"
STATUS="$(curl -s -o served-404.html -w '%{http_code}' "$BASE_URL/no-such-page")"
[[ "$STATUS" == 404 ]] || fail "expected 404, got $STATUS"
grep -q 'This page does not exist' served-404.html || fail 'the not-found page did not render'

step "preview states stay off in production"
curl -fs "$BASE_URL/?state=error" -o served-error.html
grep -q 'Atlas billing migration' served-error.html || fail '?state=error changed the production page'

step "React Compiler output in the client chunks"
grep -l 'react.memo_cache_sentinel' .next/static/chunks/*.js >/dev/null ||
  fail 'no client chunk has React Compiler output'

step "a bad environment variable stops the server at start"
if PROJECTS_API_URL='not a url' bunx next start --port "$((PORT + 1))" > bad-env.log 2>&1; then
  fail 'next start ran with an invalid PROJECTS_API_URL'
fi
grep -q 'PROJECTS_API_URL: must be an http or https URL' bad-env.log ||
  { cat bad-env.log; fail 'the start error does not name PROJECTS_API_URL'; }

printf '\n✓ template smoke test passed\n'

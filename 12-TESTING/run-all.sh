#!/usr/bin/env bash
# 12-TESTING/run-all.sh
#
# Umbrella test runner: boots the full stack (Postgres assumed running in
# Docker; API + Vite started here), runs every suite in dependency order,
# tears everything down, and exits non-zero on any failure.
#
# Usage:  bash 12-TESTING/run-all.sh [--skip-browser] [--skip-build]
#
# Suites:
#   1. server unit/integration (vitest: embeddings + retrieval pipeline)
#   2. store-integration smoke (26 checks, no server needed)
#   3. server lint gate (eslint flat config, --max-warnings 0)
#   4. API journey + adversarial probes (12-TESTING/Integration/api-journey.sh)
#   5. retrieval quality eval (MRR@5 / Hit@5, informational)
#   6. production build (vite build)              [--skip-build to skip]
#   7. browser QA (Playwright, real Chromium)     [--skip-browser to skip]
#
# Prerequisites: docker Postgres (focus-forge-postgres) up on :5432;
# server/.env present; playwright chromium installed for suite 7.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FRONT="$ROOT/04-FRONTEND"
SERVER="$FRONT/server"

SKIP_BROWSER=0
SKIP_BUILD=0
for arg in "$@"; do
  case "$arg" in
    --skip-browser) SKIP_BROWSER=1 ;;
    --skip-build)   SKIP_BUILD=1 ;;
    *) echo "unknown flag: $arg" >&2; exit 2 ;;
  esac
done

# Scratch dir MUST be a Windows-visible path: node.exe / curl.exe receive it
# as an argument, and Git Bash's /tmp is not resolvable from Windows processes
# (mktemp -d would yield D:\tmp\... ENOENT inside node).
QA="$ROOT/.qa-run"
rm -rf "$QA"
mkdir -p "$QA"
LOG="$QA/run-all.log"

FAILS=0
declare -a RESULTS

record() { # record <name> <exit_code>
  if [ "$2" -eq 0 ]; then RESULTS+=("PASS  $1"); else RESULTS+=("FAIL  $1"); FAILS=$((FAILS+1)); fi
}

wait_http() { # wait_http <url> <tries>
  for _ in $(seq 1 "${2:-30}"); do
    if curl -s -m 2 -o /dev/null "$1"; then return 0; fi
    sleep 1
  done
  return 1
}

kill_port() { # kill_port <port>
  local pids
  pids=$(netstat -ano 2>/dev/null | grep ":$1" | grep LISTENING | awk '{print $5}' | sort -u)
  for p in $pids; do taskkill //F //PID "$p" >/dev/null 2>&1 || true; done
}

echo "== Timberloop run-all =="
echo "scratch: $QA"
echo "log: $LOG"

# Pre-flight: Postgres reachable (pg_isready via docker if available)
if docker exec focus-forge-postgres pg_isready -U postgres -d timberloop >/dev/null 2>&1; then
  echo "pre-flight: postgres OK"
else
  echo "pre-flight: postgres NOT reachable (docker: focus-forge-postgres / timberloop)"
  echo "  start it with: docker start focus-forge-postgres"
  exit 2
fi

# Clean slate on the dev ports
kill_port 3001
kill_port 5173
sleep 1

# ── Suite 1: vitest (embeddings + retrieval pipeline) ─────────────────────
echo "-- suite 1: vitest"
( cd "$SERVER" && npx vitest run ) >"$LOG" 2>&1
record "vitest (server unit/integration)" $?

# ── Suite 2: store-integration smoke ──────────────────────────────────────
echo "-- suite 2: smoke"
( cd "$FRONT" && timeout 90 node scripts/smoke.mjs ) >"$LOG" 2>&1
record "smoke (store integration)" $?

# ── Suite 3: server lint ──────────────────────────────────────────────────
echo "-- suite 3: lint"
( cd "$SERVER" && npx eslint "**/*.js" --max-warnings 0 ) >"$LOG" 2>&1
record "eslint (server lint gate)" $?

# ── Boot the backend for API/E2E suites ───────────────────────────────────
echo "-- booting backend :3001"
( cd "$SERVER" && FF_CSRF=off node index.js ) >"$QA/api.log" 2>&1 &
API_PID=$!
wait_http "http://localhost:3001/api/health" 30 || { echo "FATAL: backend failed to boot"; tail -20 "$QA/api.log"; kill $API_PID 2>/dev/null; exit 2; }
echo "backend up"

# ── Suite 4: API journey ──────────────────────────────────────────────────
echo "-- suite 4: api journey"
bash "$ROOT/12-TESTING/Integration/api-journey.sh" "http://localhost:3001" "$QA/api" >"$LOG" 2>&1
record "api-journey (auth/session/chat/security)" $?

# ── Suite 5: retrieval quality eval (informational) ───────────────────────
echo "-- suite 5: retrieval MRR"
( cd "$SERVER" && node "$ROOT/12-TESTING/Performance/eval-mrr.mjs" ) >"$LOG" 2>&1
record "retrieval eval (MRR@5/Hit@5)" $?
grep -E "MRR@5|Hit@5" "$LOG" | sed 's/^/    /'

# ── Suite 6: production build ─────────────────────────────────────────────
if [ "$SKIP_BUILD" -eq 0 ]; then
  echo "-- suite 6: vite build"
  ( cd "$FRONT" && npx vite build ) >"$LOG" 2>&1
  record "vite build (production)" $?
else
  RESULTS+=("SKIP  vite build (--skip-build)")
fi

# ── Suite 7: browser QA ───────────────────────────────────────────────────
if [ "$SKIP_BROWSER" -eq 0 ]; then
  echo "-- suite 7: browser QA (booting vite :5173)"
  ( cd "$FRONT" && npx vite --port 5173 --strictPort ) >"$QA/vite.log" 2>&1 &
  VITE_PID=$!
  if wait_http "http://localhost:5173/" 30; then
    ( cd "$FRONT" && node "$ROOT/12-TESTING/E2E/browser-qa.mjs" "http://localhost:5173" ) >"$LOG" 2>&1
    record "browser-qa (Playwright E2E)" $?
  else
    echo "FATAL: vite failed to boot"; tail -20 "$QA/vite.log"
    RESULTS+=("FAIL  browser-qa (vite boot)"); FAILS=$((FAILS+1))
  fi
  kill $VITE_PID 2>/dev/null
else
  RESULTS+=("SKIP  browser-qa (--skip-browser)")
fi

# ── Teardown ──────────────────────────────────────────────────────────────
kill $API_PID 2>/dev/null
kill_port 3001
kill_port 5173

echo "== results =="
for r in "${RESULTS[@]}"; do echo "  $r"; done
if [ "$FAILS" -eq 0 ]; then echo "run-all: ALL SUITES PASSED"; else echo "run-all: $FAILS suite(s) failed (scratch kept for debugging: $QA)"; fi
if [ "$FAILS" -ne 0 ]; then
  echo "-- api-journey detail --"
  cat "$QA/api"/*.json 2>/dev/null | head -c 0   # bodies are noise; show nothing
  ls "$QA" 2>/dev/null | sed 's/^/    /'
fi
exit $((FAILS == 0 ? 0 : 1))

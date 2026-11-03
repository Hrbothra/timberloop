#!/usr/bin/env bash
# 12-TESTING/Integration/api-journey.sh
#
# Full API user-journey + adversarial probes against a RUNNING backend.
# Usage: bash 12-TESTING/Integration/api-journey.sh [BASE_URL] [WORKDIR]
#   BASE_URL  defaults to http://localhost:3001
#   WORKDIR   defaults to a mktemp dir (response bodies land here)
#
# Requires: curl, node. The backend must be reachable (see run-all.sh).
set -uo pipefail
B="${1:-http://localhost:3001}"
T="${2:-$(mktemp -d)}"
# Windows interop: bash/curl accept MSYS paths (/d/...) but node.exe does not
# (it resolves /d/... to D:\d\...). The journey mixes curl with node JSON
# parsing, so normalize to a drive-letter hybrid path when cygpath exists.
if command -v cygpath >/dev/null 2>&1; then
  T="$(cygpath -m "$T")"
fi
mkdir -p "$T"   # curl -c will NOT create the cookie-jar's directory
J="$T/ff.jar"
rm -f "$J"
code() { curl -s -m "$3" -o "$2" -w "%{http_code}" "${@:4}"; }
FAILS=0
check() { # check <name> <expected> <actual>
  if [ "$2" = "$3" ]; then echo "PASS  $1 ($3)"; else echo "FAIL  $1 (expected $2, got $3)"; FAILS=$((FAILS+1)); fi
}

E="qa-$(date +%s)@example.com"

C=$(code 10 "$T/r1.json" 10 -X POST "$B/api/auth/register" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$E\",\"username\":\"qa-journey\",\"password\":\"QaVerify!234\"}")
check "register" 201 "$C"

C=$(code 10 "$T/r2.json" 10 -c "$J" -X POST "$B/api/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$E\",\"password\":\"QaVerify!234\"}")
check "login" 200 "$C"

C=$(code 10 "$T/r4.json" 10 -b "$J" -X POST "$B/api/session/start" -H 'Content-Type: application/json' -d '{"durationMinutes":15}')
SID=$(node -e "try{console.log(JSON.parse(require('fs').readFileSync('$T/r4.json','utf8')).session.id)}catch(e){console.log('')}")
check "session start" 201 "$C"

C=$(code 10 "$T/r5.json" 10 -b "$J" -X POST "$B/api/session/complete" -H 'Content-Type: application/json' -d "{\"id\":\"$SID\",\"activeFocusSeconds\":900}")
check "session complete" 200 "$C"

C=$(code 5 "$T/r6.json" 5 -b "$J" "$B/api/stats/summary")
check "stats summary (authed)" 200 "$C"

C=$(code 5 "$T/r7.json" 5 -b "$J" "$B/api/forest/trees")
check "forest trees (authed)" 200 "$C"

C=$(code 5 "$T/r8.json" 5 -b "$J" "$B/api/shop/inventory")
check "shop inventory (authed)" 200 "$C"

C=$(code 5 "$T/r9.json" 5 "$B/api/stats/summary")
check "stats blocked when unauthenticated" 401 "$C"

C=$(code 5 "$T/ra.json" 5 "$B/api/session/active")
check "session active blocked when unauthenticated" 401 "$C"

# Conversation + grounded chat
C=$(code 10 "$T/r10.json" 10 -b "$J" -X POST "$B/api/chat/conversation" -H 'Content-Type: application/json' -d '{"title":"QA"}')
CID=$(node -e "try{console.log(JSON.parse(require('fs').readFileSync('$T/r10.json','utf8')).conversation.id)}catch(e){console.log('')}")
check "chat conversation create" 201 "$C"

node -e "require('fs').writeFileSync('$T/q.json', JSON.stringify({conversationId:'$CID', content:'How do I stop procrastinating on hard tasks?'}))"
C=$(code 25 "$T/r11.json" 25 -b "$J" -X POST "$B/api/chat/message" -H 'Content-Type: application/json' --data @"$T/q.json")
check "chat message (grounded)" 201 "$C"
GROUND=$(node -e "const d=JSON.parse(require('fs').readFileSync('$T/r11.json','utf8'));console.log(d.retrieverActive===true && (d.sources||[]).length>0 ? 'yes':'no')")
check "retriever active with sources" "yes" "$GROUND"

# Cross-user/missing conversation must 404
C=$(code 5 "$T/r10b.json" 5 -b "$J" "$B/api/chat/conversation/00000000-0000-0000-0000-000000000000")
check "missing conversation 404" 404 "$C"

# SQL-injection probe must not leak
C=$(code 10 "$T/r12.json" 10 -X POST "$B/api/auth/login" -H 'Content-Type: application/json' -d '{"email":"x@y.com\" OR 1=1 --","password":"whatever123"}')
check "injection probe rejected" 401 "$C"

# Malformed session id must 400 (not 500, not crash)
C=$(code 10 "$T/r14.json" 10 -b "$J" -X POST "$B/api/session/complete" -H 'Content-Type: application/json' -d '{"id":{"$ne":null},"activeFocusSeconds":900}')
check "malformed session id -> 400" 400 "$C"

# Oversized payload must 413
node -e "require('fs').writeFileSync('$T/big.json', JSON.stringify({conversationId:'$CID', content:'a'.repeat(400000)}))"
C=$(code 15 "$T/r13.json" 15 -b "$J" -X POST "$B/api/chat/message" -H 'Content-Type: application/json' --data @"$T/big.json")
check "oversized payload -> 413" 413 "$C"

# Server must still be healthy after abuse
C=$(code 5 "$T/r15.json" 5 "$B/api/health")
check "health after abuse" 200 "$C"

echo "---"
echo "api-journey: $((FAILS == 0 ? 0 : 1)) (failures: $FAILS)"
exit $((FAILS == 0 ? 0 : 1))

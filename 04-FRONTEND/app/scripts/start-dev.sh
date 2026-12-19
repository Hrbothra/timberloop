#!/usr/bin/env bash
# start-dev.sh — launch both the backend API server and the Vite frontend dev server
# Run: bash app/config/scripts/start-dev.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$SCRIPT_DIR/.."
CONFIG_DIR="$APP_DIR/config"
SERVER_DIR="$APP_DIR/../../server"

echo "=== Starting Timberloop development servers ==="
echo ""

echo "-> Starting backend (http://localhost:3001)..."
(cd "$SERVER_DIR" && node index.js) &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"

sleep 3

if curl -s -m 3 http://localhost:3001/api/health > /dev/null 2>&1; then
  echo "   Backend healthy"
else
  echo "   Backend may still be starting..."
fi

echo ""
echo "-> Starting frontend (http://localhost:5173)..."
cd "$CONFIG_DIR"
node ../node_modules/vite/bin/vite.js --config vite.config.js --port 5173 --strictPort &
VITE_PID=$!
echo "   Vite PID: $VITE_PID"

echo ""
echo "=== Both servers are running ==="
echo "   Frontend: http://localhost:5173"
echo "   Backend:  http://localhost:3001"
echo ""
echo "Press Ctrl+C to stop both servers, or kill them manually:"
echo "  kill $BACKEND_PID $VITE_PID 2>/dev/null"
echo ""

wait

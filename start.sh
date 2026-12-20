#!/usr/bin/env bash
# Mac/Linux launcher. Windows users: double-click start.bat instead.
set -e
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Install Node.js LTS from https://nodejs.org first."; exit 1; }
[ -d node_modules ] || npm install
[ -f .next/BUILD_ID ] || npm run build
( sleep 4; (open http://localhost:3000 2>/dev/null || xdg-open http://localhost:3000 2>/dev/null) ) &
npm run start

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm run build
if [ -f .env.local ]; then
  exec node --env-file=.env.local scripts/dev.mjs
else
  exec node scripts/dev.mjs
fi

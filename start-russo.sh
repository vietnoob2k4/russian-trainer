#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [[ "${1:-}" == "--prod" ]]; then
  port=4173
  if command -v lsof >/dev/null 2>&1; then
    mapfile -t port_pids < <(lsof -nP -t -iTCP:"$port" -sTCP:LISTEN | sort -u)
    if ((${#port_pids[@]})); then
      echo "Đang dừng dịch vụ chiếm cổng $port (PID: ${port_pids[*]})..."
      for pid in "${port_pids[@]}"; do
        kill -TERM "$pid" 2>/dev/null || true
      done
      for ((attempt = 0; attempt < 50; attempt++)); do
        remaining=()
        for pid in "${port_pids[@]}"; do
          kill -0 "$pid" 2>/dev/null && remaining+=("$pid") || true
        done
        ((${#remaining[@]})) || break
        sleep 0.1
      done
      if ((${#remaining[@]})); then
        kill -KILL "${remaining[@]}" 2>/dev/null || true
        sleep 0.2
      fi
    fi
  fi
  npm run build
  exec npm run start:prod
fi

exec npm start

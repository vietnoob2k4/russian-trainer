#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

port=4173
if ! command -v lsof >/dev/null 2>&1; then
  echo "Cần cài lsof để tự dừng dịch vụ đang chiếm cổng $port." >&2
  exit 1
fi

mapfile -t port_pids < <(lsof -nP -t -iTCP:"$port" -sTCP:LISTEN | sort -u)
if ((${#port_pids[@]})); then
  echo "Đang dừng dịch vụ chiếm cổng $port (PID: ${port_pids[*]})..."
  for pid in "${port_pids[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      kill -TERM "$pid"
    fi
  done

  # Give the current server five seconds to shut down cleanly.
  for ((attempt = 0; attempt < 50; attempt++)); do
    remaining=()
    for pid in "${port_pids[@]}"; do
      if kill -0 "$pid" 2>/dev/null; then
        remaining+=("$pid")
      fi
    done
    ((${#remaining[@]})) || break
    sleep 0.1
  done
  if ((${#remaining[@]})); then
    echo "Buộc dừng tiến trình chưa thoát (PID: ${remaining[*]})..."
    kill -KILL "${remaining[@]}"
    sleep 0.2
  fi
fi

if lsof -nP -t -iTCP:"$port" -sTCP:LISTEN >/dev/null; then
  echo "Không thể giải phóng cổng $port. Hãy kiểm tra quyền dừng tiến trình." >&2
  exit 1
fi

npm run build
exec npm start

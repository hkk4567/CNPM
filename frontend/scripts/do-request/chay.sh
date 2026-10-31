#!/usr/bin/env bash
# Chạy bộ đo: bash scripts/do-request/chay.sh <nhãn>      (nhãn: baseline, sau-buoc-1, ...)
# Chạy kiểm tra tích hợp cache: bash scripts/do-request/chay.sh kiem-tra
# Tự build frontend, mở vite preview cổng 4173, chạy đo, rồi tắt preview. Không cần backend/MySQL.
set -e
cd "$(dirname "$0")/../.."          # -> thư mục frontend/
[ -d node_modules ] || npm ci --no-audit --no-fund
npm run build --silent
# Cổng 4173 đang có server khác thì DỪNG: nếu không, vite preview mới không bind được và bộ đo âm thầm chạy trên bản build CŨ của server kia.
if curl -sf -m 2 http://localhost:4173 >/dev/null; then echo "Cổng 4173 đang bị chiếm (vite preview cũ?). Tắt nó rồi chạy lại." >&2; exit 1; fi
# Chạy node trực tiếp (không qua npx) để $! là chính tiến trình vite, trap mới tắt được nó; qua npx thì tiến trình con còn sống sau khi script kết thúc.
node node_modules/vite/bin/vite.js preview --port 4173 --strictPort >/dev/null 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null' EXIT
for i in $(seq 1 30); do curl -sf http://localhost:4173 >/dev/null && break; sleep 0.5; done
if [ "$1" = "kiem-tra" ]; then node scripts/do-request/kiem-tra-cache-ca.mjs && node scripts/do-request/kiem-tra-cache-du-lieu-chung.mjs && node scripts/do-request/kiem-tra-tim-kiem-cuc-bo.mjs && node scripts/do-request/kiem-tra-danh-sach-con-lai.mjs && node scripts/do-request/kiem-tra-dong-bo.mjs && node scripts/do-request/kiem-tra-cong-thuc.mjs; else node scripts/do-request/dem-request.mjs "${1:-thu}"; fi

#!/usr/bin/env bash
# Chạy frontend/scripts/smoke-ui.mjs (90 phép kiểm giao diện, dùng dữ liệu giả, KHÔNG cần backend/MySQL). Dùng: bash scripts/chay-smoke.sh [nhãn]
# Làm: build frontend, mở vite preview cổng 4173, chạy smoke qua BẢN SAO TẠM (chỉ đổi dòng import playwright để chạy được cả khi playwright cài toàn cục),
# ảnh chụp ghi vào thư mục tạm, rồi tắt preview. Báo LỖI nếu smoke chết giữa chừng (không chỉ in số ok): lần trước số "ok=4" từng bị đọc nhầm là đạt.
# Cần playwright (npm i -D playwright trong frontend, hoặc cài toàn cục + NODE_PATH) và chromium.
set -e
GOC="$(cd "$(dirname "$0")/.." && pwd)"; FE="$GOC/frontend"
NHAN="${1:-smoke}"; TMP="$(mktemp -d)"
sed 's#^import { chromium } from .playwright.;#import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");#' "$FE/scripts/smoke-ui.mjs" > "$TMP/smoke-ui.mjs"
cd "$FE" && npm run build --silent
if curl -sf -m 2 http://localhost:4173 >/dev/null; then echo 'Cổng 4173 đang bị chiếm (vite preview cũ?). Tắt nó rồi chạy lại.' >&2; exit 1; fi
node node_modules/vite/bin/vite.js preview --port 4173 --strictPort >/dev/null 2>&1 & PID=$!
trap 'kill $PID 2>/dev/null' EXIT
for i in $(seq 1 30); do curl -sf http://localhost:4173 >/dev/null && break; sleep 0.5; done
node "$TMP/smoke-ui.mjs" > "$TMP/$NHAN.log" 2>&1 || true
if grep -qE 'TimeoutError|triggerUncaughtException|^Error' "$TMP/$NHAN.log"; then echo "[$NHAN] SMOKE BỊ DỪNG GIỮA CHỪNG, KHÔNG TÍNH LÀ ĐẠT (log: $TMP/$NHAN.log)" >&2; tail -8 "$TMP/$NHAN.log" >&2; exit 1; fi
echo "[$NHAN] ok=$(grep -c '^ok' "$TMP/$NHAN.log") fail=$(grep -c '^FAIL' "$TMP/$NHAN.log")"; grep '^FAIL' "$TMP/$NHAN.log" | head

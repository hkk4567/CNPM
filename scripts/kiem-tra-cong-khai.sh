#!/usr/bin/env bash
# Kiểm tra nhanh luồng web khách: xem menu (công khai) -> đặt khi CHƯA đăng nhập bị chặn -> đăng ký -> xem trước tiền/voucher -> đặt đơn có voucher -> đơn hiện ở phía nhân viên.
# Chạy: bash scripts/kiem-tra-cong-khai.sh   (cần MySQL bật + đã `cd backend && npm run db:init`; DB_USER/DB_PASSWORD/JWT_SECRET lấy từ backend/.env hoặc biến môi trường)
# Lưu ý: script TẠO 1 khách (SĐT ngẫu nhiên) + 1 order thật - chạy lại db:init nếu muốn dọn.
set -euo pipefail
cd "$(dirname "$0")/../backend"
export PORT="${PORT:-3055}"
node src/server.js >/tmp/cong-khai-srv.log 2>&1 &
SRV=$!; trap 'kill $SRV 2>/dev/null || true' EXIT
sleep 3
API="http://localhost:$PORT/api"; J='content-type: application/json'
SDT="09$(printf '%08d' $((RANDOM*RANDOM % 100000000)))"
echo "--- menu công khai (không cần đăng nhập)"; curl -s "$API/cong-khai/menu" | head -c 160; echo
echo "--- đặt hàng khi chưa đăng nhập (kỳ vọng 401)"
curl -s -o /dev/null -w "HTTP %{http_code}\n" -X POST "$API/cong-khai/dat-hang" -H "$J" -d '{"items":[{"ma_san_pham":1,"so_luong":1}]}'
echo "--- đăng ký $SDT"
TOKEN=$(curl -s -X POST "$API/cong-khai/dang-ky" -H "$J" -d "{\"ten_khach_hang\":\"Khách thử\",\"so_dien_thoai\":\"$SDT\",\"mat_khau\":\"Matkhau123\"}" | python3 -c "import sys,json;print(json.load(sys.stdin)['data']['token'])")
ITEMS='[{"ma_san_pham":1,"so_luong":3,"ghi_chu":"ít đường"}]'
AUTH="authorization: Bearer $TOKEN"
echo "--- xem trước tiền KHÔNG voucher"; curl -s -X POST "$API/cong-khai/dat-hang/xem-truoc" -H "$J" -H "$AUTH" -d "{\"items\":$ITEMS}"; echo
echo "--- xem trước với voucher CHAOBAN (voucher mẫu: 10%, đơn từ 50.000đ, mỗi khách 1 lần)"; curl -s -X POST "$API/cong-khai/dat-hang/xem-truoc" -H "$J" -H "$AUTH" -d "{\"items\":$ITEMS,\"ma_code\":\"chaoban\"}"; echo
echo "--- voucher HETHAN (kỳ vọng lỗi 409 VOUCHER_HET_HAN, không tạo đơn)"; curl -s -X POST "$API/cong-khai/dat-hang" -H "$J" -H "$AUTH" -d "{\"items\":$ITEMS,\"ma_code\":\"HETHAN\"}"; echo
echo "--- đặt đơn với voucher CHAOBAN"; curl -s -X POST "$API/cong-khai/dat-hang" -H "$J" -H "$AUTH" -d "{\"items\":$ITEMS,\"ma_code\":\"CHAOBAN\"}"; echo
echo "--- đặt tiếp đơn thứ 2 cũng dùng CHAOBAN (kỳ vọng 409 VOUCHER_DANG_GIU_O_DON_KHAC)"; curl -s -X POST "$API/cong-khai/dat-hang" -H "$J" -H "$AUTH" -d "{\"items\":$ITEMS,\"ma_code\":\"CHAOBAN\"}"; echo
NV=$(curl -s -X POST "$API/auth/dang-nhap" -H "$J" -d '{"ten_dang_nhap":"nhanvien","mat_khau":"Nhanvien@123"}' | python3 -c "import sys,json;print(json.load(sys.stdin)['data']['token'])")
echo "--- hóa đơn phía nhân viên (đơn online: dang_pha_che)"
curl -s "$API/hoa-don" -H "authorization: Bearer $NV" | python3 -c "
import sys,json
for h in json.load(sys.stdin)['data']: print(h['ma_hoa_don'],h['so_thu_tu'],h['trang_thai'],h['ten_nhan_vien'],h['ten_khach_hang'],h['tong_tien'])"
echo "--- màn Order online của nhân viên (GET /hoa-don/online)"
curl -s "$API/hoa-don/online" -H "authorization: Bearer $NV" | python3 -c "
import sys,json
for h in json.load(sys.stdin)['data']: print('#',h['so_thu_tu'],h['trang_thai'],h['ten_khach_hang'],h['so_dien_thoai_khach'],'phải trả',h['uu_dai']['tong_phai_tra'])"
MA=$(curl -s "$API/hoa-don/online" -H "authorization: Bearer $NV" | python3 -c "import sys,json;print(json.load(sys.stdin)['data'][0]['ma_hoa_don'])")
echo "--- bấm \"Phục vụ đơn này\" (kỳ vọng da_phuc_vu + tên nhân viên)"
curl -s -X POST "$API/hoa-don/$MA/phuc-vu" -H "authorization: Bearer $NV" | python3 -c "
import sys,json
d=json.load(sys.stdin)['data']; print(d['trang_thai'],d['ten_nhan_vien_phuc_vu'],d['thoi_gian_phuc_vu'])"
echo "--- bấm lần 2 (kỳ vọng 409 ORDER_DA_PHUC_VU)"; curl -s -X POST "$API/hoa-don/$MA/phuc-vu" -H "authorization: Bearer $NV"; echo
echo "--- token khách gọi API nhân viên (kỳ vọng 401)"; curl -s -o /dev/null -w "HTTP %{http_code}\n" "$API/hoa-don/online" -H "$AUTH"

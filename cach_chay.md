# Hệ thống quản lý quán cà phê

Node.js (backend Express 5 + frontend React/Vite + mobile Expo) và XAMPP (MySQL/MariaDB).
Tài liệu: thư mục `docs/` (có sơ đồ CSDL `docs/cafe_erd.png`). Cấu trúc và nhật ký từng bước: `NOTES.md`.

```
backend/   API Express + zod + JWT (cổng 3000)        frontend/  web quản lý admin/quản lý (Vite, cổng 5173)
mobile/    app nhân viên Expo (gọi món, order, lịch)  database/  schema.sql + seed.sql   scripts/  db-init, hash-password
```

## Yêu cầu
Node.js >= 20, MySQL/MariaDB đang chạy (XAMPP: bật MySQL), điện thoại cài Expo Go (nếu chạy mobile trên máy thật).

## 1. Backend + CSDL (làm đầu tiên)
```bash
cd backend
cp .env.example .env     # sửa DB_USER, DB_PASSWORD, JWT_SECRET (CORS_ORIGIN đã có cổng 5173 và 8081)
npm install
npm run db:init          # XÓA và tạo lại toàn bộ bảng + dữ liệu DEMO đầy đủ (schema + seed + du-lieu-bo-sung: 30 món, 10 nhân viên, 28 hóa đơn lịch sử...)
npm run db:test          # XÓA và tạo lại, chỉ dữ liệu mẫu tối thiểu (schema + seed) - dùng trước khi chạy npm test
npm start                # http://localhost:3000   (npm run dev: tự khởi động lại khi sửa code)
```
Nếu `db:init` báo `Access denied` với root: tạo user riêng rồi điền vào `.env`, hoặc chạy `DB_USER=<user> DB_PASSWORD=<mật khẩu> npm run db:init`.

## 2. Web (khách + quản lý, cùng một ứng dụng Vite)
```bash
cd frontend
npm install
npm run dev
```
- `http://localhost:5173/` → **trang khách** (mặc định): ai vào cũng xem được menu; đăng nhập/đăng ký khách mới thêm giỏ, đặt hàng, dùng voucher.
- `http://localhost:5173/quan-ly` → **web quản lý** (nhân viên/quản lý đăng nhập; mọi trang nằm dưới `/quan-ly/...`).
- Script kiểm tra giao diện (`frontend/scripts/*.mjs`) mặc định trỏ `http://localhost:4173/quan-ly` (`npm run build && npx vite preview`).
- Khi triển khai tĩnh, máy chủ web cần trả `index.html` cho mọi đường dẫn (SPA fallback), gồm cả `/quan-ly/*`.
Mặc định Vite chuyển `/api` sang `http://localhost:3000`; chỉ cần `frontend/.env` (xem `.env.example`) khi backend ở địa chỉ khác.

## 3. Mobile (nhân viên)
```bash
cd mobile
npm install
cp .env.example .env     # chỉ cần khi dùng điện thoại thật
npx expo start           # quét QR bằng Expo Go; bấm a (Android) / i (iOS) / w (web)
```
Địa chỉ backend (chọn một):
- **Điện thoại thật:** `.env` đặt `EXPO_PUBLIC_API_URL=http://<IP máy tính>:3000/api`, hoặc nhập `192.168.1.10:3000` ở màn đăng nhập, mục **Máy chủ**. Điện thoại và máy tính cùng Wi-Fi; Windows mở cổng 3000 trong tường lửa.
- **Android emulator:** mặc định `http://10.0.2.2:3000/api`. **iOS simulator / web:** `http://localhost:3000/api`.

Chạy bản web của app: `npx expo start --web` (cổng 8081). Chi tiết và kiểm thử: `mobile/README.md`.

## Nâng cấp CSDL ĐÃ CÓ DỮ LIỆU (không chạy `db:init` vì sẽ xóa dữ liệu)
Chạy lần lượt, mỗi file **một lần** (chạy lại sẽ báo trùng cột):
```bash
mysql -u root -p cafe_management < database/migration-dat-hang-online.sql   # tài khoản khách, order online, nhân viên phục vụ
mysql -u root -p cafe_management < database/migration-anh-san-pham.sql       # cột ảnh sản phẩm
```
Ảnh sản phẩm nằm ở `backend/uploads/san-pham/` (giữ lại khi cập nhật/triển khai; đổi chỗ bằng biến `UPLOAD_DIR`).

## Luồng đặt hàng online (thử nhanh)
1. Web khách `http://localhost:5173/` → Sign up/Login → thêm món → giỏ → nhập voucher (mẫu `CHAOBAN`) → Áp dụng → Gửi đơn (nhận số thứ tự).
2. App mobile nhân viên → tab **Order online** → chạm đơn → **Phục vụ đơn này** → khách trả tiền tại quầy, nhân viên thanh toán ở chi tiết order.
3. Quản lý ảnh món: `http://localhost:5173/quan-ly/san-pham` → chọn món → Chọn ảnh.
4. Kiểm tra bằng dòng lệnh: `bash scripts/kiem-tra-cong-khai.sh` (cần backend + DB đã `db:init`).

## Tài khoản mẫu (sau `db:init` hoặc `db:test`)
| Vai trò | Tên đăng nhập | Mật khẩu |
|---|---|---|
| Admin | `admin` | `Admin@123` |
| Quản lý | `quanly` | `Quanly@123` |
| Nhân viên | `nhanvien` | `Nhanvien@123` |
| Nhân viên (chỉ có sau `db:init`) | `giahan` / `minhkhoa` / `hoanglong` / `ngoclinh` | `HanCafe2026` / `KhoaCafe2026` / `LongCafe2026` / `LinhCafe2026` |
| Nhân viên (chỉ có sau `db:init`) | `minhtuan`, `thanhthao` (`nghiviec` là nhân viên nghỉ việc, không đăng nhập được) | `Nhanvien@123` |

Nhân viên còn có 4 tài khoản trong `account.md`. Web quản lý chỉ dành cho admin/quản lý; mobile đăng nhập được mọi vai trò.

## Thử khuyến mãi hóa đơn và voucher
- Web: **Khuyến mãi** có 3 tab (Theo sản phẩm / Theo hóa đơn / Voucher), có tìm nâng cao.
- Mobile: mở order đang mở, **Gắn khách**, rồi **Nhập voucher**. Mã mẫu: `CHAOBAN` (10%, đơn từ 50.000đ, mỗi khách 1 lần), `GIAM20K` (20.000đ, đơn từ 100.000đ, mỗi khách 1 lần mỗi 30 ngày); `HETHAN` đã hết hạn.
- Thứ tự giảm: khuyến mãi sản phẩm → 1 khuyến mãi hóa đơn tốt nhất → 1 voucher.

## Kiểm thử
```bash
cd backend  && npm run db:test && DB_USER=<user> DB_PASSWORD=<mật khẩu> JWT_SECRET=<bất kỳ> npm test   # dùng CSDL thật; test cần đúng dữ liệu của db:test (KHÔNG chạy sau db:init vì dữ liệu demo làm 6 file test lỗi)
cd frontend && npm test                                                              # unit; smoke giao diện: scripts/smoke-ui.mjs (cần playwright)
cd mobile   && npm run kiem-tra && npm run lint
```

-- Nâng cấp CSDL ĐÃ CÓ DỮ LIỆU lên bản có web khách hàng (không cần chạy lại db:init, không mất dữ liệu).
-- Chạy MỘT LẦN (chạy lại sẽ báo "Duplicate column"): phpMyAdmin > chọn CSDL cafe_management > tab SQL > dán > Thực hiện.
-- Hoặc: mysql -u root cafe_management < database/migration-dat-hang-online.sql
-- Nếu chạy `npm run db:init` (tạo lại từ schema.sql) thì KHÔNG cần file này.

ALTER TABLE KhachHang
  ADD COLUMN mat_khau_hash VARCHAR(100) NULL AFTER diem_tich_luy;            -- NULL = khách tạo tại quầy, chưa có tài khoản online

ALTER TABLE HoaDon
  ADD COLUMN nguon ENUM('quay','online') NOT NULL DEFAULT 'quay' AFTER ma_voucher,
  ADD COLUMN ma_nhan_vien_phuc_vu INT NULL AFTER nguon,
  ADD COLUMN thoi_gian_phuc_vu DATETIME NULL AFTER ma_nhan_vien_phuc_vu,
  ADD KEY idx_hoadon_nguon (nguon, trang_thai),
  ADD CONSTRAINT fk_hoadon_nv_phucvu FOREIGN KEY (ma_nhan_vien_phuc_vu) REFERENCES NhanVien(ma_nhan_vien);

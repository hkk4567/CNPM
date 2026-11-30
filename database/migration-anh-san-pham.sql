-- Thêm cột ảnh cho sản phẩm (DB đã có dữ liệu). Chạy 1 lần: mysql -u root -p cafe_management < database/migration-anh-san-pham.sql
-- Cột chỉ lưu TÊN FILE; file nằm ở backend/uploads/san-pham/ và được phục vụ tại /uploads/san-pham/<tên file>.
ALTER TABLE SanPham ADD COLUMN hinh_anh VARCHAR(100) NULL AFTER trang_thai;

-- Thêm cột mô tả cho sản phẩm (DB đã có dữ liệu). Chạy MỘT LẦN (chạy lại sẽ báo "Duplicate column"):
--   mysql -u root --default-character-set=utf8mb4 cafe_management < database/migration-mo-ta-san-pham.sql
-- Hoặc phpMyAdmin > chọn CSDL cafe_management > tab SQL > dán > Thực hiện.
-- Nếu chạy `npm run db:init` (tạo lại từ schema.sql + seed.sql) thì KHÔNG cần file này.
-- Cột mo_ta: mô tả ngắn (tối đa 500 ký tự), NULL = chưa có; hiển thị ở trang khách và sửa được ở màn Sản phẩm của web quản lý.

ALTER TABLE SanPham
  ADD COLUMN mo_ta VARCHAR(500) NULL AFTER hinh_anh;

-- Mô tả mẫu cho 8 món của seed.sql (chỉ điền khi chưa có mô tả nên không đè nội dung bạn đã nhập)
UPDATE SanPham SET mo_ta = CASE ten_san_pham
  WHEN 'Cà phê đen'        THEN 'Cà phê phin đậm đà, vị đắng nhẹ và hậu ngọt, uống nóng hoặc với đá.'
  WHEN 'Cà phê sữa'        THEN 'Cà phê đậm vị pha cùng sữa đặc béo ngọt, món quen thuộc của người Việt.'
  WHEN 'Bạc xỉu'           THEN 'Nhiều sữa, ít cà phê: vị dịu, béo và dễ uống cho người mới làm quen với cà phê.'
  WHEN 'Trà đào cam sả'    THEN 'Trà đen ủ lạnh cùng đào miếng, cam tươi và sả thơm, thanh mát giải nhiệt.'
  WHEN 'Trà sữa trân châu' THEN 'Trà sữa đậm vị với trân châu đen dai mềm nấu mỗi ngày.'
  WHEN 'Sinh tố bơ'        THEN 'Bơ sáp xay mịn với sữa, béo thơm tự nhiên, không dùng hương liệu.'
  WHEN 'Bánh tiramisu'     THEN 'Bánh tiramisu mềm mịn, vị cà phê và cacao, ăn kèm đồ uống rất hợp.'
  WHEN 'Croissant'         THEN 'Bánh sừng bò bơ giòn xốp nhiều lớp, dùng ngon nhất khi còn ấm.'
END
WHERE mo_ta IS NULL AND ten_san_pham IN ('Cà phê đen','Cà phê sữa','Bạc xỉu','Trà đào cam sả','Trà sữa trân châu','Sinh tố bơ','Bánh tiramisu','Croissant');

-- Mô tả mẫu cho 20 món của du-lieu-bo-sung.sql (nếu bạn đã nạp file đó)
UPDATE SanPham SET mo_ta = CASE ten_san_pham
  WHEN 'Americano' THEN 'Espresso pha loãng với nước nóng, vị cà phê rõ, sạch và ít đắng gắt.'
  WHEN 'Latte' THEN 'Espresso mượt hòa cùng sữa nóng đánh bông, vị béo nhẹ và hậu ngọt.'
  WHEN 'Cappuccino' THEN 'Espresso, sữa nóng và lớp bọt sữa dày mịn, rắc bột cacao.'
  WHEN 'Cà phê muối' THEN 'Cà phê sữa phủ lớp kem muối mặn nhẹ, cân bằng vị đắng và béo.'
  WHEN 'Cold Brew' THEN 'Cà phê ủ lạnh nhiều giờ, vị êm, ít chua, uống cùng đá.'
  WHEN 'Matcha Latte' THEN 'Bột matcha Nhật pha cùng sữa tươi, vị trà xanh thơm và béo dịu.'
  WHEN 'Trà vải' THEN 'Trà hoa hồng cùng vải thiều ngọt thanh, thơm mát.'
  WHEN 'Trà chanh mật ong' THEN 'Trà chanh tươi cùng mật ong, chua ngọt cân bằng, giải khát.'
  WHEN 'Trà dâu tây' THEN 'Trà trái cây với dâu tây tươi, vị chua ngọt tươi mát.'
  WHEN 'Trà nhiệt đới' THEN 'Trà kết hợp dứa, cam và xoài, hương vị trái cây nhiệt đới.'
  WHEN 'Matcha đá xay' THEN 'Matcha xay cùng đá và sữa, phủ kem tươi, mát lạnh.'
  WHEN 'Chocolate đá xay' THEN 'Chocolate đậm vị xay đá mịn, phủ kem tươi và sốt chocolate.'
  WHEN 'Cà phê đá xay' THEN 'Cà phê xay cùng đá và sữa, vị đậm, lạnh sảng khoái.'
  WHEN 'Nước cam tươi' THEN 'Cam vắt tươi nguyên chất, ít đường, giàu vitamin C.'
  WHEN 'Nước ép ổi' THEN 'Ổi chín xay lấy nước, thơm, ngọt dịu, uống lạnh.'
  WHEN 'Nước ép dưa hấu' THEN 'Dưa hấu tươi ép nguyên chất, ngọt mát giải nhiệt.'
  WHEN 'Cheesecake' THEN 'Bánh phô mai nướng mềm mịn, đế bánh quy bơ thơm.'
  WHEN 'Cookie chocolate' THEN 'Bánh quy nướng giòn ngoài, mềm trong, nhiều chocolate chip.'
  WHEN 'Muffin việt quất' THEN 'Bánh muffin xốp mềm với việt quất, hợp ăn sáng.'
  WHEN 'Bánh mì bơ tỏi' THEN 'Bánh mì nướng bơ tỏi giòn thơm, ăn nóng.'
END
WHERE mo_ta IS NULL AND ten_san_pham IN ('Americano','Latte','Cappuccino','Cà phê muối','Cold Brew','Matcha Latte','Trà vải','Trà chanh mật ong','Trà dâu tây','Trà nhiệt đới','Matcha đá xay','Chocolate đá xay','Cà phê đá xay','Nước cam tươi','Nước ép ổi','Nước ép dưa hấu','Cheesecake','Cookie chocolate','Muffin việt quất','Bánh mì bơ tỏi');

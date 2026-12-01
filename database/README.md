# Cơ sở dữ liệu

XAMPP: bật MySQL, mở phpMyAdmin, import `schema.sql` rồi `seed.sql` (charset utf8mb4).

## Dữ liệu thử lịch sử ca làm việc
`du-lieu-lich-su-ca.sql` (chạy sau seed.sql và du-lieu-bo-sung.sql): thêm 14 ngày phân công TRƯỚC hôm nay để thử quy tắc "ca của ngày đã qua là lịch sử, không được xóa". Chạy lại nhiều lần an toàn (INSERT IGNORE); sang ngày mới, chạy lại để có thêm lịch sử gần nhất.

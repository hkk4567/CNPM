-- Dữ liệu mẫu LỊCH SỬ ca làm việc để thử quy tắc "ca của ngày đã qua không được xóa".
-- Thêm phân công cho 14 ngày TRƯỚC hôm nay (tính theo CURDATE() nên lúc nào chạy cũng là ngày quá khứ), mỗi ngày đủ 3 ca, xoay vòng 5 nhân viên.
-- Chạy SAU seed.sql và du-lieu-bo-sung.sql (cần 3 ca mẫu và các nhân viên có SĐT 0900000003, 0909990011..14).
-- An toàn khi chạy lại: INSERT IGNORE (khóa chính ma_nhan_vien + ma_ca + ngay_lam chặn trùng).
-- Cách thử: Nhân sự -> Lịch làm việc -> bấm "‹" lùi về tuần trước: các ca đã qua không có nút × (không gỡ được); hôm nay và tương lai vẫn có nút ×.
-- Thử bằng API: DELETE /api/nhan-su/phan-cong?ma_nhan_vien=..&ma_ca=..&ngay_lam=<ngày đã qua> -> 409 PHAN_CONG_DA_QUA.

INSERT IGNORE INTO PhanCong (ma_nhan_vien, ma_ca, ngay_lam)
SELECT n.ma_nhan_vien, c.ma_ca, CURDATE() - INTERVAL d.so DAY
FROM (
  SELECT 1 AS so UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL
  SELECT 8 UNION ALL SELECT 9 UNION ALL SELECT 10 UNION ALL SELECT 11 UNION ALL SELECT 12 UNION ALL SELECT 13 UNION ALL SELECT 14
) d
JOIN (
  SELECT 'Ca sáng' AS ten_ca, 0 AS stt_ca UNION ALL
  SELECT 'Ca chiều', 1 UNION ALL
  SELECT 'Ca tối', 2
) k
JOIN (
  SELECT '0909990011' AS sdt, 0 AS stt UNION ALL
  SELECT '0909990012', 1 UNION ALL
  SELECT '0909990013', 2 UNION ALL
  SELECT '0909990014', 3 UNION ALL
  SELECT '0900000003', 4
) s ON s.stt = (d.so + k.stt_ca) % 5
JOIN NhanVien n ON n.so_dien_thoai = s.sdt
JOIN CaLamViec c ON c.ten_ca = k.ten_ca;

// Tìm kiếm "tương đối" theo tên: không phân biệt hoa/thường, dấu VÀ chữ đ/Đ (gõ "duong" ra "Đường").
// Vì sao cần: collation utf8mb4_unicode_ci bỏ dấu và hoa/thường nhưng coi 'đ' là chữ riêng (đã kiểm trên MariaDB 10.11 bằng scripts/kiem-tra-collation.js).
// Cách làm: ở CỘT đổi đ/Đ -> d/D bằng REPLACE, ở TỪ KHÓA cũng đổi như vậy, phần còn lại để collation lo. Frontend (utils/tim-kiem.js, DUNG_D_GACH = true)
// chuẩn hóa giống hệt nên tìm cục bộ và tìm ở máy chủ cho cùng kết quả.
const escapeLike = s => s.replace(/[\\%_]/g, '\\$&');
const boD = s => s.replace(/đ/g, 'd').replace(/Đ/g, 'D');

// Mẫu cho LIKE: %từ khóa%, đã escape % _ \ và đổi đ -> d.
const mauLike = tuKhoa => `%${escapeLike(boD(String(tuKhoa)))}%`;
// Biểu thức SQL cho cột: dùng `${khongD('ten_cot')} LIKE ?` cùng với mauLike(...). Tên cột do code truyền vào, KHÔNG bao giờ lấy từ người dùng.
const khongD = cot => `REPLACE(REPLACE(${cot}, 'đ', 'd'), 'Đ', 'D')`;

module.exports = { escapeLike, mauLike, khongD };

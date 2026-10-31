// Tìm kiếm cục bộ (Bước 3): mô phỏng `LIKE '%từ khóa%'` của backend trên collation utf8mb4_unicode_ci (không phân biệt hoa/thường và dấu).
// Backend chạy: WHERE ten LIKE '%k%' với k đã escape % _ \ (khớp theo nghĩa đen) -> ở đây là `includes` trên chuỗi đã chuẩn hóa.
//
// utf8mb4_unicode_ci KHÔNG tự coi 'đ' = 'd' (đã kiểm trên MariaDB 10.11), nên BACKEND tự đổi đ -> d ở cả cột lẫn từ khóa (backend/src/utils/tim-kiem.js)
// và frontend làm giống hệt: DUNG_D_GACH = true. Hai bên phải luôn cùng giá trị; scripts/kiem-tra-collation.js đối chiếu bằng chính câu SQL của backend.
// Còn lệch đã biết: dữ liệu LƯU ở dạng tổ hợp NFD (hiếm) thì DB không khớp 'nguyen' nhưng frontend khớp (frontend dễ tính hơn, không bỏ sót).
export const DUNG_D_GACH = true;

export function chuanHoa(s) {
  let r = String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (DUNG_D_GACH) r = r.replace(/đ/g, 'd');
  return r;
}

// Chuẩn hóa từng trường của một dòng đúng 1 lần (dòng là object ổn định giữa các lần gõ) để mỗi phím bấm chỉ còn việc so chuỗi.
const boNho = new WeakMap();
const truongChuan = (dong, truong) => {
  let m = boNho.get(dong);
  if (!m) { m = {}; boNho.set(dong, m); }
  return truong.map(t => (m[t] ??= chuanHoa(dong[t])));
};

// Dòng có khớp từ khóa (đã chuẩn hóa) ở BẤT KỲ trường nào trong `truong` không. Từ khóa rỗng = khớp hết. Trường null/undefined = không khớp.
export const khopTuKhoa = (dong, truong, tuKhoaChuan) => !tuKhoaChuan || truongChuan(dong, truong).some(v => v.includes(tuKhoaChuan));

// Bộ lọc bằng nhau kiểu { trang_thai: 'dang_lam', quyen_truy_cap: '' }: giá trị rỗng = không lọc. So sánh theo chuỗi (query string vs số).
export const khopBoLoc = (dong, boLoc) => Object.entries(boLoc).every(([k, v]) => v === '' || v == null || String(dong[k]) === String(v));

export const catTrang = (ds, trang, moiTrang) => ds.slice((trang - 1) * moiTrang, trang * moiTrang);

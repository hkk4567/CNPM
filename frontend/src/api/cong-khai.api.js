// API trang khách (công khai): menu xem tự do; đăng ký/đăng nhập/đổi mật khẩu/đặt hàng/voucher cần token KHÁCH.
// Token khách lưu khóa riêng ('khach_token'), tách hẳn token nhân viên ('cafe_token') của trang quản lý.
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const KHOA = 'khach_token';
// 401 do nhập sai (không phải hết phiên) -> không đăng xuất
const LOI_401_BINH_THUONG = new Set(['SAI_THONG_TIN', 'SAI_MAT_KHAU_CU']);

export class LoiKhach extends Error {
  constructor(status, ma, thongBao, chiTiet) { super(thongBao); this.status = status; this.ma = ma; this.chiTiet = chiTiet; }
}
export const tokenKhach = {
  lay() { try { return localStorage.getItem(KHOA); } catch { return null; } },
  dat(t) { try { localStorage.setItem(KHOA, t); } catch { /* bỏ qua */ } },
  xoa() { try { localStorage.removeItem(KHOA); } catch { /* bỏ qua */ } },
};
let khiHetPhien = null;
export const dangKyKhiHetPhienKhach = fn => { khiHetPhien = fn; };

// dayDu = true: trả cả phần ngoài `data` (tong_so_ban_ghi, trang, danh_muc, khoang_gia...) cho các API danh sách
async function goi(pt, duongDan, body, dayDu = false) {
  const headers = {};
  const token = tokenKhach.lay();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try { res = await fetch(`${BASE}/cong-khai${duongDan}`, { method: pt, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new LoiKhach(0, 'MAT_KET_NOI', 'Không kết nối được máy chủ. Vui lòng thử lại sau.'); }
  let json = null;
  try { json = await res.json(); } catch { /* không phải JSON */ }
  if (!res.ok || !json || json.ok === false) {
    const e = new LoiKhach(res.status, json?.loi || 'LOI_KHONG_RO', json?.thong_bao || `Lỗi ${res.status}`, json?.chi_tiet);
    if (res.status === 401 && token && !LOI_401_BINH_THUONG.has(e.ma)) { tokenKhach.xoa(); if (khiHetPhien) khiHetPhien(); }
    throw e;
  }
  return dayDu ? json : json.data;
}

// Ảnh sản phẩm do backend phục vụ (/uploads/...): ghép theo máy chủ API khi VITE_API_URL trỏ máy chủ khác.
export const urlAnh = p => (!p ? null : (/^https?:/.test(BASE) ? BASE.replace(/\/[^/]*$/, '') : '') + p);
export const layMenuCongKhai = () => goi('GET', '/menu');
export const dangKy = b => goi('POST', '/dang-ky', b);          // { ten_khach_hang, so_dien_thoai, mat_khau }
export const dangNhap = b => goi('POST', '/dang-nhap', b);      // { so_dien_thoai, mat_khau }
export const layToi = () => goi('GET', '/toi');
export const doiMatKhau = b => goi('POST', '/doi-mat-khau', b); // { mat_khau_cu, mat_khau_moi }
export const xemTruoc = b => goi('POST', '/dat-hang/xem-truoc', b); // { items, ma_code? }
export const datHang = b => goi('POST', '/dat-hang', b);        // { items, ma_code? }

// ---- trang Sản phẩm / Chi tiết / Đơn hàng ----
const qs = o => { const p = new URLSearchParams(); Object.entries(o || {}).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '' && v !== false) p.set(k, v === true ? '1' : v); }); const t = p.toString(); return t ? `?${t}` : ''; };
// ma_danh_muc: 1 mã hoặc chuỗi/mảng nhiều mã ("1,3" hoặc [1,3]) = lọc nhiều loại cùng lúc
// { tu_khoa, ma_danh_muc, gia_tu, gia_den, chi_con_hang, chi_giam_gia, sap_xep, trang, moi_trang } -> { data, tong_so_ban_ghi, trang, moi_trang, danh_muc, khoang_gia }
export const timSanPham = q => goi('GET', `/san-pham${qs({ ...q, ma_danh_muc: Array.isArray(q?.ma_danh_muc) ? q.ma_danh_muc.join(',') : q?.ma_danh_muc })}`, undefined, true);
export const layChiTietSanPham = ma => goi('GET', `/san-pham/${ma}`);        // kèm lien_quan[]
export const layDonHang = q => goi('GET', `/don-hang${qs(q)}`, undefined, true);   // { trang_thai, trang, moi_trang } (cần đăng nhập)
export const layChiTietDon = ma => goi('GET', `/don-hang/${ma}`);

// Lớp gọi API dùng chung: gắn Authorization, đọc { ok, data } / { ok:false, loi, thong_bao, chi_tiet }, ném ApiError khi lỗi.
import { nhanGhiCuaMinh } from './dong-bo.js';

const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const KHOA_TOKEN = 'cafe_token';

export const luuToken = {
  lay() { try { return localStorage.getItem(KHOA_TOKEN); } catch { return null; } },
  dat(t) { try { localStorage.setItem(KHOA_TOKEN, t); } catch { /* bỏ qua */ } },
  xoa() { try { localStorage.removeItem(KHOA_TOKEN); } catch { /* bỏ qua */ } },
};

export class ApiError extends Error {
  constructor(status, ma, thongBao, chiTiet) {
    super(thongBao);
    this.name = 'ApiError';
    this.status = status;
    this.ma = ma;
    this.chiTiet = chiTiet;
  }
}

// AuthContext đăng ký hàm này để tự đưa người dùng về trang đăng nhập khi token hết hạn (401)
let khiHetPhien = null;
export const dangKyKhiHetPhien = fn => { khiHetPhien = fn; };

function dungUrl(duongDan, query) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== undefined && v !== null && v !== '') qs.append(k, v);
  }
  const s = qs.toString();
  return `${BASE}${duongDan}${s ? `?${s}` : ''}`;
}

// Đường dẫn ảnh do backend trả (/uploads/...) -> địa chỉ dùng được. Khi VITE_API_URL trỏ máy chủ khác thì ghép theo máy chủ đó.
export const urlAnh = p => (!p ? null : (/^https?:/.test(BASE) ? BASE.replace(/\/[^/]*$/, '') : '') + p);

async function goi(phuongThuc, duongDan, { query, body, file } = {}) {
  const headers = {};
  const token = luuToken.lay();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (file) headers['Content-Type'] = file.type;   // tải file: gửi nguyên file làm body

  let res;
  try {
    res = await fetch(dungUrl(duongDan, query), { method: phuongThuc, headers, body: file || (body === undefined ? undefined : JSON.stringify(body)) });
  } catch {
    throw new ApiError(0, 'MAT_KET_NOI', 'Không kết nối được máy chủ. Hãy kiểm tra backend và MySQL (XAMPP) đã bật chưa.');
  }
  // Lần ghi của chính mình: báo cho dong-bo để lần hỏi phiên bản sau không coi là thay đổi của người khác
  if (phuongThuc !== 'GET') { const ph = res.headers.get('X-Phien-Ban'); if (ph) nhanGhiCuaMinh(ph); }
  let json = null;
  try { json = await res.json(); } catch { /* phản hồi không phải JSON */ }

  if (!res.ok || !json || json.ok === false) {
    const loi = new ApiError(res.status, json?.loi || 'LOI_KHONG_RO', json?.thong_bao || `Lỗi ${res.status}`, json?.chi_tiet);
    // 401 khi đang có token (không tính lỗi đăng nhập sai) = phiên hết hạn
    if (res.status === 401 && token && !duongDan.startsWith('/auth/dang-nhap') && !duongDan.startsWith('/auth/doi-mat-khau')) {
      luuToken.xoa();
      if (khiHetPhien) khiHetPhien();
    }
    throw loi;
  }
  return json;
}

// Tải file nhị phân (Excel...): trả { blob, tenFile }. Lỗi JSON { ok:false } của backend vẫn thành ApiError như các lệnh gọi khác.
export async function taiFile(duongDan, query) {
  const headers = {};
  const token = luuToken.lay();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try { res = await fetch(dungUrl(duongDan, query), { headers }); }
  catch { throw new ApiError(0, 'MAT_KET_NOI', 'Không kết nối được máy chủ. Hãy kiểm tra backend và MySQL (XAMPP) đã bật chưa.'); }
  if (!res.ok) {
    let json = null; try { json = await res.json(); } catch { /* không phải JSON */ }
    if (res.status === 401 && token) { luuToken.xoa(); if (khiHetPhien) khiHetPhien(); }
    throw new ApiError(res.status, json?.loi || 'LOI_KHONG_RO', json?.thong_bao || `Lỗi ${res.status}`, json?.chi_tiet);
  }
  const tenFile = /filename="?([^";]+)"?/.exec(res.headers.get('Content-Disposition') || '')?.[1] || 'tai-xuong';
  return { blob: await res.blob(), tenFile };
}

export const http = {
  get: async (p, query) => (await goi('GET', p, { query })).data,
  // Danh sách có phân trang: trả cả { data, tong_so_ban_ghi, trang, moi_trang }
  danhSach: (p, query) => goi('GET', p, { query }),
  post: async (p, body) => (await goi('POST', p, { body })).data,
  put: async (p, body) => (await goi('PUT', p, { body })).data,
  patch: async (p, body) => (await goi('PATCH', p, { body })).data,
  guiFile: async (p, file, query) => (await goi('POST', p, { file, query })).data, // gửi nguyên file làm body (POST), kèm query
  taiLen: async (p, file) => (await goi('PUT', p, { file })).data,
  xoa: async p => (await goi('DELETE', p)).data,
};

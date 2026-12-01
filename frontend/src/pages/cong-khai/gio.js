// Giỏ hàng dùng chung giữa trang chủ (có ngăn kéo giỏ) và các trang Sản phẩm / Chi tiết: lưu sessionStorage 'bw_gio' = { ma_san_pham: so_luong }.
const KHOA = 'bw_gio';
// Ghi chú theo từng món trong giỏ (vd. "ít đường, nhiều đá"): sessionStorage 'bw_gio_ghichu' = { ma_san_pham: "ghi chú" }. Mỗi món một ghi chú.
const KHOA_GC = 'bw_gio_ghichu';
export const GHI_CHU_TOI_DA = 100;
export const docGhiChu = () => { try { const v = sessionStorage.getItem(KHOA_GC); return v ? JSON.parse(v) : {}; } catch { return {}; } };
const ghiGhiChu = g => { try { sessionStorage.setItem(KHOA_GC, JSON.stringify(g)); } catch { /* bỏ qua */ } window.dispatchEvent(new Event('bw-gio')); };
export function datGhiChu(ma, chu) {
  const g = docGhiChu();
  if (chu && chu.trim()) g[ma] = chu.slice(0, GHI_CHU_TOI_DA); else delete g[ma];
  ghiGhiChu(g);
}
// Chỉ giữ ghi chú của các món còn trong giỏ
const giuGhiChuCuaGio = gio => { const g = docGhiChu(); const m = Object.fromEntries(Object.entries(g).filter(([ma]) => gio[ma])); if (Object.keys(m).length !== Object.keys(g).length) ghiGhiChu(m); };
export const docGio = () => { try { const v = sessionStorage.getItem(KHOA); return v ? JSON.parse(v) : {}; } catch { return {}; } };
const ghiGio = g => { try { sessionStorage.setItem(KHOA, JSON.stringify(g)); } catch { /* bỏ qua */ } window.dispatchEvent(new Event('bw-gio')); };
export const tongSoMon = (g = docGio()) => Object.values(g).reduce((t, n) => t + n, 0);
export function themVaoGio(ma, sl = 1) {
  const g = docGio();
  g[ma] = Math.min(99, (g[ma] || 0) + sl);
  ghiGio(g);
  return g[ma];
}

// Các thao tác dùng cho ngăn kéo giỏ (GioHang.jsx) ở các trang ngoài trang chủ
export function doiSoLuong(ma, d) {
  const g = docGio();
  const m = (g[ma] || 0) + d;
  if (m <= 0) delete g[ma]; else g[ma] = Math.min(99, m);
  ghiGio(g); giuGhiChuCuaGio(g);
}
export function xoaMon(ma) { const g = docGio(); delete g[ma]; ghiGio(g); giuGhiChuCuaGio(g); }
export const lamTrongGio = () => { ghiGio({}); giuGhiChuCuaGio({}); };

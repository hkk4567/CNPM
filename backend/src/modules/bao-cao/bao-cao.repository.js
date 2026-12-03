// bao-cao – truy vấn CHỈ ĐỌC. Doanh thu lấy từ HoaDonDaThanhToan (bảng snapshot bất biến, lọc theo NGÀY THANH TOÁN);
// chi tiết món lấy từ ChiTietHoaDon của chính các hóa đơn đó; chi phí nhập lấy từ PhieuNhap theo ngay_nhap.
const pool = require('../../config/db');
const { dieuKienNgay } = require('../../utils/loc-ngay');

const where = dk => (dk.length ? `WHERE ${dk.join(' AND ')}` : '');
// Biểu thức nhãn kỳ: ngày 'YYYY-MM-DD'; tuần = ngày THỨ HAI đầu tuần 'YYYY-MM-DD'; tháng 'YYYY-MM'; quý 'YYYY-Qn' (n = 1..4, sắp xếp chữ cái vẫn đúng thứ tự thời gian).
const NHAN_KY = {
  ngay: cot => `DATE_FORMAT(${cot}, '%Y-%m-%d')`,
  tuan: cot => `DATE_FORMAT(DATE(${cot}) - INTERVAL WEEKDAY(${cot}) DAY, '%Y-%m-%d')`,
  thang: cot => `DATE_FORMAT(${cot}, '%Y-%m')`,
  quy: cot => `CONCAT(YEAR(${cot}), '-Q', QUARTER(${cot}))`,
  nam: cot => `DATE_FORMAT(${cot}, '%Y')`,   // chỉ dùng cho sanPhamTheoKy (không nằm trong enum nhom của BC-01/BC-05)
};

// BC-01
async function doanhThuTheoKy(loc, nhom, conn = pool) {
  const { dk, tham } = dieuKienNgay('thoi_gian_thanh_toan', loc);
  const ky = NHAN_KY[nhom]('thoi_gian_thanh_toan');
  const [rows] = await conn.query(
    `SELECT ${ky} AS ky, COUNT(*) AS so_don, SUM(tong_tien) AS doanh_thu FROM HoaDonDaThanhToan ${where(dk)} GROUP BY ky ORDER BY ky`, tham);
  return rows.map(r => ({ ky: r.ky, so_don: Number(r.so_don), doanh_thu: Number(r.doanh_thu) }));
}
// BC-02: doanh_thu của dòng = so_luong * don_gia - giam_gia (giảm theo sản phẩm) - giam_gia_hd (phần giảm cấp hóa đơn đã phân bổ vào dòng), nên tổng các dòng = doanh thu hóa đơn
// xep_theo: 'so_luong' (mặc định, như cũ) hoặc 'doanh_thu' (top theo TỔNG THU). Chỉ nhận hai giá trị trong whitelist nên ghép vào ORDER BY an toàn.
const XEP_SP = { so_luong: 'so_luong DESC, doanh_thu DESC', doanh_thu: 'doanh_thu DESC, so_luong DESC' };
async function sanPhamBanChay(loc, top, xepTheo = 'so_luong', conn = pool) {
  const { dk, tham } = dieuKienNgay('p.thoi_gian_thanh_toan', loc);
  const [rows] = await conn.query(
    `SELECT s.ma_san_pham, s.ten_san_pham, SUM(c.so_luong) AS so_luong, SUM(c.so_luong * c.don_gia - c.giam_gia - c.giam_gia_hd) AS doanh_thu
     FROM ChiTietHoaDon c JOIN HoaDonDaThanhToan p ON p.ma_hoa_don = c.ma_hoa_don JOIN SanPham s ON s.ma_san_pham = c.ma_san_pham
     ${where(dk)} GROUP BY s.ma_san_pham, s.ten_san_pham ORDER BY ${XEP_SP[xepTheo]}, s.ma_san_pham ASC LIMIT ?`, [...tham, top]);
  return rows.map(r => ({ ...r, so_luong: Number(r.so_luong), doanh_thu: Number(r.doanh_thu) }));
}
// BC-02b: số ly + doanh thu của TỪNG sản phẩm theo từng kỳ (tháng/quý/năm) — cùng công thức doanh thu dòng món như BC-02. Trả mọi sản phẩm có bán; cắt top làm ở service.
async function sanPhamTheoKy(loc, nhom, conn = pool) {
  const { dk, tham } = dieuKienNgay('p.thoi_gian_thanh_toan', loc);
  const ky = NHAN_KY[nhom]('p.thoi_gian_thanh_toan');
  const [rows] = await conn.query(
    `SELECT s.ma_san_pham, s.ten_san_pham, ${ky} AS ky, SUM(c.so_luong) AS so_luong, SUM(c.so_luong * c.don_gia - c.giam_gia - c.giam_gia_hd) AS doanh_thu
     FROM ChiTietHoaDon c JOIN HoaDonDaThanhToan p ON p.ma_hoa_don = c.ma_hoa_don JOIN SanPham s ON s.ma_san_pham = c.ma_san_pham
     ${where(dk)} GROUP BY s.ma_san_pham, s.ten_san_pham, ky`, tham);
  return rows.map(r => ({ ...r, so_luong: Number(r.so_luong), doanh_thu: Number(r.doanh_thu) }));
}
// BC-03
async function doanhThuTheoDanhMuc(loc, conn = pool) {
  const { dk, tham } = dieuKienNgay('p.thoi_gian_thanh_toan', loc);
  const [rows] = await conn.query(
    `SELECT d.ma_danh_muc, d.ten_danh_muc, SUM(c.so_luong * c.don_gia - c.giam_gia - c.giam_gia_hd) AS doanh_thu
     FROM ChiTietHoaDon c JOIN HoaDonDaThanhToan p ON p.ma_hoa_don = c.ma_hoa_don
     JOIN SanPham s ON s.ma_san_pham = c.ma_san_pham JOIN DanhMuc d ON d.ma_danh_muc = s.ma_danh_muc
     ${where(dk)} GROUP BY d.ma_danh_muc, d.ten_danh_muc ORDER BY doanh_thu DESC, d.ma_danh_muc ASC`, tham);
  return rows.map(r => ({ ...r, doanh_thu: Number(r.doanh_thu) }));
}
// BC-04
async function theoPhuongThuc(loc, conn = pool) {
  const { dk, tham } = dieuKienNgay('thoi_gian_thanh_toan', loc);
  const [rows] = await conn.query(
    `SELECT phuong_thuc_thanh_toan AS phuong_thuc, COUNT(*) AS so_don, SUM(tong_tien) AS tong_tien FROM HoaDonDaThanhToan ${where(dk)}
     GROUP BY phuong_thuc_thanh_toan ORDER BY tong_tien DESC, phuong_thuc ASC`, tham);
  return rows.map(r => ({ phuong_thuc: r.phuong_thuc, so_don: Number(r.so_don), tong_tien: Number(r.tong_tien) }));
}
// BC-05: hai phép gom riêng (doanh thu / chi phí nhập) theo cùng nhãn kỳ; việc gộp theo kỳ làm ở service
async function chiPhiNhapTheoKy(loc, nhom, conn = pool) {
  const { dk, tham } = dieuKienNgay('ngay_nhap', loc);
  const ky = NHAN_KY[nhom]('ngay_nhap');
  const [rows] = await conn.query(`SELECT ${ky} AS ky, SUM(tong_tien_nhap) AS chi_phi_nhap FROM PhieuNhap ${where(dk)} GROUP BY ky ORDER BY ky`, tham);
  return rows.map(r => ({ ky: r.ky, chi_phi_nhap: Number(r.chi_phi_nhap) }));
}
// BC-06: nhân viên nhập order của hóa đơn (HoaDonDaThanhToan.ma_nhan_vien)
async function theoNhanVien(loc, conn = pool) {
  const { dk, tham } = dieuKienNgay('p.thoi_gian_thanh_toan', loc);
  const [rows] = await conn.query(
    `SELECT n.ma_nhan_vien, n.ho_ten, COUNT(*) AS so_don, SUM(p.tong_tien) AS doanh_thu
     FROM HoaDonDaThanhToan p JOIN NhanVien n ON n.ma_nhan_vien = p.ma_nhan_vien
     ${where(dk)} GROUP BY n.ma_nhan_vien, n.ho_ten ORDER BY doanh_thu DESC, n.ma_nhan_vien ASC`, tham);
  return rows.map(r => ({ ...r, so_don: Number(r.so_don), doanh_thu: Number(r.doanh_thu) }));
}

module.exports = { sanPhamTheoKy, doanhThuTheoKy, sanPhamBanChay, doanhThuTheoDanhMuc, theoPhuongThuc, chiPhiNhapTheoKy, theoNhanVien };

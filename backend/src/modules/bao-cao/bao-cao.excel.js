// bao-cao – dựng file Excel (.xlsx) từ số liệu báo cáo. Hàm THUẦN (không đụng CSDL) nên test được không cần MySQL.
// Mỗi tab báo cáo = một sheet. Dòng "Tổng" dùng công thức SUM để file vẫn tự tính lại khi người dùng sửa số.
const ExcelJS = require('exceljs');

const FONT = 'Arial';
const PHUONG_THUC = { tien_mat: 'Tiền mặt', chuyen_khoan: 'Chuyển khoản', vi: 'Ví điện tử' };
const TIEN = '#,##0'; // đơn vị đồng, số nguyên
const SO = '#,##0';

// Nhãn kỳ đọc được: giống web (utils/format.js nhanKyDai). Tuần = ngày thứ Hai đầu tuần.
const ddmm = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const congNgay = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function nhanKy(ky, nhom) {
  if (nhom === 'quy') return `Quý ${ky.slice(6)}/${ky.slice(0, 4)}`;
  if (nhom === 'thang') return `Tháng ${ky.slice(5, 7)}/${ky.slice(0, 4)}`;
  if (nhom === 'tuan') return `Tuần ${ddmm(ky)} – ${ddmm(congNgay(ky, 6))}/${congNgay(ky, 6).slice(0, 4)}`;
  return `${ddmm(ky)}/${ky.slice(0, 4)}`;
}
const TEN_NHOM = { ngay: 'Ngày', tuan: 'Tuần', thang: 'Tháng', quy: 'Quý' };

const nhanKhoang = ({ tu_ngay, den_ngay }) => {
  const d = s => s.split('-').reverse().join('/');
  if (tu_ngay && den_ngay) return `Từ ${d(tu_ngay)} đến ${d(den_ngay)}`;
  if (tu_ngay) return `Từ ${d(tu_ngay)} trở đi`;
  if (den_ngay) return `Đến hết ${d(den_ngay)}`;
  return 'Tất cả thời gian';
};

// cot: [{ tieuDe, khoa, rong, dang?: số|chữ, tong?: true }]. Trả về sheet đã dựng.
function themSheet(wb, { ten, tieuDe, loc, ghiChu, cot, dong }) {
  const ws = wb.addWorksheet(ten, { views: [{ state: 'frozen', ySplit: 5 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  const n = cot.length;
  ws.mergeCells(1, 1, 1, n); ws.getCell(1, 1).value = tieuDe; ws.getCell(1, 1).font = { name: FONT, size: 14, bold: true };
  ws.mergeCells(2, 1, 2, n); ws.getCell(2, 1).value = `${nhanKhoang(loc)}. ${ghiChu}`; ws.getCell(2, 1).font = { name: FONT, size: 10, italic: true, color: { argb: 'FF555555' } };
  ws.mergeCells(3, 1, 3, n); ws.getCell(3, 1).value = `Xuất lúc ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`; ws.getCell(3, 1).font = { name: FONT, size: 9, color: { argb: 'FF777777' } };

  const dauDong = 5;
  cot.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.rong;
    const o = ws.getCell(dauDong, i + 1);
    o.value = c.tieuDe;
    o.font = { name: FONT, bold: true, color: { argb: 'FFFFFFFF' } };
    o.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5B3A29' } };
    o.alignment = { horizontal: c.dang ? 'right' : 'left', vertical: 'middle', wrapText: true };
  });
  dong.forEach((r, j) => cot.forEach((c, i) => {
    const o = ws.getCell(dauDong + 1 + j, i + 1);
    o.value = c.giaTri(r, dauDong + 1 + j);              // công thức (chuỗi bắt đầu '=') hoặc giá trị
    o.font = { name: FONT };
    if (c.dang) { o.numFmt = c.dang; o.alignment = { horizontal: 'right' }; }
  }));
  const cuoi = dauDong + dong.length;
  if (dong.length && cot.some(c => c.tong)) {
    const hang = cuoi + 1;
    cot.forEach((c, i) => {
      const o = ws.getCell(hang, i + 1);
      o.font = { name: FONT, bold: true };
      o.border = { top: { style: 'thin' } };
      if (i === 0) o.value = 'Tổng';
      else if (c.tong === true) { const L = ws.getColumn(i + 1).letter; o.value = { formula: `SUM(${L}${dauDong + 1}:${L}${cuoi})` }; o.numFmt = c.dang; o.alignment = { horizontal: 'right' }; }
      else if (typeof c.tong === 'function') { o.value = { formula: c.tong(hang) }; o.numFmt = c.dang; o.alignment = { horizontal: 'right' }; }
    });
  }
  if (!dong.length) { ws.mergeCells(dauDong + 1, 1, dauDong + 1, n); ws.getCell(dauDong + 1, 1).value = 'Không có dữ liệu trong khoảng này.'; ws.getCell(dauDong + 1, 1).font = { name: FONT, italic: true }; }
  return ws;
}

const chia = (a, b, r) => ({ formula: `IF(${b}${r}=0,0,${a}${r}/${b}${r})` });

// du_lieu: { doanhThu, banChay, danhMuc, phuongThuc, chiPhi, nhanVien, khachHang } (kết quả service); loc: { tu_ngay, den_ngay, nhom, top }
function dungWorkbook(du_lieu, loc) {
  const nhom = loc.nhom || 'ngay';
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Hệ thống quản lý quán cà phê'; wb.created = new Date();

  themSheet(wb, {
    ten: 'Doanh thu', tieuDe: `Doanh thu theo ${TEN_NHOM[nhom].toLowerCase()}`, loc, ghiChu: 'Chỉ tính hóa đơn đã thanh toán, theo ngày thanh toán. Đơn vị: đồng.',
    cot: [
      { tieuDe: TEN_NHOM[nhom], rong: 26, giaTri: r => nhanKy(r.ky, nhom) },
      { tieuDe: 'Số đơn', rong: 12, dang: SO, tong: true, giaTri: r => r.so_don },
      { tieuDe: 'Doanh thu', rong: 18, dang: TIEN, tong: true, giaTri: r => r.doanh_thu },
      { tieuDe: 'Trung bình mỗi đơn', rong: 20, dang: TIEN, tong: h => `IF(B${h}=0,0,C${h}/B${h})`, giaTri: (r, h) => chia('C', 'B', h) },
    ], dong: du_lieu.doanhThu,
  });
  themSheet(wb, {
    ten: 'Sản phẩm', tieuDe: `Top ${loc.top || 10} sản phẩm bán chạy`, loc, ghiChu: 'Xếp theo số lượng bán. Doanh thu đã trừ giảm giá.',
    cot: [
      { tieuDe: 'Hạng', rong: 8, dang: SO, giaTri: (r, h) => ({ formula: `ROW()-5` }) },
      { tieuDe: 'Sản phẩm', rong: 34, giaTri: r => r.ten_san_pham },
      { tieuDe: 'Số lượng', rong: 12, dang: SO, tong: true, giaTri: r => r.so_luong },
      { tieuDe: 'Doanh thu', rong: 18, dang: TIEN, tong: true, giaTri: r => r.doanh_thu },
    ], dong: du_lieu.banChay,
  });
  themSheet(wb, {
    ten: 'Theo danh mục', tieuDe: 'Doanh thu theo danh mục', loc, ghiChu: 'Doanh thu tính từ từng dòng món (số lượng × đơn giá − giảm giá).',
    cot: [
      { tieuDe: 'Danh mục', rong: 30, giaTri: r => r.ten_danh_muc },
      { tieuDe: 'Doanh thu', rong: 18, dang: TIEN, tong: true, giaTri: r => r.doanh_thu },
      { tieuDe: 'Tỷ lệ', rong: 12, dang: '0.0%', tong: true, giaTri: (r, h) => ({ formula: `IF(SUM(B$6:B$${5 + du_lieu.danhMuc.length})=0,0,B${h}/SUM(B$6:B$${5 + du_lieu.danhMuc.length}))` }) },
    ], dong: du_lieu.danhMuc,
  });
  themSheet(wb, {
    ten: 'Thanh toán', tieuDe: 'Doanh thu theo phương thức thanh toán', loc, ghiChu: 'Hóa đơn cũ chưa ghi phương thức được tính là tiền mặt.',
    cot: [
      { tieuDe: 'Phương thức', rong: 24, giaTri: r => PHUONG_THUC[r.phuong_thuc] || r.phuong_thuc },
      { tieuDe: 'Số đơn', rong: 12, dang: SO, tong: true, giaTri: r => r.so_don },
      { tieuDe: 'Tổng tiền', rong: 18, dang: TIEN, tong: true, giaTri: r => r.tong_tien },
    ], dong: du_lieu.phuongThuc,
  });
  themSheet(wb, {
    ten: 'Chi phí & doanh thu', tieuDe: `Chi phí nhập và doanh thu theo ${TEN_NHOM[nhom].toLowerCase()}`, loc, ghiChu: 'Chênh lệch = doanh thu − chi phí nhập hàng.',
    cot: [
      { tieuDe: TEN_NHOM[nhom], rong: 26, giaTri: r => nhanKy(r.ky, nhom) },
      { tieuDe: 'Doanh thu', rong: 18, dang: TIEN, tong: true, giaTri: r => r.doanh_thu },
      { tieuDe: 'Chi phí nhập', rong: 18, dang: TIEN, tong: true, giaTri: r => r.chi_phi_nhap },
      { tieuDe: 'Chênh lệch', rong: 18, dang: '#,##0;[Red]-#,##0', tong: true, giaTri: (r, h) => ({ formula: `B${h}-C${h}` }) },
    ], dong: du_lieu.chiPhi,
  });
  themSheet(wb, {
    ten: 'Theo nhân viên', tieuDe: 'Doanh thu theo nhân viên', loc, ghiChu: 'Doanh thu tính cho nhân viên nhập order của hóa đơn.',
    cot: [
      { tieuDe: 'Nhân viên', rong: 30, giaTri: r => r.ho_ten },
      { tieuDe: 'Số đơn', rong: 12, dang: SO, tong: true, giaTri: r => r.so_don },
      { tieuDe: 'Doanh thu', rong: 18, dang: TIEN, tong: true, giaTri: r => r.doanh_thu },
      { tieuDe: 'Trung bình mỗi đơn', rong: 20, dang: TIEN, tong: h => `IF(B${h}=0,0,C${h}/B${h})`, giaTri: (r, h) => chia('C', 'B', h) },
    ], dong: du_lieu.nhanVien,
  });
  themSheet(wb, {
    ten: 'Khách hàng', tieuDe: `Top ${loc.top || 10} khách hàng theo tổng chi tiêu`, loc, ghiChu: 'Khách vãng lai (không có số điện thoại) không được tính.',
    cot: [
      { tieuDe: 'Hạng', rong: 8, dang: SO, giaTri: () => ({ formula: 'ROW()-5' }) },
      { tieuDe: 'Khách hàng', rong: 28, giaTri: r => r.ten },
      { tieuDe: 'Số điện thoại', rong: 16, giaTri: r => r.so_dien_thoai },
      { tieuDe: 'Số đơn', rong: 12, dang: SO, tong: true, giaTri: r => r.so_don },
      { tieuDe: 'Tổng chi tiêu', rong: 18, dang: TIEN, tong: true, giaTri: r => r.tong_chi_tieu },
    ], dong: du_lieu.khachHang,
  });
  return wb;
}

module.exports = { dungWorkbook, nhanKy };

// bao-cao – dựng file Excel (.xlsx) từ số liệu báo cáo. Hàm THUẦN (không đụng CSDL) nên test được không cần MySQL.
// Mỗi tab báo cáo = một sheet. Dòng "Tổng" dùng công thức SUM để file vẫn tự tính lại khi người dùng sửa số.
// Số liệu, tiêu đề và cột lấy từ bao-cao.bang.js (cùng nguồn với PDF); mỗi ô công thức còn mang sẵn kết quả (result) = đúng số trong bảng đó.
const ExcelJS = require('exceljs');
const { dungBang, tomTat, nhanKy, nhanKhoang, TEN_NHOM } = require('./bao-cao.bang');

const FONT = 'Arial';
const DANG = { so: '#,##0', tien: '#,##0', tien_am: '#,##0;[Red]-#,##0', phan_tram: '0.0%' };
const DAU_DONG = 5; // dòng tiêu đề cột; dữ liệu bắt đầu từ dòng 6
// Bảng màu (cùng tông nâu với PDF)
const M = { dau: 'FF5B3A29', dauNhat: 'FF7A5240', chuDau: 'FFEADFD6', soLe: 'FFF7F2EE', tong: 'FFEFE6DF', ke: 'FFE3D9D1', phu: 'FF6B6B6B' };
const nen = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const VIEN_MANH = { style: 'hair', color: { argb: M.ke } };
const XUAT_LUC = () => `Xuất lúc ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`;

// Dải tiêu đề 3 dòng + dòng đệm: dòng 1 tiêu đề lớn trên nền nâu, dòng 2 khoảng ngày + ghi chú, dòng 3 giờ xuất. Nội dung từng dòng giữ nguyên như trước.
function veDaiTieuDe(ws, n, tieuDe, dong2, hep = false) {
  const dong = [[1, tieuDe, { size: 16, bold: true, color: { argb: 'FFFFFFFF' } }, 32], [2, dong2, { size: 10, color: { argb: M.chuDau } }, 20], [3, XUAT_LUC(), { size: 9, color: { argb: M.chuDau } }, 18]];
  for (const [h, noiDung, font, cao] of dong) {
    if (n > 1) ws.mergeCells(h, 1, h, n);
    for (let c = 1; c <= n; c++) ws.getCell(h, c).fill = nen(M.dau);
    const o = ws.getCell(h, 1);
    o.value = noiDung; o.font = { name: FONT, ...font };
    o.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: h === 2 };
    ws.getRow(h).height = h === 2 && hep ? 34 : cao;   // sheet hẹp: ghi chú dài xuống 2 dòng thay vì bị cắt
  }
  ws.getRow(4).height = 10;
}

function thietLapIn(ws, tieuDeDong) {
  ws.pageSetup = { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.7, header: 0.3, footer: 0.3 } };
  if (tieuDeDong) ws.pageSetup.printTitlesRow = `${tieuDeDong}:${tieuDeDong}`;
  ws.headerFooter.oddFooter = '&L&8Báo cáo quán cà phê&R&8Trang &P/&N';
}

// Công thức Excel cho các cột tính, theo mã bảng -> { chỉ số cột: (h) => công thức của dòng h }. Cột không có ở đây = giá trị thẳng.
const chiaCong = h => `IF(B${h}=0,0,C${h}/B${h})`;
const CONG_THUC = {
  'doanh-thu': { 3: chiaCong },
  'nhan-vien': { 3: chiaCong },
  'san-pham': { 0: () => 'ROW()-5' },
  'khach-hang': { 0: () => 'ROW()-5' },
  'danh-muc': { 2: (h, n) => `IF(SUM(B$6:B$${5 + n})=0,0,B${h}/SUM(B$6:B$${5 + n}))` },
  'chi-phi': { 3: h => `B${h}-C${h}` },
};

function themSheet(wb, ten, b, loc) {
  const ws = wb.addWorksheet(ten, { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }], properties: { tabColor: { argb: M.dauNhat } } });
  thietLapIn(ws, DAU_DONG);
  const cot = b.cot; const n = cot.length;
  const ct = CONG_THUC[b.ma] || {};
  const canLe = c => (c.kieu === 'chu' ? 'left' : c.can === 'giua' ? 'center' : 'right');
  veDaiTieuDe(ws, n, b.tieuDe, `${nhanKhoang(loc)}. ${b.ghiChu}`, cot.reduce((t, c) => t + c.rong + 3, 0) < 95);

  ws.getRow(DAU_DONG).height = 26;
  cot.forEach((c, i) => {
    ws.getColumn(i + 1).width = c.rong + 3;
    const o = ws.getCell(DAU_DONG, i + 1);
    o.value = c.tieuDe;
    o.font = { name: FONT, bold: true, color: { argb: 'FFFFFFFF' } };
    o.fill = nen(M.dauNhat);
    o.alignment = { horizontal: canLe(c), vertical: 'middle', wrapText: true, indent: c.can === 'giua' ? 0 : 1 };
  });
  b.dong.forEach((r, j) => {
    const h = DAU_DONG + 1 + j;
    ws.getRow(h).height = 21;
    cot.forEach((c, i) => {
      const o = ws.getCell(h, i + 1);
      o.value = ct[i] ? { formula: ct[i](h, b.dong.length), result: r[i] } : r[i];   // công thức + kết quả đệm = số trong bảng
      o.font = { name: FONT, size: 10 };
      o.border = { bottom: VIEN_MANH };
      if (j % 2) o.fill = nen(M.soLe);                                              // hàng xen kẽ
      o.alignment = { horizontal: canLe(c), vertical: 'middle', indent: c.can === 'giua' ? 0 : 1 };
      if (c.kieu !== 'chu') o.numFmt = DANG[c.kieu];
    });
  });
  const cuoi = DAU_DONG + b.dong.length;
  if (b.tong) {
    const hang = cuoi + 1;
    ws.getRow(hang).height = 24;
    cot.forEach((c, i) => {
      const o = ws.getCell(hang, i + 1);
      o.font = { name: FONT, size: 10, bold: true };
      o.fill = nen(M.tong);
      o.border = { top: { style: 'medium', color: { argb: M.dau } }, bottom: { style: 'thin', color: { argb: M.dau } } };
      o.alignment = { horizontal: canLe(c), vertical: 'middle', indent: c.can === 'giua' ? 0 : 1 };
      if (b.tong[i] === 'Tổng') o.value = 'Tổng';
      else if (c.tong) {
        const L = ws.getColumn(i + 1).letter;
        const formula = c.tong === 'sum' ? `SUM(${L}${DAU_DONG + 1}:${L}${cuoi})` : chiaCong(hang);
        o.value = { formula, result: b.tong[i] }; o.numFmt = DANG[c.kieu];
      }
    });
  }
  if (!b.dong.length) {
    ws.mergeCells(DAU_DONG + 1, 1, DAU_DONG + 1, n);
    const o = ws.getCell(DAU_DONG + 1, 1);
    o.value = 'Không có dữ liệu trong khoảng này.'; o.font = { name: FONT, italic: true, color: { argb: M.phu } };
    o.fill = nen(M.soLe); o.alignment = { vertical: 'middle', indent: 1 }; ws.getRow(DAU_DONG + 1).height = 24;
  }
  return ws;
}

// Tên sheet theo mã bảng (tên sheet Excel ≤ 31 ký tự, không có ký tự cấm)
const TEN_SHEET = { 'doanh-thu': 'Doanh thu', 'san-pham': 'Sản phẩm', 'danh-muc': 'Theo danh mục', 'thanh-toan': 'Thanh toán', 'chi-phi': 'Chi phí & doanh thu', 'nhan-vien': 'Theo nhân viên', 'khach-hang': 'Khách hàng' };

// Sheet "Tổng quan" (đứng đầu file): 5 chỉ tiêu chính + mục lục có liên kết tới từng sheet.
// Các chỉ tiêu là công thức trỏ vào dòng Tổng của sheet tương ứng (sửa số ở đó thì tổng quan tự cập nhật); mỗi ô mang sẵn kết quả (result) lấy từ tomTat.
function themTongQuan(wb, bang, loc) {
  const ws = wb.addWorksheet('Tổng quan', { views: [{ showGridLines: false }], properties: { tabColor: { argb: M.dau } } });
  thietLapIn(ws, null);
  ws.getColumn(1).width = 46; ws.getColumn(2).width = 24; ws.getColumn(3).width = 62;
  const nhom = loc.nhom || 'ngay';
  veDaiTieuDe(ws, 3, 'BÁO CÁO QUÁN CÀ PHÊ', `${nhanKhoang(loc)}  ·  Gom theo ${TEN_NHOM[nhom].toLowerCase()}  ·  Top ${loc.top || 10}`);

  const tt = tomTat(bang);
  const hangTong = ma => { const b = bang.find(x => x.ma === ma); return b && b.tong ? DAU_DONG + b.dong.length + 1 : null; };
  const rDt = hangTong('doanh-thu'); const rCp = hangTong('chi-phi');
  const tham = (ten, hang, cotCai, giaTri) => (hang ? { formula: `'${ten}'!${cotCai}${hang}`, result: giaTri } : giaTri);
  const sdt = TEN_SHEET['doanh-thu']; const scp = TEN_SHEET['chi-phi'];

  const tieu = ws.getRow(5); tieu.height = 26;
  ['Chỉ tiêu', 'Giá trị', 'Ghi chú'].forEach((t, i) => {
    const o = ws.getCell(5, i + 1); o.value = t; o.font = { name: FONT, bold: true, color: { argb: 'FFFFFFFF' } }; o.fill = nen(M.dauNhat);
    o.alignment = { vertical: 'middle', horizontal: i === 1 ? 'right' : 'left', indent: i === 1 ? 0 : 1 };
  });
  const dong = [
    ['Doanh thu (đồng)', tham(sdt, rDt, 'C', tt.doanh_thu), '#,##0', 'Hóa đơn đã thanh toán trong khoảng đã chọn'],
    ['Số đơn đã thanh toán', tham(sdt, rDt, 'B', tt.so_don), '#,##0', ''],
    ['Trung bình mỗi đơn (đồng)', { formula: 'IF(B7=0,0,B6/B7)', result: tt.trung_binh }, '#,##0', 'Doanh thu chia số đơn'],
    ['Chi phí nhập hàng (đồng)', tham(scp, rCp, 'C', tt.chi_phi), '#,##0', ''],
    ['Chênh lệch (đồng)', { formula: 'B6-B9', result: tt.chenh_lech }, '#,##0;[Red]-#,##0', 'Doanh thu − chi phí nhập hàng'],
  ];
  dong.forEach(([nhan, gt, dang, ghi], j) => {
    const h = 6 + j; ws.getRow(h).height = 24;
    const cells = [ws.getCell(h, 1), ws.getCell(h, 2), ws.getCell(h, 3)];
    cells[0].value = nhan; cells[1].value = gt; cells[1].numFmt = dang; cells[2].value = ghi;
    cells.forEach((o, i) => {
      o.font = { name: FONT, size: i === 1 ? 12 : 10, bold: i === 1, color: i === 2 ? { argb: M.phu } : undefined };
      o.border = { bottom: VIEN_MANH }; if (j % 2) o.fill = nen(M.soLe);
      o.alignment = { vertical: 'middle', horizontal: i === 1 ? 'right' : 'left', indent: i === 1 ? 0 : 1 };
    });
  });

  const mucLuc = 12;
  ws.getRow(mucLuc).height = 26;
  ['Các bảng trong file', 'Sheet', 'Nội dung'].forEach((t, i) => {
    const o = ws.getCell(mucLuc, i + 1); o.value = t; o.font = { name: FONT, bold: true, color: { argb: 'FFFFFFFF' } }; o.fill = nen(M.dauNhat);
    o.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  });
  bang.forEach((b, k) => {
    const h = mucLuc + 1 + k; ws.getRow(h).height = 21;
    const ten = TEN_SHEET[b.ma];
    ws.getCell(h, 1).value = `${k + 1}. ${b.tieuDe}`;
    ws.getCell(h, 2).value = { text: ten, hyperlink: `#'${ten}'!A1` };
    ws.getCell(h, 3).value = b.ghiChu;
    [1, 2, 3].forEach(c => {
      const o = ws.getCell(h, c);
      o.font = { name: FONT, size: 10, color: c === 2 ? { argb: 'FF1F5FA8' } : c === 3 ? { argb: M.phu } : undefined, underline: c === 2 };
      o.border = { bottom: VIEN_MANH }; if (k % 2) o.fill = nen(M.soLe);
      o.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: c === 3 };
    });
  });
  return ws;
}

// du_lieu: { doanhThu, banChay, danhMuc, phuongThuc, chiPhi, nhanVien, khachHang } (kết quả service); loc: { tu_ngay, den_ngay, nhom, top }
function dungWorkbook(du_lieu, loc) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Hệ thống quản lý quán cà phê'; wb.created = new Date();
  const bang = dungBang(du_lieu, loc);
  themTongQuan(wb, bang, loc);
  for (const b of bang) themSheet(wb, TEN_SHEET[b.ma], b, loc);
  return wb;
}

module.exports = { dungWorkbook, nhanKy };

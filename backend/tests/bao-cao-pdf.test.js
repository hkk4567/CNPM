// Test xuất PDF báo cáo: không cần MySQL. Trọng tâm: PDF và Excel dùng CÙNG một bảng số liệu (bao-cao.bang.js) nên khớp từng con số.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const { dungBang } = require('../src/modules/bao-cao/bao-cao.bang');
const { dungWorkbook } = require('../src/modules/bao-cao/bao-cao.excel');
const { dungPdf, dinhDang } = require('../src/modules/bao-cao/bao-cao.pdf');

const thang = Array.from({ length: 12 }, (_, i) => ({ ky: `2031-${String(i + 1).padStart(2, '0')}`, so_don: (i + 1) * 3, doanh_thu: (i + 1) * 1234567.5 }));
const du_lieu = {
  doanhThu: thang,
  banChay: Array.from({ length: 10 }, (_, i) => ({ ten_san_pham: `Cà phê sữa đá số ${i + 1}`, so_luong: 100 - i, doanh_thu: 3500000 - i * 100000 })),
  danhMuc: [{ ten_danh_muc: 'Cà phê', doanh_thu: 300000 }, { ten_danh_muc: 'Trà', doanh_thu: 50000 }],
  phuongThuc: [{ phuong_thuc: 'tien_mat', so_don: 4, tong_tien: 200000 }, { phuong_thuc: 'vi', so_don: 1, tong_tien: 150000 }],
  chiPhi: thang.map((r, i) => ({ ky: r.ky, doanh_thu: r.doanh_thu, chi_phi_nhap: i % 2 ? r.doanh_thu * 1.3 : r.doanh_thu * 0.4 })),   // có kỳ lỗ (chênh lệch âm)
  nhanVien: [{ ho_ten: 'Nguyễn Văn A', so_don: 5, doanh_thu: 350000 }, { ho_ten: 'Trần Thị Bích Ngọc', so_don: 7, doanh_thu: 120001 }],
  khachHang: [],
};
const loc = { tu_ngay: '2031-01-01', den_ngay: '2031-12-31', nhom: 'thang', top: 10 };
const SHEET = ['Doanh thu', 'Sản phẩm', 'Theo danh mục', 'Thanh toán', 'Chi phí & doanh thu', 'Theo nhân viên', 'Khách hàng'];
const soTrang = buf => (buf.toString('latin1').match(/\/Type \/Page\b(?!s)/g) || []).length;

test('gom theo năm: nhãn "Năm 2031" trong bảng, Excel và PDF dùng chung; tổng khớp', async () => {
  const nam = { ...du_lieu, doanhThu: [{ ky: '2030', so_don: 4, doanh_thu: 100000 }, { ky: '2031', so_don: 6, doanh_thu: 250000 }], chiPhi: [{ ky: '2030', doanh_thu: 100000, chi_phi_nhap: 130000 }, { ky: '2031', doanh_thu: 250000, chi_phi_nhap: 90000 }] };
  const l = { ...loc, nhom: 'nam' };
  const bang = Object.fromEntries(dungBang(nam, l).map(b => [b.ma, b]));
  assert.equal(bang['doanh-thu'].tieuDe, 'Doanh thu theo năm');
  assert.equal(bang['doanh-thu'].cot[0].tieuDe, 'Năm');
  assert.deepEqual(bang['doanh-thu'].dong.map(r => r[0]), ['Năm 2030', 'Năm 2031']);
  assert.deepEqual(bang['chi-phi'].dong.map(r => r[3]), [-30000, 160000], 'năm lỗ có chênh lệch âm');
  assert.equal(bang['chi-phi'].tong[3], 130000);
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await dungWorkbook(nam, l).xlsx.writeBuffer());
  assert.equal(wb.getWorksheet('Doanh thu').getCell('A6').value, 'Năm 2030');
  assert.equal(wb.getWorksheet('Chi phí & doanh thu').getCell('D6').value.result, -30000);
  assert.equal((await dungPdf(nam, l)).subarray(0, 5).toString(), '%PDF-');
});

test('dinhDang: giống Excel #,##0 và 0.0% (làm tròn nửa ra xa số 0, dấu chấm ngăn nghìn)', () => {
  assert.equal(dinhDang(1234567.5, 'tien'), '1.234.568');
  assert.equal(dinhDang(0.5, 'so'), '1');
  assert.equal(dinhDang(-1234.5, 'tien_am'), '-1.235');
  assert.equal(dinhDang(0, 'tien'), '0');
  assert.equal(dinhDang(999, 'so'), '999');
  assert.equal(dinhDang(1000000, 'so'), '1.000.000');
  assert.equal(dinhDang(0.857142, 'phan_tram'), '85,7%');
  assert.equal(dinhDang(1, 'phan_tram'), '100,0%');
  assert.equal(dinhDang('Tháng 01/2031', 'chu'), 'Tháng 01/2031');
  assert.equal(dinhDang(null, 'tien'), '');
});

test('PDF và Excel khớp từng ô: mọi giá trị (kể cả công thức) trong Excel bằng đúng số trong bảng dùng để in PDF', async () => {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await dungWorkbook(du_lieu, loc).xlsx.writeBuffer());
  const bang = dungBang(du_lieu, loc);
  assert.deepEqual(bang.map((b, k) => wb.worksheets[k + 1].name), SHEET);
  let soO = 0;
  bang.forEach((b, k) => {
    const ws = wb.worksheets[k + 1];
    assert.equal(ws.getCell('A1').value, b.tieuDe);
    [...b.dong, ...(b.tong ? [b.tong] : [])].forEach((hang, j) => hang.forEach((v, i) => {
      if (v === null) return;
      const o = ws.getCell(6 + j, i + 1).value;
      const trongExcel = o && typeof o === 'object' && 'formula' in o ? o.result : o;
      assert.equal(trongExcel, v, `${SHEET[k]} ô (${6 + j},${i + 1})`);
      soO++;
    }));
  });
  assert.ok(soO > 150, `đối chiếu ${soO} ô`);
});

test('dòng Tổng đúng: bằng tổng thật của cột (tính độc lập từ ô Excel), tỷ lệ cộng lại = 100%, chênh lệch = doanh thu − chi phí', async () => {
  const bang = Object.fromEntries(dungBang(du_lieu, loc).map(b => [b.ma, b]));
  const tongCot = (b, i) => b.dong.reduce((t, r) => t + r[i], 0);
  const dt = bang['doanh-thu'];
  assert.equal(dt.tong[1], tongCot(dt, 1)); assert.equal(dt.tong[2], tongCot(dt, 2));
  assert.equal(dt.tong[3], dt.tong[2] / dt.tong[1], 'trung bình tổng = tổng doanh thu / tổng số đơn (không phải trung bình của các trung bình)');
  assert.ok(Math.abs(bang['danh-muc'].tong[2] - 1) < 1e-12);
  const cp = bang['chi-phi'];
  assert.ok(cp.dong.some(r => r[3] < 0), 'dữ liệu thử có kỳ lỗ');
  cp.dong.forEach(r => assert.equal(r[3], r[1] - r[2]));
  assert.ok(Math.abs(cp.tong[3] - (cp.tong[1] - cp.tong[2])) < 1e-6, 'tổng chênh lệch = tổng doanh thu − tổng chi phí');
  assert.equal(bang['thanh-toan'].tong[2], 350000);
  assert.equal(bang['khach-hang'].tong, null, 'bảng rỗng không có dòng Tổng');
});

test('PDF hợp lệ: bắt đầu %PDF, có trang; dữ liệu rỗng vẫn dựng được', async () => {
  const buf = await dungPdf(du_lieu, loc);
  assert.equal(buf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(soTrang(buf) >= 1);
  const rong = await dungPdf({ doanhThu: [], banChay: [], danhMuc: [], phuongThuc: [], chiPhi: [], nhanVien: [], khachHang: [] }, { nhom: 'ngay' });
  assert.equal(rong.subarray(0, 5).toString(), '%PDF-');
});

test('nhiều dòng: tự sang trang mới mà không lỗi (không mất dòng nào)', async () => {
  const nhieu = { ...du_lieu, chiPhi: Array.from({ length: 150 }, (_, i) => ({ ky: `2031-${String(1 + (i % 12)).padStart(2, '0')}`, doanh_thu: 1000 + i, chi_phi_nhap: 500 })) };
  const it = soTrang(await dungPdf(du_lieu, loc));
  const nhiu = soTrang(await dungPdf(nhieu, loc));
  assert.ok(nhiu > it + 2, `ít dòng ${it} trang, nhiều dòng ${nhiu} trang`);
});

test('controller: trả đúng header PDF (Content-Type, Content-Disposition .pdf, Content-Length)', async () => {
  const service = require('../src/modules/bao-cao/bao-cao.service');
  const controller = require('../src/modules/bao-cao/bao-cao.controller');
  const goc = service.xuatPdf; service.xuatPdf = async () => Buffer.from('%PDF-1.3 giả');
  try {
    const dau = {}; let thanThu = null;
    const res = { setHeader: (k, v) => { dau[k] = v; }, end: b => { thanThu = b; } };
    await controller.xuatPdf({ du_lieu: { query: { tu_ngay: '2031-01-01', den_ngay: '2031-12-31' } } }, res);
    assert.equal(dau['Content-Type'], 'application/pdf');
    assert.equal(dau['Content-Disposition'], 'attachment; filename="bao-cao_2031-01-01_2031-12-31.pdf"');
    assert.equal(dau['Content-Length'], thanThu.length);
  } finally { service.xuatPdf = goc; }
});

test('schema xuat-pdf dùng đúng bộ lọc của xuat-excel (cùng tham số -> cùng kết quả hợp lệ/không)', () => {
  const schema = require('../src/modules/bao-cao/bao-cao.schema');
  assert.equal(schema.xuatExcel.safeParse({ tu_ngay: '2031-01-01', nhom: 'quy', top: '5' }).success, true);
  assert.equal(schema.xuatExcel.safeParse({ tu_ngay: '2031-02-01', den_ngay: '2031-01-01' }).success, false);
});

test('dòng Tổng không bao giờ in "NaN": nhãn Tổng nằm ở cột chữ, cột Hạng để trống (bảng có cột Hạng)', async () => {
  const dl = {
    ...du_lieu,
    khachHang: [{ ten: 'hkk123', so_dien_thoai: '0912345670', so_don: 3, tong_chi_tieu: 375600 }],
  };
  const bang = Object.fromEntries(dungBang(dl, loc).map(b => [b.ma, b]));
  assert.deepEqual(bang['san-pham'].tong.slice(0, 2), [null, 'Tổng']);
  assert.deepEqual(bang['khach-hang'].tong.slice(0, 3), [null, 'Tổng', null]);
  for (const b of Object.values(bang)) {
    if (!b.tong) continue;
    const chuoi = b.tong.map((v, i) => dinhDang(v, b.cot[i].kieu));
    assert.ok(!chuoi.some(t => t.includes('NaN')), `${b.ma}: ${chuoi.join(' | ')}`);
    assert.ok(chuoi.includes('Tổng'), `${b.ma} thiếu nhãn Tổng`);
  }
  // Excel: nhãn Tổng nằm đúng cột chữ (B) ở sheet Sản phẩm, dòng ngay sau 10 dòng dữ liệu
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await dungWorkbook(dl, loc).xlsx.writeBuffer());
  assert.equal(wb.getWorksheet('Sản phẩm').getCell('B16').value, 'Tổng');
  assert.equal(wb.getWorksheet('Khách hàng').getCell('B7').value, 'Tổng');
});

test('điền kỳ trống bằng 0: gom theo quý cả năm vẫn đủ Q1–Q4, Tổng không đổi, Excel và PDF khớp', async () => {
  const dl = {
    ...du_lieu,
    doanhThu: [{ ky: '2026-Q4', so_don: 3, doanh_thu: 375600 }],
    chiPhi: [{ ky: '2026-Q4', doanh_thu: 375600, chi_phi_nhap: 0 }],
  };
  const l = { tu_ngay: '2026-01-01', den_ngay: '2026-12-31', nhom: 'quy', top: 10 };
  const bang = Object.fromEntries(dungBang(dl, l).map(b => [b.ma, b]));
  assert.deepEqual(bang['doanh-thu'].dong.map(r => r[0]), ['Quý 1/2026', 'Quý 2/2026', 'Quý 3/2026', 'Quý 4/2026']);
  assert.deepEqual(bang['doanh-thu'].dong.slice(0, 3).map(r => r.slice(1)), [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
  assert.deepEqual(bang['doanh-thu'].tong, ['Tổng', 3, 375600, 125200]);
  assert.deepEqual(bang['chi-phi'].dong.map(r => r.slice(1)), [[0, 0, 0], [0, 0, 0], [0, 0, 0], [375600, 0, 375600]]);
  assert.equal(bang['chi-phi'].tong[3], 375600);
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await dungWorkbook(dl, l).xlsx.writeBuffer());
  const ws = wb.getWorksheet('Doanh thu');
  assert.equal(ws.getCell('A6').value, 'Quý 1/2026');
  assert.equal(ws.getCell('B6').value, 0);
  assert.equal(ws.getCell('A9').value, 'Quý 4/2026');
  assert.equal(ws.getCell('A10').value, 'Tổng');
  assert.ok((await dungPdf(dl, l)).length > 1000);
});

test('điền kỳ trống: tháng/tuần/năm đúng, ngày chỉ điền khi khoảng <= 92 ngày, không mốc và không dữ liệu thì không điền', () => {
  const { dienKyTrong } = require('../src/modules/bao-cao/bao-cao.bang');
  const ky = (rows, l, n) => dienKyTrong(rows, l, n, k => ({ ky: k, so_don: 0 })).map(r => r.ky);
  assert.deepEqual(ky([{ ky: '2026-11', so_don: 3 }], { tu_ngay: '2026-10-15', den_ngay: '2027-01-02' }, 'thang'), ['2026-10', '2026-11', '2026-12', '2027-01']);
  assert.deepEqual(ky([], { tu_ngay: '2026-12-02', den_ngay: '2026-12-16' }, 'tuan'), ['2026-11-30', '2026-12-07', '2026-12-14']);
  assert.deepEqual(ky([{ ky: '2024', so_don: 1 }, { ky: '2026', so_don: 2 }], {}, 'nam'), ['2024', '2025', '2026']);
  assert.equal(ky([], { tu_ngay: '2026-12-01', den_ngay: '2026-12-05' }, 'ngay').length, 5);
  assert.equal(ky([{ ky: '2026-12-01', so_don: 1 }], { tu_ngay: '2026-01-01', den_ngay: '2026-12-31' }, 'ngay').length, 1);
  assert.equal(ky([], {}, 'quy').length, 0);
});

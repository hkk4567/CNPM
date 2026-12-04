// Test xuất Excel: phần dựng workbook là hàm thuần (không cần MySQL), đọc lại file bằng exceljs để kiểm sheet, số liệu và công thức Tổng.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const { dungWorkbook, nhanKy } = require('../src/modules/bao-cao/bao-cao.excel');
const schema = require('../src/modules/bao-cao/bao-cao.schema');

const du_lieu = {
  doanhThu: [{ ky: '2031-01', so_don: 2, doanh_thu: 100000 }, { ky: '2031-02', so_don: 3, doanh_thu: 250000 }],
  banChay: [{ ma_san_pham: 1, ten_san_pham: 'Cà phê sữa', so_luong: 5, doanh_thu: 175000 }],
  danhMuc: [{ ma_danh_muc: 1, ten_danh_muc: 'Cà phê', doanh_thu: 300000, ty_le: 85.7 }, { ma_danh_muc: 2, ten_danh_muc: 'Trà', doanh_thu: 50000, ty_le: 14.3 }],
  phuongThuc: [{ phuong_thuc: 'tien_mat', so_don: 4, tong_tien: 200000 }, { phuong_thuc: 'chuyen_khoan', so_don: 1, tong_tien: 150000 }],
  chiPhi: [{ ky: '2031-01', doanh_thu: 100000, chi_phi_nhap: 40000, chenh_lech: 60000 }],
  nhanVien: [{ ma_nhan_vien: 1, ho_ten: 'Nguyễn Văn A', so_don: 5, doanh_thu: 350000 }],
  khachHang: [],
};
const loc = { tu_ngay: '2031-01-01', den_ngay: '2031-02-28', nhom: 'thang', top: 10 };

async function doc() {
  const buf = await dungWorkbook(du_lieu, loc).xlsx.writeBuffer();
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); return wb;
}

test('workbook có đủ 7 sheet theo 7 tab báo cáo', async () => {
  const wb = await doc();
  assert.deepEqual(wb.worksheets.map(w => w.name), ['Tổng quan', 'Doanh thu', 'Sản phẩm', 'Theo danh mục', 'Thanh toán', 'Chi phí & doanh thu', 'Theo nhân viên', 'Khách hàng']);
});

test('sheet Doanh thu: nhãn kỳ tiếng Việt, số liệu và dòng Tổng bằng công thức SUM', async () => {
  const ws = (await doc()).getWorksheet('Doanh thu');
  assert.equal(ws.getCell('A6').value, 'Tháng 01/2031');
  assert.equal(ws.getCell('C7').value, 250000);
  assert.deepEqual(ws.getCell('C8').value.formula, 'SUM(C6:C7)');
  assert.equal(ws.getCell('A8').value, 'Tổng');
  assert.match(ws.getCell('A2').value, /Từ 01\/01\/2031 đến 28\/02\/2031/);
});

test('sheet rỗng ghi rõ "Không có dữ liệu" và phương thức thanh toán được Việt hóa', async () => {
  const wb = await doc();
  assert.match(wb.getWorksheet('Khách hàng').getCell('A6').value, /Không có dữ liệu/);
  assert.equal(wb.getWorksheet('Thanh toán').getCell('A7').value, 'Chuyển khoản');
});

test('nhanKy: tuần/quý/ngày', () => {
  assert.equal(nhanKy('2031-Q2', 'quy'), 'Quý 2/2031');
  assert.equal(nhanKy('2031-03-03', 'tuan'), 'Tuần 03/03 – 09/03/2031');
  assert.equal(nhanKy('2031-03-03', 'ngay'), '03/03/2031');
});

test('schema xuatExcel: nhận nhom/top, chặn khoảng ngày ngược', () => {
  assert.equal(schema.xuatExcel.safeParse({ tu_ngay: '2031-01-01', nhom: 'quy', top: '5' }).success, true);
  assert.equal(schema.xuatExcel.safeParse({ tu_ngay: '2031-02-01', den_ngay: '2031-01-01' }).success, false);
  assert.equal(schema.xuatExcel.safeParse({ nhom: 'nam' }).success, true, 'nhom=nam được nhận');
  assert.equal(schema.xuatExcel.safeParse({ nhom: 'tuan_le' }).success, false);
});

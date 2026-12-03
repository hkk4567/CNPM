// Test thuần (không cần MySQL) cho BC-02b: gom dòng (sản phẩm × kỳ) thành top N; DB thật được kiểm trong bao-cao.test.js.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { gopTheoKy } = require('../src/modules/bao-cao/bao-cao.service');
const schema = require('../src/modules/bao-cao/bao-cao.schema');

const R = (ma, ten, ky, so_luong, doanh_thu) => ({ ma_san_pham: ma, ten_san_pham: ten, ky, so_luong, doanh_thu });
const rows = [R(1, 'A', '2031-Q1', 3, 81000), R(1, 'A', '2031-Q2', 1, 30000), R(2, 'B', '2031-Q1', 3, 120000), R(3, 'C', '2031-Q1', 8, 200000), R(3, 'C', '2030-Q4', 99, 1)];

test('gopTheoKy quý: đủ 4 cột, kỳ ngoài cột bị bỏ, xếp theo tổng thu, tổng đúng', () => {
  const r = gopTheoKy(rows, { xem: 'quy', nam: 2031, top: 10, xep_theo: 'doanh_thu' });
  assert.deepEqual(r.cot, ['2031-Q1', '2031-Q2', '2031-Q3', '2031-Q4']);
  assert.deepEqual(r.du_lieu.map(x => x.ma_san_pham), [3, 2, 1]);
  assert.deepEqual(r.du_lieu[0].tong, { so_luong: 8, doanh_thu: 200000 });       // dòng 2030-Q4 không tính
  assert.deepEqual(r.du_lieu[2].theo_ky.map(x => x.so_luong), [3, 1, 0, 0]);
  assert.equal(r.nam, 2031);
});
test('gopTheoKy: xếp theo số ly, đồng hạng theo số còn lại rồi mã, top cắt đúng', () => {
  assert.deepEqual(gopTheoKy(rows, { xem: 'quy', nam: 2031, top: 10, xep_theo: 'so_luong' }).du_lieu.map(x => x.ma_san_pham), [3, 1, 2]);
  assert.deepEqual(gopTheoKy(rows, { xem: 'quy', nam: 2031, top: 2, xep_theo: 'doanh_thu' }).du_lieu.map(x => x.ma_san_pham), [3, 2]);
  const hoa = [R(5, 'E', '2031-Q1', 2, 100), R(4, 'D', '2031-Q1', 2, 100)];
  assert.deepEqual(gopTheoKy(hoa, { xem: 'quy', nam: 2031, top: 10, xep_theo: 'doanh_thu' }).du_lieu.map(x => x.ma_san_pham), [4, 5]);
});
test('gopTheoKy tháng: 12 cột; năm: các năm liên tiếp từ năm đầu đến năm cuối (năm giữa không bán = 0), rỗng -> 1 cột', () => {
  const t = gopTheoKy([R(1, 'A', '2031-03', 3, 81000)], { xem: 'thang', nam: 2031, top: 10, xep_theo: 'doanh_thu' });
  assert.equal(t.cot.length, 12); assert.equal(t.cot[0], '2031-01'); assert.equal(t.du_lieu[0].theo_ky[2].so_luong, 3);
  const n = gopTheoKy([R(1, 'A', '2024', 1, 10), R(1, 'A', '2026', 2, 20)], { xem: 'nam', nam: 2026, top: 10, xep_theo: 'doanh_thu' });
  assert.deepEqual(n.cot, ['2024', '2025', '2026']); assert.deepEqual(n.du_lieu[0].theo_ky.map(x => x.so_luong), [1, 0, 2]); assert.equal(n.nam, null);
  assert.equal(gopTheoKy([], { xem: 'nam', nam: 2026, top: 10, xep_theo: 'doanh_thu' }).cot.length, 1);
  assert.deepEqual(gopTheoKy([], { xem: 'quy', nam: 2026, top: 10, xep_theo: 'doanh_thu' }).du_lieu, []);
});
test('gopTheoKy: cộng doanh thu thập phân không dính sai số số thực', () => {
  const r = gopTheoKy([R(1, 'A', '2031-Q1', 1, 0.1), R(1, 'A', '2031-Q1', 1, 0.2)], { xem: 'quy', nam: 2031, top: 1, xep_theo: 'doanh_thu' });
  assert.equal(r.du_lieu[0].tong.doanh_thu, 0.3);
});
test('schema sanPhamTheoKy', () => {
  const s = schema.sanPhamTheoKy;
  assert.equal(s.safeParse({ xem: 'thang', nam: '2026', top: '10', xep_theo: 'so_luong' }).success, true);
  assert.equal(s.safeParse({}).success, true);
  for (const q of [{ xem: 'tuan' }, { nam: '1999' }, { top: '0' }, { top: '101' }, { xep_theo: 'gia' }]) assert.equal(s.safeParse(q).success, false, JSON.stringify(q));
});
test('gopTheoKy năm kèm khoảng: cột đúng khoảng đã chọn (năm không bán = 0), thiếu đầu nào thì lấy theo dữ liệu', () => {
  const dl = [R(1, 'A', '2024', 1, 10), R(1, 'A', '2026', 2, 20)];
  const co = kv => gopTheoKy(dl, { xem: 'nam', nam: 2026, top: 10, xep_theo: 'doanh_thu', ...kv });
  assert.deepEqual(co({ tu_nam: 2023, den_nam: 2027 }).cot, ['2023', '2024', '2025', '2026', '2027']);
  assert.deepEqual(co({ tu_nam: 2023, den_nam: 2027 }).du_lieu[0].theo_ky.map(x => x.so_luong), [0, 1, 0, 2, 0]);
  assert.deepEqual(co({ tu_nam: 2025 }).cot, ['2025', '2026']);          // thiếu đến năm -> năm cuối có dữ liệu
  assert.deepEqual(co({ den_nam: 2025 }).cot, ['2024', '2025']);         // thiếu từ năm -> năm đầu có dữ liệu
  assert.deepEqual(co({}).cot, ['2024', '2025', '2026']);                // không khoảng: như cũ
  assert.deepEqual(gopTheoKy([], { xem: 'nam', nam: 2026, top: 10, xep_theo: 'doanh_thu', tu_nam: 2024, den_nam: 2025 }).cot, ['2024', '2025']); // khoảng không có dữ liệu vẫn đủ cột
  assert.deepEqual(gopTheoKy(rows, { xem: 'quy', nam: 2031, top: 10, xep_theo: 'doanh_thu', tu_nam: 2000, den_nam: 2002 }).cot.length, 4); // Tháng/Quý bỏ qua khoảng năm
});
test('schema sanPhamTheoKy: tu_nam / den_nam', () => {
  const s = schema.sanPhamTheoKy;
  assert.equal(s.safeParse({ xem: 'nam', tu_nam: '2023', den_nam: '2026' }).success, true);
  assert.equal(s.safeParse({ xem: 'nam', tu_nam: '2026', den_nam: '2026' }).success, true);   // bằng nhau: một năm
  assert.equal(s.safeParse({ xem: 'nam', tu_nam: '2023' }).success, true);
  for (const q of [{ tu_nam: '2027', den_nam: '2026' }, { tu_nam: '1999' }, { den_nam: '2101' }, { tu_nam: 'abc' }]) assert.equal(s.safeParse(q).success, false, JSON.stringify(q));
});

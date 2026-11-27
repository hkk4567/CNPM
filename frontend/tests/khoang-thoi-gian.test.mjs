import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locMacDinh, tinhKhoang, ngayCuoiThang, gomHomNay } from '../src/utils/khoang-thoi-gian.js';

test('mặc định là NĂM HIỆN HÀNH', () => {
  const l = locMacDinh('2026-11-26');
  assert.equal(l.kieu, 'nam'); assert.equal(l.nam, 2026); assert.equal(l.quy, 4); assert.equal(l.thang, 11);
  assert.deepEqual(tinhKhoang(l), { tu_ngay: '2026-01-01', den_ngay: '2026-12-31', nhan: 'Năm 2026', sai: null });
});
test('quý: 4 quý đúng đầu/cuối, kể cả quý 1 năm nhuận và năm thường', () => {
  const q = (quy, nam) => { const k = tinhKhoang({ kieu: 'quy', nam, quy }); return [k.tu_ngay, k.den_ngay]; };
  assert.deepEqual(q(1, 2024), ['2024-01-01', '2024-03-31']);
  assert.deepEqual(q(2, 2026), ['2026-04-01', '2026-06-30']);
  assert.deepEqual(q(3, 2026), ['2026-07-01', '2026-09-30']);
  assert.deepEqual(q(4, 2026), ['2026-10-01', '2026-12-31']);
  assert.equal(tinhKhoang({ kieu: 'quy', nam: 2026, quy: 3 }).nhan, 'Quý 3 năm 2026');
});
test('tháng: ngày cuối đúng cho tháng 28/29/30/31 ngày', () => {
  const t = (thang, nam) => tinhKhoang({ kieu: 'thang', nam, thang }).den_ngay;
  assert.equal(t(2, 2024), '2024-02-29'); assert.equal(t(2, 2026), '2026-02-28'); assert.equal(t(2, 2100), '2100-02-28');
  assert.equal(t(4, 2026), '2026-04-30'); assert.equal(t(12, 2026), '2026-12-31');
  assert.equal(tinhKhoang({ kieu: 'thang', nam: 2026, thang: 9 }).tu_ngay, '2026-09-01');
  assert.equal(ngayCuoiThang(2000, 2), 29);
});
test('khoảng tự chọn: đủ hai đầu, một đầu, rỗng, và báo lỗi khi từ ngày sau đến ngày', () => {
  assert.deepEqual(tinhKhoang({ kieu: 'khoang', tu: '2026-03-05', den: '2026-03-20' }), { tu_ngay: '2026-03-05', den_ngay: '2026-03-20', nhan: '05/03/2026 – 20/03/2026', sai: null });
  assert.equal(tinhKhoang({ kieu: 'khoang', tu: '2026-03-05', den: '' }).den_ngay, undefined);
  assert.equal(tinhKhoang({ kieu: 'khoang', tu: '2026-03-05', den: '' }).nhan, 'Từ 05/03/2026');
  assert.equal(tinhKhoang({ kieu: 'khoang', tu: '', den: '' }).nhan, 'Mọi ngày');
  assert.equal(tinhKhoang({ kieu: 'khoang', tu: '2026-03-21', den: '2026-03-20' }).sai, 'Từ ngày không được sau đến ngày');
  assert.equal(tinhKhoang({ kieu: 'khoang', tu: '2026-03-20', den: '2026-03-20' }).sai, null, 'cùng một ngày là hợp lệ');
});
test('gomHomNay: cả năm hiện hành gồm hôm nay, năm cũ không', () => {
  assert.equal(gomHomNay(tinhKhoang({ kieu: 'nam', nam: 2026 }), '2026-11-26'), true);
  assert.equal(gomHomNay(tinhKhoang({ kieu: 'nam', nam: 2025 }), '2026-11-26'), false);
  assert.equal(gomHomNay(tinhKhoang({ kieu: 'khoang', tu: '2026-12-01', den: '' }), '2026-11-26'), false);
});
test('3/6/9/12 tháng đầu năm: từ 01/01 đến cuối tháng thứ N của đúng năm đã chọn', () => {
  const k = (so_thang, nam) => { const r = tinhKhoang({ kieu: 'so_thang', nam, so_thang }); return [r.tu_ngay, r.den_ngay]; };
  assert.deepEqual(k(3, 2024), ['2024-01-01', '2024-03-31']);
  assert.deepEqual(k(6, 2026), ['2026-01-01', '2026-06-30']);
  assert.deepEqual(k(9, 2025), ['2025-01-01', '2025-09-30']);
  assert.deepEqual(k(12, 2026), ['2026-01-01', '2026-12-31']);
  assert.equal(tinhKhoang({ kieu: 'so_thang', nam: 2025, so_thang: 9 }).nhan, '9 tháng đầu năm 2025');
  assert.equal(locMacDinh('2026-11-26').so_thang, 6);
});

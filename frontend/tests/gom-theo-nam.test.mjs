// Gom theo NĂM ở báo cáo (doanh thu, chi phí và doanh thu): nhãn kỳ, kỳ hiện tại, danh sách đủ các năm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEN_NHOM_KY, nhanKy, nhanKyDai, kyHienTai, dayDuKy, homNay } from '../src/utils/format.js';

test('nhãn kỳ theo năm', () => {
  assert.equal(TEN_NHOM_KY.nam, 'Năm');
  assert.equal(nhanKy('2026', 'nam'), '2026');
  assert.equal(nhanKyDai('2026', 'nam'), 'Năm 2026');
  assert.equal(kyHienTai('nam'), homNay().slice(0, 4));
});
test('dayDuKy theo năm: đủ mọi năm, kể cả năm không có dữ liệu', () => {
  assert.deepEqual(dayDuKy('nam', '2023-05-10', '2026-02-01'), ['2023', '2024', '2025', '2026']);
  assert.deepEqual(dayDuKy('nam', '2026-01-01', '2026-12-31'), ['2026']);
  assert.equal(dayDuKy('nam', '2026-02-01', '2025-01-01'), null, 'từ ngày sau đến ngày -> null');
  assert.equal(dayDuKy('nam', '1800-01-01', '2026-01-01'), null, 'quá dài -> null (không vẽ)');
});
test('các nhóm cũ không đổi', () => {
  assert.equal(nhanKy('2026-Q4', 'quy'), 'Q4/2026');
  assert.equal(nhanKy('2026-10', 'thang'), '10/2026');
  assert.deepEqual(dayDuKy('quy', '2026-01-01', '2026-12-31'), ['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4']);
});

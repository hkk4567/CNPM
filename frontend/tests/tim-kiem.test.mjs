// Test tìm kiếm cục bộ (utils/tim-kiem.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { chuanHoa, khopTuKhoa, khopBoLoc, catTrang } from '../src/utils/tim-kiem.js';

test('chuanHoa: bỏ dấu, hoa/thường, đ -> d (khớp backend), cả dạng tổ hợp (NFD)', () => {
  assert.equal(chuanHoa('Cà Phê Sữa Đá'), 'ca phe sua da');
  assert.equal(chuanHoa('ĐƯỜNG'), 'duong');
  assert.equal(chuanHoa('Nguyễn'.normalize('NFD')), 'nguyen');
  assert.equal(chuanHoa(null), '');
  assert.equal(chuanHoa(123), '123');
});

test('khopTuKhoa: includes ở bất kỳ trường nào, rỗng = khớp hết, null không khớp, ký tự đặc biệt theo nghĩa đen', () => {
  const d = { ten: 'Cà phê', sdt: '0901', ghi: null };
  assert.ok(khopTuKhoa(d, ['ten'], ''));
  assert.ok(khopTuKhoa(d, ['ten'], chuanHoa('PHE')));
  assert.ok(khopTuKhoa(d, ['ten', 'sdt'], '090'));
  assert.ok(!khopTuKhoa(d, ['ten'], '090'));
  assert.ok(!khopTuKhoa(d, ['ghi'], 'null'));
  assert.ok(!khopTuKhoa({ ten: 'abc' }, ['ten'], '%'));          // % không phải ký tự đại diện (backend escape)
  assert.ok(khopTuKhoa({ ten: '100%' }, ['ten'], '%'));
});

test('khopBoLoc: rỗng = không lọc, so sánh theo chuỗi', () => {
  assert.ok(khopBoLoc({ a: 1, b: 'x' }, { a: '', b: null }));
  assert.ok(khopBoLoc({ a: 1 }, { a: '1' }));
  assert.ok(!khopBoLoc({ a: 2 }, { a: '1' }));
});

test('catTrang: trang giữa, trang cuối lẻ, vượt quá', () => {
  const ds = [...Array(25).keys()];
  assert.deepEqual(catTrang(ds, 1, 10), ds.slice(0, 10));
  assert.deepEqual(catTrang(ds, 3, 10), [20, 21, 22, 23, 24]);
  assert.deepEqual(catTrang(ds, 4, 10), []);
});

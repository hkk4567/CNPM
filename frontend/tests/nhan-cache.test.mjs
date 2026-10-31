// Test bảng nhãn (api/nhan-cache.js): không gõ sai nhãn, và ghi() vô hiệu hóa đúng nhãn mà vẫn trả nguyên kết quả của lần ghi.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../src/api/cache.js';
import { NHAN, KHI_GHI, ghi } from '../src/api/nhan-cache.js';

test('mọi nhãn trong KHI_GHI đều là nhãn hợp lệ của NHAN, không trùng trong một nhóm', () => {
  const hopLe = new Set(Object.values(NHAN));
  for (const [ten, ds] of Object.entries(KHI_GHI)) {
    assert.ok(ds.length > 0, `${ten} rỗng`);
    for (const n of ds) assert.ok(hopLe.has(n), `${ten}: nhãn lạ "${n}"`);
    assert.equal(new Set(ds).size, ds.length, `${ten}: nhãn lặp`);
  }
});

test('ghi(): trả nguyên kết quả của lần ghi và đánh dấu cũ đúng nhãn', async () => {
  c.xoaTatCa();
  await c.lay('nl', async () => 1, { nhan: [NHAN.NGUYEN_LIEU], ttl: 99999 });
  await c.lay('ncc', async () => 2, { nhan: [NHAN.NCC], ttl: 99999 });
  const kq = await Promise.resolve({ ma_nguyen_lieu: 7 }).then(ghi(KHI_GHI.nguyenLieu));
  assert.deepEqual(kq, { ma_nguyen_lieu: 7 });
  assert.equal(c.biVoHieu('nl'), true);
  assert.equal(c.biVoHieu('ncc'), false);       // sửa nguyên liệu không làm cũ danh sách nhà cung cấp
});

test('ghi lỗi thì không vô hiệu hóa gì', async () => {
  c.xoaTatCa();
  await c.lay('nl', async () => 1, { nhan: [NHAN.NGUYEN_LIEU], ttl: 99999 });
  await assert.rejects(Promise.reject(new Error('409')).then(ghi(KHI_GHI.nguyenLieu)), /409/);
  assert.equal(c.biVoHieu('nl'), false);
});

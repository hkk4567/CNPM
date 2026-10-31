// Bảng vô hiệu hóa phải ĐẦY ĐỦ: mọi lời gọi GHI (post/patch/put/xoa) trong src/api phải bọc `.then(ghi(KHI_GHI.x))`, và x phải có thật trong KHI_GHI.
// Thêm hàm ghi mới mà quên bọc thì danh sách đang cache sẽ hiện dữ liệu cũ tới khi hết TTL -> test này bắt lỗi đó.
// (Không import được các file api trong Node vì http.js đọc import.meta.env, nên quét văn bản nguồn.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { KHI_GHI } from '../src/api/nhan-cache.js';

const DIR = new URL('../src/api/', import.meta.url);
const KHONG_CAN = new Set(['auth.api.js']);        // đăng nhập / đổi mật khẩu: không đổi dữ liệu đang cache (cache còn bị xóa sạch khi đăng nhập / đăng xuất)

test('mọi hàm ghi ở lớp api đều gọi ghi(KHI_GHI.x) với x tồn tại', () => {
  const loi = [];
  let soGhi = 0;
  for (const f of fs.readdirSync(DIR).filter(n => n.endsWith('.api.js') && !KHONG_CAN.has(n))) {
    const dong = fs.readFileSync(new URL(f, DIR), 'utf8').split('\n');
    dong.forEach((d, i) => {
      if (d.trim().startsWith('//') || !/http\.(post|patch|put|xoa|delete)\(/.test(d)) return;
      soGhi++;
      const m = d.match(/\.then\(ghi\(KHI_GHI\.(\w+)\)\)/);
      if (!m) loi.push(`${f}:${i + 1} thiếu .then(ghi(KHI_GHI.x))`);
      else if (!KHI_GHI[m[1]]) loi.push(`${f}:${i + 1} KHI_GHI.${m[1]} không tồn tại`);
    });
  }
  assert.ok(soGhi >= 20, `quét được quá ít hàm ghi (${soGhi}), regex có thể sai`);
  assert.deepEqual(loi, []);
});

test('mọi nguồn cache khai báo nhãn có trong NHAN (không gõ sai nhãn)', async () => {
  const { NHAN } = await import('../src/api/nhan-cache.js');
  const hopLe = new Set(Object.values(NHAN));
  for (const f of fs.readdirSync(DIR).filter(n => n.endsWith('.api.js'))) {
    const s = fs.readFileSync(new URL(f, DIR), 'utf8');
    for (const m of s.matchAll(/NHAN\.([A-Z_]+)/g)) assert.ok(NHAN[m[1]] !== undefined && hopLe.has(NHAN[m[1]]), `${f}: NHAN.${m[1]} không tồn tại`);
  }
});

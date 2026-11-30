// Test middleware giới hạn tần suất theo IP (không cần CSDL). Dùng cho đăng nhập/đăng ký/đổi mật khẩu/đặt hàng của khách (cong-khai).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { taoGioiHan } = require('../src/middlewares/gioi-han');

const chay = (mw, ip) => {
  let goiTiep = false; let kq = null;
  const res = { status(c) { kq = { status: c }; return this; }, json(b) { kq.body = b; return this; } };
  mw({ ip }, res, () => { goiTiep = true; });
  return { goiTiep, kq };
};

test('cho qua đủ số lần, vượt thì 429 QUA_NHIEU_YEU_CAU; IP khác có bộ đếm riêng', () => {
  const mw = taoGioiHan(3, 60_000, 'quá nhiều');
  for (let i = 0; i < 3; i++) assert.equal(chay(mw, '1.1.1.1').goiTiep, true);
  const chan = chay(mw, '1.1.1.1');
  assert.equal(chan.goiTiep, false);
  assert.equal(chan.kq.status, 429);
  assert.equal(chan.kq.body.loi, 'QUA_NHIEU_YEU_CAU');
  assert.equal(chay(mw, '2.2.2.2').goiTiep, true);
});

test('hết cửa sổ thời gian thì được gọi lại; hai bộ giới hạn không dùng chung bộ đếm', async () => {
  const a = taoGioiHan(1, 40, 'a'); const b = taoGioiHan(1, 40, 'b');
  assert.equal(chay(a, '3.3.3.3').goiTiep, true);
  assert.equal(chay(a, '3.3.3.3').goiTiep, false);
  assert.equal(chay(b, '3.3.3.3').goiTiep, true);
  await new Promise(r => setTimeout(r, 60));
  assert.equal(chay(a, '3.3.3.3').goiTiep, true);
});

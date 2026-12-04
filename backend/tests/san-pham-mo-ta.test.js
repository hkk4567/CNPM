// Test cột mô tả sản phẩm (SanPham.mo_ta). Dữ liệu riêng TEST_MT_*, tự dọn. Cần MySQL + dữ liệu mẫu (npm run db:test).
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const pool = require('../src/config/db');
const { taoApp } = require('../src/app');

const app = taoApp();
let tk;
const hau = Date.now();
const goi = (pt, duong) => request(app)[pt](duong).set('Authorization', `Bearer ${tk}`);

before(async () => {
  tk = (await request(app).post('/api/auth/dang-nhap').send({ ten_dang_nhap: 'quanly', mat_khau: 'Quanly@123' })).body.data.token;
  await pool.query('INSERT INTO DanhMuc (ten_danh_muc) VALUES (?)', [`TEST_MT_DM_${hau}`]);
});
after(async () => {
  await pool.query("DELETE FROM SanPham WHERE ten_san_pham LIKE 'TEST\\_MT\\_%'");
  await pool.query("DELETE FROM DanhMuc WHERE ten_danh_muc LIKE 'TEST\\_MT\\_DM\\_%'");
  await pool.end();
});
const maDm = async () => (await pool.query('SELECT ma_danh_muc FROM DanhMuc WHERE ten_danh_muc = ?', [`TEST_MT_DM_${hau}`]))[0][0].ma_danh_muc;

test('tạo sản phẩm: có/không mo_ta, cắt khoảng trắng, rỗng -> null', async () => {
  const dm = await maDm();
  const a = await goi('post', '/api/san-pham').send({ ma_danh_muc: dm, ten_san_pham: `TEST_MT_A_${hau}`, gia_ban: 1000, mo_ta: '  Thơm béo  ' });
  assert.equal(a.status, 201);
  assert.equal(a.body.data.mo_ta, 'Thơm béo');
  const b = await goi('post', '/api/san-pham').send({ ma_danh_muc: dm, ten_san_pham: `TEST_MT_B_${hau}`, gia_ban: 1000 });
  assert.equal(b.body.data.mo_ta, null);
  const c = await goi('post', '/api/san-pham').send({ ma_danh_muc: dm, ten_san_pham: `TEST_MT_C_${hau}`, gia_ban: 1000, mo_ta: '   ' });
  assert.equal(c.body.data.mo_ta, null);
});

test('mo_ta: 500 ký tự được, 501 bị từ chối (400), sai kiểu bị từ chối', async () => {
  const dm = await maDm();
  const ok = await goi('post', '/api/san-pham').send({ ma_danh_muc: dm, ten_san_pham: `TEST_MT_D_${hau}`, gia_ban: 1000, mo_ta: 'a'.repeat(500) });
  assert.equal(ok.status, 201);
  const dai = await goi('post', '/api/san-pham').send({ ma_danh_muc: dm, ten_san_pham: `TEST_MT_E_${hau}`, gia_ban: 1000, mo_ta: 'a'.repeat(501) });
  assert.equal(dai.status, 400);
  assert.ok(dai.body.chi_tiet.some(c => c.truong === 'mo_ta'));
  const kieu = await goi('post', '/api/san-pham').send({ ma_danh_muc: dm, ten_san_pham: `TEST_MT_F_${hau}`, gia_ban: 1000, mo_ta: 123 });
  assert.equal(kieu.status, 400);
});

test('sửa: đổi mo_ta; sửa trường khác giữ nguyên mo_ta; null/rỗng xóa mo_ta', async () => {
  const dm = await maDm();
  const t = await goi('post', '/api/san-pham').send({ ma_danh_muc: dm, ten_san_pham: `TEST_MT_G_${hau}`, gia_ban: 1000, mo_ta: 'Cũ' });
  const ma = t.body.data.ma_san_pham;
  assert.equal((await goi('patch', `/api/san-pham/${ma}`).send({ mo_ta: 'Mới' })).body.data.mo_ta, 'Mới');
  assert.equal((await goi('patch', `/api/san-pham/${ma}`).send({ gia_ban: 2000 })).body.data.mo_ta, 'Mới', 'không gửi mo_ta = giữ nguyên');
  assert.equal((await goi('patch', `/api/san-pham/${ma}`).send({ mo_ta: '' })).body.data.mo_ta, null);
  await goi('patch', `/api/san-pham/${ma}`).send({ mo_ta: 'Lại có' });
  assert.equal((await goi('patch', `/api/san-pham/${ma}`).send({ mo_ta: null })).body.data.mo_ta, null);
});

test('mo_ta có trong chi tiết, danh sách, menu nội bộ và menu công khai', async () => {
  const dm = await maDm();
  const t = await goi('post', '/api/san-pham').send({ ma_danh_muc: dm, ten_san_pham: `TEST_MT_H_${hau}`, gia_ban: 1000, mo_ta: 'Hiện khắp nơi' });
  const ma = t.body.data.ma_san_pham;
  assert.equal((await goi('get', `/api/san-pham/${ma}`)).body.data.mo_ta, 'Hiện khắp nơi');
  const ds = await goi('get', `/api/san-pham?tu_khoa=TEST_MT_H_${hau}`);
  assert.equal(ds.body.data[0].mo_ta, 'Hiện khắp nơi');
  assert.equal((await goi('get', '/api/san-pham/menu')).body.data.find(m => m.ma_san_pham === ma).mo_ta, 'Hiện khắp nơi');
  const ck = await request(app).get('/api/cong-khai/menu');
  assert.equal(ck.body.data.find(m => m.ma_san_pham === ma).mo_ta, 'Hiện khắp nơi');
  assert.ok(ck.body.data.every(m => 'mo_ta' in m), 'mọi món công khai đều có trường mo_ta (null nếu chưa có)');
});

test('dữ liệu mẫu: 8 món của seed có mô tả', async () => {
  const [r] = await pool.query("SELECT COUNT(*) n FROM SanPham WHERE ma_san_pham <= 8 AND mo_ta IS NOT NULL AND ten_san_pham NOT LIKE 'TEST\\_%'");
  assert.equal(r[0].n, 8);
});

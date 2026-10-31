// GET /api/kho/cong-thuc (mọi công thức một lần): gom theo sản phẩm, giới hạn, phân quyền. KHÔNG cần MySQL (repo và xác thực được thay bằng bản giả).
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');

const authService = require('../src/modules/auth/auth.service');
const repo = require('../src/modules/kho/kho.repository');
const service = require('../src/modules/kho/kho.service');
const { khongTimThay, xuLyLoi } = require('../src/middlewares/xu-ly-loi');
const { LoiNghiepVu } = require('../src/utils/loi-nghiep-vu');

const NGUOI = { tot_quan_ly: 'quan_ly', tot_admin: 'admin', tot_nv: 'nhan_vien' };
authService.xacThucToken = async t => {
  if (!NGUOI[t]) throw new LoiNghiepVu(401, 'CHUA_DANG_NHAP', 'Chưa đăng nhập');
  return { ma_tai_khoan: 1, ho_ten: 'Test', quyen_truy_cap: NGUOI[t] };
};
const app = express();
app.use('/api/kho', require('../src/modules/kho/kho.routes'));
app.use(khongTimThay);
app.use(xuLyLoi);

const dong = (sp, nl, ten, dl) => ({ ma_san_pham: sp, ma_nguyen_lieu: nl, ten_nguyen_lieu: ten, don_vi_tinh: 'g', dinh_luong: dl });
let gioiHanNhan = null;
beforeEach(() => { gioiHanNhan = null; repo.layTatCaCongThuc = async gh => { gioiHanNhan = gh; return []; }; });
const goi = (token = 'tot_quan_ly') => request(app).get('/api/kho/cong-thuc').set('Authorization', `Bearer ${token}`);

test('gom theo sản phẩm, giữ thứ tự của truy vấn, bỏ ma_san_pham khỏi từng dòng nguyên liệu', async () => {
  repo.layTatCaCongThuc = async () => [dong(1, 4, 'Cà phê bột', '18.000'), dong(1, 5, 'Đường', '5.000'), dong(3, 6, 'Sữa tươi', '100.000')];
  const r = await goi();
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.data, { da_du: true, cong_thuc: [
    { ma_san_pham: 1, nguyen_lieu: [{ ma_nguyen_lieu: 4, ten_nguyen_lieu: 'Cà phê bột', don_vi_tinh: 'g', dinh_luong: '18.000' }, { ma_nguyen_lieu: 5, ten_nguyen_lieu: 'Đường', don_vi_tinh: 'g', dinh_luong: '5.000' }] },
    { ma_san_pham: 3, nguyen_lieu: [{ ma_nguyen_lieu: 6, ten_nguyen_lieu: 'Sữa tươi', don_vi_tinh: 'g', dinh_luong: '100.000' }] },
  ] });
});

test('chưa có công thức nào: da_du = true và danh sách rỗng', async () => {
  const r = await goi('tot_admin');
  assert.deepEqual(r.body.data, { da_du: true, cong_thuc: [] });
});

test('truy vấn xin GIOI_HAN + 1 dòng để biết bảng có bị cắt không', async () => {
  await goi();
  assert.equal(gioiHanNhan, service.GIOI_HAN_CONG_THUC + 1);
});

test('quá giới hạn: da_du = false, không trả dòng nào (web quay về xem từng sản phẩm)', async () => {
  repo.layTatCaCongThuc = async gh => Array.from({ length: gh }, (_, i) => dong(i + 1, 1, 'X', '1.000'));
  const r = await goi();
  assert.deepEqual(r.body.data, { da_du: false, cong_thuc: [] });
});

test('đúng bằng giới hạn thì vẫn đủ', async () => {
  repo.layTatCaCongThuc = async () => Array.from({ length: service.GIOI_HAN_CONG_THUC }, (_, i) => dong(i + 1, 1, 'X', '1.000'));
  const r = await goi();
  assert.equal(r.body.data.da_du, true);
  assert.equal(r.body.data.cong_thuc.length, service.GIOI_HAN_CONG_THUC);
});

test('phân quyền như các API kho khác: nhân viên 403, chưa đăng nhập 401', async () => {
  assert.equal((await goi('tot_nv')).status, 403);
  assert.equal((await request(app).get('/api/kho/cong-thuc')).status, 401);
});

test('không chắn nhầm GET /cong-thuc/:ma (đường dẫn có mã vẫn thuộc route cũ)', () => {
  const ds = require('../src/modules/kho/kho.routes').stack.filter(l => l.route && l.route.path.startsWith('/cong-thuc')).map(l => `${Object.keys(l.route.methods)[0]} ${l.route.path}`);
  assert.deepEqual(ds.sort(), ['get /cong-thuc', 'get /cong-thuc/:ma', 'put /cong-thuc/:ma']);
});

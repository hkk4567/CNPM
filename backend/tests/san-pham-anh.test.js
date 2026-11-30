// Test ảnh sản phẩm (SP-06): tải lên / thay / xóa, kiểm tra kiểu file bằng byte đầu, quyền, kích thước, phục vụ /uploads, xóa file khi xóa sản phẩm.
// Cần MySQL + dữ liệu mẫu. Ảnh ghi vào thư mục tạm (UPLOAD_DIR), không đụng backend/uploads. Dữ liệu riêng: sản phẩm TEST_ANH_*.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
const os = require('os'); const path = require('path'); const fs = require('fs');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cafe-anh-'));
process.env.UPLOAD_DIR = TMP;
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const pool = require('../src/config/db');
const { taoApp } = require('../src/app');

const app = taoApp();
const token = {};
let ma; let maDm;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
const dsFile = () => (fs.existsSync(path.join(TMP, 'san-pham')) ? fs.readdirSync(path.join(TMP, 'san-pham')) : []);
const put = (ten, buf, kieu = 'image/png', id = ma) => {
  const r = request(app).put(`/api/san-pham/${id}/anh`).set('Authorization', `Bearer ${token[ten]}`).set('Content-Type', kieu);
  return buf === undefined ? r : r.send(buf);
};

before(async () => {
  for (const [ten, mk] of [['admin', 'Admin@123'], ['quanly', 'Quanly@123'], ['nhanvien', 'Nhanvien@123']]) {
    token[ten] = (await request(app).post('/api/auth/dang-nhap').send({ ten_dang_nhap: ten, mat_khau: mk })).body.data.token;
  }
  const [dm] = await pool.query('SELECT ma_danh_muc FROM DanhMuc LIMIT 1'); maDm = dm[0].ma_danh_muc;
  const [r] = await pool.query("INSERT INTO SanPham (ma_danh_muc, ten_san_pham, gia_ban) VALUES (?, 'TEST_ANH_SP', 10000)", [maDm]); ma = r.insertId;
});
after(async () => {
  await pool.query("DELETE FROM SanPham WHERE ten_san_pham LIKE 'TEST\\_ANH\\_%'");
  fs.rmSync(TMP, { recursive: true, force: true });
  await pool.end();
});

test('chưa có ảnh: hinh_anh = null trong danh sách, chi tiết và menu công khai', async () => {
  const ct = await request(app).get(`/api/san-pham/${ma}`).set('Authorization', `Bearer ${token.admin}`);
  assert.equal(ct.body.data.hinh_anh, null);
  const menu = await request(app).get('/api/cong-khai/menu');
  assert.ok(menu.body.data.every(m => 'hinh_anh' in m));
});

test('tải ảnh lên: lưu file, trả đường dẫn, phục vụ công khai không cần đăng nhập', async () => {
  const res = await put('quanly', PNG);
  assert.equal(res.status, 200);
  assert.match(res.body.data.hinh_anh, new RegExp(`^/uploads/san-pham/${ma}-[0-9a-f]{12}\\.png$`));
  assert.equal(dsFile().length, 1);
  const anh = await request(app).get(res.body.data.hinh_anh);          // KHÔNG gửi token
  assert.equal(anh.status, 200);
  assert.match(anh.headers['content-type'], /image\/png/);
  assert.ok(anh.body.equals(PNG));
  const menu = await request(app).get('/api/cong-khai/menu');
  assert.equal(menu.body.data.find(m => m.ma_san_pham === ma)?.hinh_anh, res.body.data.hinh_anh);
});

test('thay ảnh: file cũ bị xóa, chỉ còn file mới (kể cả đổi đuôi)', async () => {
  const a = (await put('admin', PNG)).body.data.hinh_anh;
  const b = (await put('admin', JPG, 'image/jpeg')).body.data.hinh_anh;
  assert.notEqual(a, b); assert.match(b, /\.jpg$/);
  assert.deepEqual(dsFile(), [path.basename(b)]);
  assert.equal((await request(app).get(a)).status, 404);
});

test('kiểu file xác định bằng byte đầu: nội dung không phải ảnh bị từ chối, ảnh cũ giữ nguyên', async () => {
  const truoc = dsFile();
  const gia = await put('admin', Buffer.from('<script>alert(1)</script> day khong phai anh'), 'image/png');
  assert.equal(gia.status, 400); assert.equal(gia.body.loi, 'DU_LIEU_SAI');
  assert.equal((await put('admin', Buffer.from('GIF89a-khong-ho-tro-----'), 'image/png')).status, 400);
  assert.deepEqual(dsFile(), truoc);
});

test('Content-Type không phải ảnh / không có body -> 400; ảnh > 2MB -> 413', async () => {
  assert.equal((await put('admin', PNG, 'text/plain')).status, 400);
  assert.equal((await put('admin', undefined)).status, 400);
  const lon = await put('admin', Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]));
  assert.equal(lon.status, 413); assert.equal(lon.body.loi, 'FILE_QUA_LON');
});

test('phân quyền: nhân viên 403, chưa đăng nhập 401; sản phẩm không có -> 404', async () => {
  assert.equal((await put('nhanvien', PNG)).status, 403);
  const k = await request(app).put(`/api/san-pham/${ma}/anh`).set('Content-Type', 'image/png').send(PNG);
  assert.equal(k.status, 401);
  assert.equal((await put('admin', PNG, 'image/png', 99999999)).status, 404);
  assert.equal((await request(app).delete(`/api/san-pham/${ma}/anh`).set('Authorization', `Bearer ${token.nhanvien}`)).status, 403);
});

test('chặn đọc ngoài thư mục ảnh (path traversal) và không liệt kê thư mục', async () => {
  assert.notEqual((await request(app).get('/uploads/..%2f..%2fpackage.json')).status, 200);
  assert.notEqual((await request(app).get('/uploads/san-pham/')).status, 200);
});

test('xóa ảnh: cột về null, file bị xóa; xóa lần nữa vẫn ổn', async () => {
  const r = await request(app).delete(`/api/san-pham/${ma}/anh`).set('Authorization', `Bearer ${token.quanly}`);
  assert.equal(r.status, 200); assert.equal(r.body.data.hinh_anh, null);
  assert.equal(dsFile().length, 0);
  assert.equal((await request(app).delete(`/api/san-pham/${ma}/anh`).set('Authorization', `Bearer ${token.quanly}`)).status, 200);
});

test('xóa sản phẩm: file ảnh cũng bị xóa', async () => {
  await put('admin', PNG);
  assert.equal(dsFile().length, 1);
  const x = await request(app).delete(`/api/san-pham/${ma}`).set('Authorization', `Bearer ${token.admin}`);
  assert.equal(x.status, 200);
  assert.equal(dsFile().length, 0);
});

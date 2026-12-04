// Test phiên bản dữ liệu (utils/phien-ban.js + middlewares/theo-doi-ghi.js + HT-01 kèm phien_ban). KHÔNG cần MySQL.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const request = require('supertest');

process.env.TRANG_AN_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'phien-ban-')), 'trang-an.json');
const authService = require('../src/modules/auth/auth.service');
const phienBan = require('../src/utils/phien-ban');
const theoDoiGhi = require('../src/middlewares/theo-doi-ghi');
const { khongTimThay, xuLyLoi } = require('../src/middlewares/xu-ly-loi');
const { LoiNghiepVu } = require('../src/utils/loi-nghiep-vu');

authService.xacThucToken = async t => { // thay cho tra CSDL
  if (t !== 'tot') throw new LoiNghiepVu(401, 'CHUA_DANG_NHAP', 'Chưa đăng nhập');
  return { ma_tai_khoan: 1, ho_ten: 'Test', quyen_truy_cap: 'nhan_vien' };
};

// Ứng dụng thử: middleware thật + vài route giả ở các nhóm khác nhau, và HT-01 thật.
const app = express();
app.use(express.json());
const api = express.Router();
api.post('/kho/nguyen-lieu', (req, res) => res.status(201).json({ ok: true }));
api.patch('/kho/nguyen-lieu/3', (req, res) => res.json({ ok: true }));
api.post('/kho/loi', (req, res) => res.status(400).json({ ok: false }));
api.delete('/hoa-don/9', (req, res) => res.json({ ok: true }));
api.post('/danh-muc', (req, res) => res.status(201).json({ ok: true }));
api.post('/auth/dang-nhap', (req, res) => res.json({ ok: true }));
api.get('/kho/ton-kho', (req, res) => res.json({ ok: true }));
api.use('/he-thong', require('../src/modules/he-thong/he-thong.routes'));
app.use('/api', theoDoiGhi, api);
app.use(khongTimThay);
app.use(xuLyLoi);

beforeEach(() => phienBan.datLai());
const phienBanHienTai = async () => (await request(app).get('/api/he-thong/trang-an').set('Authorization', 'Bearer tot')).body.data.phien_ban;

test('nhomTuDuongDan: ánh xạ tiền tố; /danh-muc cùng nhóm san-pham; đường dẫn lạ = null', () => {
  assert.equal(phienBan.nhomTuDuongDan('/kho/nguyen-lieu/3'), 'kho');
  assert.equal(phienBan.nhomTuDuongDan('/danh-muc'), 'san-pham');
  assert.equal(phienBan.nhomTuDuongDan('/san-pham/menu'), 'san-pham');
  assert.equal(phienBan.nhomTuDuongDan('/auth/dang-nhap'), null);
  assert.equal(phienBan.nhomTuDuongDan('/bao-cao/doanh-thu'), null);
  assert.equal(phienBan.nhomTuDuongDan('/khong-co-nhom'), null);
  assert.equal(phienBan.nhomTuDuongDan(''), null);
});

test('ghi thành công: tăng đúng nhóm và có header X-Phien-Ban "<may_chu>;<nhom>;<số>"', async () => {
  const mayChu = phienBan.doc().may_chu;
  const r1 = await request(app).post('/api/kho/nguyen-lieu').send({});
  assert.equal(r1.headers['x-phien-ban'], `${mayChu};kho;1`);
  const r2 = await request(app).patch('/api/kho/nguyen-lieu/3').send({});
  assert.equal(r2.headers['x-phien-ban'], `${mayChu};kho;2`);
  const r3 = await request(app).delete('/api/hoa-don/9');
  assert.equal(r3.headers['x-phien-ban'], `${mayChu};hoa-don;1`);
  const r4 = await request(app).post('/api/danh-muc').send({});
  assert.equal(r4.headers['x-phien-ban'], `${mayChu};san-pham;1`);
  assert.deepEqual(phienBan.doc().nhom, { 'hoa-don': 1, kho: 2, 'san-pham': 1, 'nhan-su': 0, 'khuyen-mai': 0, 'khach-hang': 0 });
});

test('KHÔNG tăng khi: GET, ghi lỗi (4xx), đường dẫn ngoài nhóm', async () => {
  const truoc = JSON.stringify(phienBan.doc());
  const r1 = await request(app).get('/api/kho/ton-kho'); assert.equal(r1.headers['x-phien-ban'], undefined);
  const r2 = await request(app).post('/api/kho/loi').send({}); assert.equal(r2.status, 400); assert.equal(r2.headers['x-phien-ban'], undefined);
  const r3 = await request(app).post('/api/auth/dang-nhap').send({}); assert.equal(r3.headers['x-phien-ban'], undefined);
  assert.equal(JSON.stringify(phienBan.doc()), truoc);
});

test('HT-01: phản hồi kèm phien_ban, vẫn giữ trang_an, không cache; bộ đếm phản ánh các lần ghi', async () => {
  const r = await request(app).get('/api/he-thong/trang-an').set('Authorization', 'Bearer tot');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.data.trang_an, {});
  assert.match(r.headers['cache-control'], /no-store/);
  assert.equal(r.body.data.phien_ban.nhom.kho, 0);
  await request(app).post('/api/kho/nguyen-lieu').send({});
  await request(app).post('/api/kho/nguyen-lieu').send({});
  assert.equal((await phienBanHienTai()).nhom.kho, 2);
});

test('HT-01 vẫn bắt buộc đăng nhập (bộ đếm không lộ cho người lạ)', async () => {
  const r = await request(app).get('/api/he-thong/trang-an');
  assert.equal(r.status, 401);
  assert.equal(r.body.data, undefined);
});

test('khởi động lại (may_chu khác) -> frontend nhận ra để coi mọi nhóm là đã đổi', () => {
  const a = phienBan.doc().may_chu;
  phienBan.datLai();
  assert.notEqual(phienBan.doc().may_chu, a);
});

test('app thật gắn middleware và cho phép đọc header X-Phien-Ban qua CORS', () => {
  const nguon = fs.readFileSync(path.join(__dirname, '..', 'src', 'app.js'), 'utf8');
  // exposedHeaders còn có thể chứa header khác (vd. Content-Disposition cho tải file), nên chỉ cần X-Phien-Ban nằm trong mảng
  assert.match(nguon, /exposedHeaders:\s*\[[^\]]*'X-Phien-Ban'[^\]]*\]/);
  assert.match(nguon, /app\.use\('\/api',\s*theoDoiGhi,\s*routes\)/);
});

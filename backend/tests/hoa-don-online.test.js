// Test màn "Order online" của nhân viên: danh sách order khách đặt online + nút "Phục vụ đơn này" (POST /api/hoa-don/:ma/phuc-vu).
// Cần MySQL + dữ liệu mẫu. Dữ liệu riêng: khách TEST_ON_*, sản phẩm TEST_ON_SP (SĐT 0999000555/666). Các file test chạy song song nên chỉ khẳng định trên order của chính file này.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
process.env.CONG_KHAI_TOI_DA_DAT_HANG = '1000';
process.env.CONG_KHAI_TOI_DA_DANG_NHAP = '1000';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const pool = require('../src/config/db');
const { taoApp } = require('../src/app');

const app = taoApp();
const SDT = ['0999000555', '0999000666'];
const MK = 'Matkhau123';
const tk = {};            // token nhân viên
let sp; let khach;        // token khách
const nv = t => ({ Authorization: `Bearer ${t}` });

async function donDep() {
  await pool.query("DELETE c FROM ChiTietHoaDon c JOIN HoaDon h ON h.ma_hoa_don = c.ma_hoa_don JOIN KhachHang k ON k.ma_khach_hang = h.ma_khach_hang WHERE k.ten_khach_hang LIKE 'TEST\\_ON\\_%'");
  await pool.query("DELETE c FROM ChiTietHoaDon c JOIN HoaDon h ON h.ma_hoa_don = c.ma_hoa_don JOIN SanPham s ON s.ma_san_pham = c.ma_san_pham WHERE s.ten_san_pham = 'TEST_ON_SP'");
  await pool.query("DELETE h FROM HoaDon h JOIN KhachHang k ON k.ma_khach_hang = h.ma_khach_hang WHERE k.ten_khach_hang LIKE 'TEST\\_ON\\_%'");
  await pool.query("DELETE FROM KhachHang WHERE ten_khach_hang LIKE 'TEST\\_ON\\_%' OR so_dien_thoai IN (?, ?)", SDT);
  await pool.query("DELETE FROM SanPham WHERE ten_san_pham = 'TEST_ON_SP'");
}
const datOnline = async (token = khach, items = [{ ma_san_pham: sp, so_luong: 2 }]) => {
  const r = await request(app).post('/api/cong-khai/dat-hang').set(nv(token)).send({ items });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data.ma_hoa_don;
};
const dsOnline = async () => (await request(app).get('/api/hoa-don/online').set(nv(tk.nhanvien))).body.data;
const phucVu = (ma, t = tk.nhanvien) => request(app).post(`/api/hoa-don/${ma}/phuc-vu`).set(nv(t));
const maNv = async ten => (await pool.query('SELECT ma_nhan_vien FROM TaiKhoan t WHERE t.ten_dang_nhap = ?', [ten]))[0][0].ma_nhan_vien;

before(async () => {
  await donDep();
  for (const [ten, mk] of [['admin', 'Admin@123'], ['quanly', 'Quanly@123'], ['nhanvien', 'Nhanvien@123']]) {
    tk[ten] = (await request(app).post('/api/auth/dang-nhap').send({ ten_dang_nhap: ten, mat_khau: mk })).body.data.token;
  }
  const [[{ ma_danh_muc: dm }]] = await pool.query('SELECT ma_danh_muc FROM DanhMuc ORDER BY ma_danh_muc LIMIT 1');
  sp = (await pool.query("INSERT INTO SanPham (ma_danh_muc, ten_san_pham, gia_ban) VALUES (?, 'TEST_ON_SP', 20000)", [dm]))[0].insertId;
  const dk = await request(app).post('/api/cong-khai/dang-ky').send({ ten_khach_hang: 'TEST_ON_A', so_dien_thoai: SDT[0], mat_khau: MK });
  khach = dk.body.data.token;
});
after(async () => { await donDep(); await pool.end(); });

test('danh sách order online: cần đăng nhập; có khách, SĐT, món, trạng thái chờ; KHÔNG lẫn order tạo tại quầy', async () => {
  assert.equal((await request(app).get('/api/hoa-don/online')).status, 401);
  const maOn = await datOnline();
  const quay = await request(app).post('/api/hoa-don').set(nv(tk.nhanvien)).send({ items: [{ ma_san_pham: sp, so_luong: 1 }] });
  assert.equal(quay.status, 201);
  const ds = await dsOnline();
  const o = ds.find(x => x.ma_hoa_don === maOn);
  assert.ok(o, 'order online có trong danh sách');
  assert.equal(o.nguon, 'online'); assert.equal(o.trang_thai, 'dang_pha_che');
  assert.equal(o.ten_khach_hang, 'TEST_ON_A'); assert.equal(o.so_dien_thoai_khach, SDT[0]);
  assert.equal(o.chi_tiet[0].ten_san_pham, 'TEST_ON_SP'); assert.equal(o.chi_tiet[0].so_luong, 2);
  assert.ok(o.uu_dai && 'tong_phai_tra' in o.uu_dai);
  assert.ok(!ds.some(x => x.ma_hoa_don === quay.body.data.ma_hoa_don), 'order quầy không được lẫn vào');
  assert.equal(o.ma_nhan_vien_phuc_vu, null);
  await request(app).post(`/api/hoa-don/${quay.body.data.ma_hoa_don}/huy`).set(nv(tk.nhanvien)).send({});
});

test('đơn chờ từ hôm qua vẫn hiện (không bị bỏ sót vì lọc theo ngày)', async () => {
  const ma = await datOnline();
  await pool.query('UPDATE HoaDon SET thoi_gian_tao = NOW() - INTERVAL 1 DAY WHERE ma_hoa_don = ?', [ma]);
  assert.ok((await dsOnline()).some(x => x.ma_hoa_don === ma));
});

test('Phục vụ đơn này: đổi sang da_phuc_vu, ghi người + giờ, vẫn hiện ở danh sách (đã phục vụ hôm nay)', async () => {
  const ma = await datOnline();
  const r = await phucVu(ma, tk.quanly);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.trang_thai, 'da_phuc_vu');
  assert.equal(r.body.data.ma_nhan_vien_phuc_vu, await maNv('quanly'));
  assert.ok(r.body.data.ten_nhan_vien_phuc_vu); assert.ok(r.body.data.thoi_gian_phuc_vu);
  // gắn nhân viên vào đơn: người phụ trách đơn = người bấm (không còn là tài khoản ảo "Khách tự đặt (online)")
  assert.equal(r.body.data.ma_nhan_vien, await maNv('quanly'));
  assert.equal(r.body.data.ten_nhan_vien, r.body.data.ten_nhan_vien_phuc_vu);
  const loc = await request(app).get(`/api/hoa-don?ma_nhan_vien=${await maNv('quanly')}&ngay=${new Date().toISOString().slice(0, 10)}`).set(nv(tk.nhanvien));
  assert.ok(loc.body.data.some(h => h.ma_hoa_don === ma), 'lọc hóa đơn theo nhân viên thấy đơn vừa phục vụ');
  const o = (await dsOnline()).find(x => x.ma_hoa_don === ma);
  assert.equal(o.trang_thai, 'da_phuc_vu');
  const ct = await request(app).get(`/api/hoa-don/${ma}`).set(nv(tk.nhanvien));
  assert.equal(ct.body.data.nguon, 'online'); assert.equal(ct.body.data.ma_nhan_vien_phuc_vu, await maNv('quanly'));
});

test('đơn online lúc đặt thuộc tài khoản ảo; order QUẦY được phục vụ (PATCH) vẫn giữ người tạo', async () => {
  const ma = await datOnline();
  const truoc = (await pool.query('SELECT ma_nhan_vien AS n FROM HoaDon WHERE ma_hoa_don = ?', [ma]))[0][0].n;
  assert.notEqual(truoc, await maNv('quanly'));
  const quay = (await request(app).post('/api/hoa-don').set(nv(tk.nhanvien)).send({ items: [{ ma_san_pham: sp, so_luong: 1 }] })).body.data.ma_hoa_don;
  const p = await request(app).patch(`/api/hoa-don/${quay}/trang-thai`).set(nv(tk.quanly)).send({ trang_thai_moi: 'da_phuc_vu' });
  assert.equal(p.status, 200);
  assert.equal(p.body.data.ma_nhan_vien, await maNv('nhanvien'), 'order quầy: người tạo không đổi');
  assert.equal(p.body.data.ma_nhan_vien_phuc_vu, await maNv('quanly'));
  await request(app).post(`/api/hoa-don/${quay}/huy`).set(nv(tk.nhanvien)).send({});
});

test('bấm lần 2 -> 409 ORDER_DA_PHUC_VU kèm tên người đã phục vụ; người/giờ cũ không bị ghi đè', async () => {
  const ma = await datOnline();
  assert.equal((await phucVu(ma, tk.admin)).status, 200);
  const truoc = (await pool.query('SELECT ma_nhan_vien_phuc_vu AS n, thoi_gian_phuc_vu AS t FROM HoaDon WHERE ma_hoa_don = ?', [ma]))[0][0];
  const r = await phucVu(ma, tk.nhanvien);
  assert.equal(r.status, 409); assert.equal(r.body.loi, 'ORDER_DA_PHUC_VU');
  const ten = (await pool.query('SELECT ho_ten FROM NhanVien WHERE ma_nhan_vien = ?', [truoc.n]))[0][0].ho_ten;
  assert.ok(r.body.thong_bao.includes(ten), r.body.thong_bao);
  const sau = (await pool.query('SELECT ma_nhan_vien_phuc_vu AS n, thoi_gian_phuc_vu AS t FROM HoaDon WHERE ma_hoa_don = ?', [ma]))[0][0];
  assert.deepEqual(sau, truoc);
  assert.equal((await pool.query('SELECT ma_nhan_vien AS n FROM HoaDon WHERE ma_hoa_don = ?', [ma]))[0][0].n, await maNv('admin'), 'người bấm sau không chiếm đơn');
});

test('hai nhân viên bấm CÙNG LÚC: đúng một người thành công, người kia 409; DB ghi đúng người thắng', async () => {
  for (let i = 0; i < 5; i++) {
    const ma = await datOnline();
    const [a, b] = await Promise.all([phucVu(ma, tk.nhanvien), phucVu(ma, tk.quanly)]);
    assert.deepEqual([a.status, b.status].sort(), [200, 409], `lần ${i}: ${a.status}/${b.status}`);
    const thang = a.status === 200 ? 'nhanvien' : 'quanly';
    const [[h]] = await pool.query('SELECT ma_nhan_vien_phuc_vu AS n FROM HoaDon WHERE ma_hoa_don = ?', [ma]);
    assert.equal(h.n, await maNv(thang));
    assert.equal((await pool.query('SELECT ma_nhan_vien AS n FROM HoaDon WHERE ma_hoa_don = ?', [ma]))[0][0].n, await maNv(thang), 'người thắng cũng là người được gắn vào đơn');
  }
});

test('lỗi: order quầy -> 409 KHONG_PHAI_ORDER_ONLINE; không có -> 404; chưa đăng nhập -> 401; đã hủy/thanh toán -> 409 HOA_DON_DA_DONG', async () => {
  const quay = (await request(app).post('/api/hoa-don').set(nv(tk.nhanvien)).send({ items: [{ ma_san_pham: sp, so_luong: 1 }] })).body.data.ma_hoa_don;
  const r = await phucVu(quay);
  assert.equal(r.status, 409); assert.equal(r.body.loi, 'KHONG_PHAI_ORDER_ONLINE');
  assert.equal((await pool.query('SELECT trang_thai FROM HoaDon WHERE ma_hoa_don = ?', [quay]))[0][0].trang_thai, 'dang_pha_che');
  await request(app).post(`/api/hoa-don/${quay}/huy`).set(nv(tk.nhanvien)).send({});
  assert.equal((await phucVu(99999999)).status, 404);
  assert.equal((await request(app).post(`/api/hoa-don/${quay}/phuc-vu`)).status, 401);
  const ma = await datOnline();
  await request(app).post(`/api/hoa-don/${ma}/huy`).set(nv(tk.nhanvien)).send({});
  const d = await phucVu(ma);
  assert.equal(d.status, 409); assert.equal(d.body.loi, 'HOA_DON_DA_DONG');
  assert.ok(!(await dsOnline()).some(x => x.ma_hoa_don === ma), 'order đã hủy không hiện ở danh sách');
});

test('token KHÁCH không dùng được các API nhân viên (danh sách online, phục vụ)', async () => {
  const ma = await datOnline();
  assert.equal((await request(app).get('/api/hoa-don/online').set(nv(khach))).status, 401);
  assert.equal((await phucVu(ma, khach)).status, 401);
  assert.equal((await pool.query('SELECT trang_thai FROM HoaDon WHERE ma_hoa_don = ?', [ma]))[0][0].trang_thai, 'dang_pha_che');
});

test('đổi trạng thái thủ công sang da_phuc_vu cũng ghi người phục vụ; gọi thêm ly thì quay về pha chế và xóa dấu phục vụ', async () => {
  const ma = await datOnline();
  const p = await request(app).patch(`/api/hoa-don/${ma}/trang-thai`).set(nv(tk.quanly)).send({ trang_thai_moi: 'da_phuc_vu' });
  assert.equal(p.status, 200);
  assert.equal(p.body.data.ma_nhan_vien_phuc_vu, await maNv('quanly'));
  const them = await request(app).post(`/api/hoa-don/${ma}/dong`).set(nv(tk.nhanvien)).send({ ma_san_pham: sp, so_luong: 1 });
  assert.equal(them.status, 201);
  const [[h]] = await pool.query('SELECT trang_thai, ma_nhan_vien_phuc_vu AS n, thoi_gian_phuc_vu AS t FROM HoaDon WHERE ma_hoa_don = ?', [ma]);
  assert.equal(h.trang_thai, 'dang_pha_che'); assert.equal(h.n, null); assert.equal(h.t, null);
  assert.equal((await phucVu(ma)).status, 200);   // phục vụ lại được
});

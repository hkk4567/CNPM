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
const { xoaSnapshot } = require('./_tien-ich-snapshot');

const app = taoApp();
const SDT = ['0999000555', '0999000666'];
const MK = 'Matkhau123';
const tk = {};            // token nhân viên
let sp; let khach;        // token khách
const nv = t => ({ Authorization: `Bearer ${t}` });

async function donDep() {
  // Hóa đơn của file này: đặt bởi khách TEST_ON_* hoặc có món TEST_ON_SP (order quầy). Nếu đã thanh toán thì có dòng trong HoaDonDaThanhToan
  // (bảng chỉ-thêm, FK tới HoaDon) nên phải xóa snapshot trước bằng tiện ích tháo/dựng trigger.
  const [hd] = await pool.query(`SELECT h.ma_hoa_don FROM HoaDon h JOIN KhachHang k ON k.ma_khach_hang = h.ma_khach_hang WHERE k.ten_khach_hang LIKE 'TEST\\_ON\\_%'
    UNION SELECT c.ma_hoa_don FROM ChiTietHoaDon c JOIN SanPham s ON s.ma_san_pham = c.ma_san_pham WHERE s.ten_san_pham = 'TEST_ON_SP'`);
  const ids = hd.map(r => r.ma_hoa_don);
  if (ids.length) {
    await xoaSnapshot(pool, ids);
    await pool.query('DELETE FROM ChiTietHoaDon WHERE ma_hoa_don IN (?)', [ids]);
    await pool.query('DELETE FROM HoaDon WHERE ma_hoa_don IN (?)', [ids]);
  }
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
after(async () => { try { await donDep(); } finally { await pool.end(); } }); // finally: nếu dọn lỗi vẫn đóng pool để tiến trình test không treo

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

test('đơn online chưa có người nhận KHÔNG thanh toán được (409 ORDER_ONLINE_CHUA_NHAN); phục vụ xong mới thanh toán được; danh sách order có nguon', async () => {
  const ma = await datOnline();
  const tt = (t = tk.nhanvien) => request(app).post(`/api/hoa-don/${ma}/thanh-toan`).set(nv(t)).send({ phuong_thuc_thanh_toan: 'tien_mat' });
  const ds = await request(app).get('/api/hoa-don').set(nv(tk.quanly)).query({ moi_trang: 200 });
  const dong = ds.body.data.find(x => x.ma_hoa_don === ma);
  assert.equal(dong.nguon, 'online'); assert.equal(dong.ma_nhan_vien_phuc_vu, null);
  const loiTT = await tt();
  assert.equal(loiTT.status, 409, JSON.stringify(loiTT.body)); assert.equal(loiTT.body.loi, 'ORDER_ONLINE_CHUA_NHAN');
  assert.equal((await pool.query('SELECT trang_thai FROM HoaDon WHERE ma_hoa_don = ?', [ma]))[0][0].trang_thai, 'dang_pha_che');
  assert.equal((await phucVu(ma, tk.quanly)).status, 200);
  const ok = await tt(tk.quanly);   // chỉ người đã nhận (quản lý) thanh toán được
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.data.hoa_don.trang_thai, 'da_thanh_toan');
});

test('đơn tại quầy vẫn thanh toán thẳng như cũ (không cần bước phục vụ)', async () => {
  const q = await request(app).post('/api/hoa-don').set(nv(tk.nhanvien)).send({ items: [{ ma_san_pham: sp, so_luong: 1 }] });
  assert.equal(q.status, 201);
  const r = await request(app).post(`/api/hoa-don/${q.body.data.ma_hoa_don}/thanh-toan`).set(nv(tk.nhanvien)).send({ phuong_thuc_thanh_toan: 'tien_mat' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
});

test('đơn online ĐÃ NHẬN: người khác (nhân viên/quản lý/admin) KHÔNG thêm/sửa/xóa món, gắn khách, voucher, thanh toán, hủy được; người nhận làm được', async () => {
  const ma = await datOnline();
  assert.equal((await phucVu(ma, tk.nhanvien)).status, 200);      // nhân viên nhận đơn
  const dongId = (await pool.query('SELECT ma_chi_tiet FROM ChiTietHoaDon WHERE ma_hoa_don = ? LIMIT 1', [ma]))[0][0].ma_chi_tiet;
  const bi = async (t, ten) => {
    const goi = [
      ['post', `/api/hoa-don/${ma}/dong`, { ma_san_pham: sp, so_luong: 1 }],
      ['patch', `/api/hoa-don/${ma}/dong/${dongId}`, { so_luong: 3 }],
      ['delete', `/api/hoa-don/${ma}/dong/${dongId}`, null],
      ['post', `/api/hoa-don/${ma}/khach-hang`, { so_dien_thoai: SDT[0] }],
      ['post', `/api/hoa-don/${ma}/voucher`, { ma_code: 'KHONGCO' }],
      ['delete', `/api/hoa-don/${ma}/voucher`, null],
      ['post', `/api/hoa-don/${ma}/thanh-toan`, { phuong_thuc_thanh_toan: 'tien_mat' }],
      ['post', `/api/hoa-don/${ma}/huy`, {}],
    ];
    for (const [m, url, body] of goi) {
      const r = await request(app)[m](url).set(nv(t)).send(body ?? undefined);
      assert.equal(r.status, 409, `${ten} ${m} ${url}: ${JSON.stringify(r.body)}`);
      assert.equal(r.body.loi, 'ORDER_DO_NGUOI_KHAC_PHU_TRACH', `${ten} ${m} ${url}`);
    }
  };
  await bi(tk.quanly, 'quản lý'); await bi(tk.admin, 'admin');
  const [[sau]] = await pool.query('SELECT trang_thai, ma_nhan_vien_phuc_vu AS n FROM HoaDon WHERE ma_hoa_don = ?', [ma]);
  assert.equal(sau.trang_thai, 'da_phuc_vu'); assert.equal(sau.n, await maNv('nhanvien'));
  assert.equal((await pool.query('SELECT so_luong FROM ChiTietHoaDon WHERE ma_chi_tiet = ?', [dongId]))[0][0].so_luong, 2, 'món không bị người khác sửa');
  // người đã nhận làm được: thêm món, rồi thanh toán
  assert.equal((await request(app).post(`/api/hoa-don/${ma}/dong`).set(nv(tk.nhanvien)).send({ ma_san_pham: sp, so_luong: 1 })).status, 201);
  const tt = await request(app).post(`/api/hoa-don/${ma}/thanh-toan`).set(nv(tk.nhanvien)).send({ phuong_thuc_thanh_toan: 'tien_mat' });
  assert.equal(tt.status, 200, JSON.stringify(tt.body));
  // đơn tại quầy: ai cũng sửa được như cũ
  const q = (await request(app).post('/api/hoa-don').set(nv(tk.nhanvien)).send({ items: [{ ma_san_pham: sp, so_luong: 1 }] })).body.data.ma_hoa_don;
  assert.equal((await request(app).post(`/api/hoa-don/${q}/dong`).set(nv(tk.quanly)).send({ ma_san_pham: sp, so_luong: 1 })).status, 201);
});

test('token KHÁCH không dùng được các API nhân viên (danh sách online, phục vụ)', async () => {
  const ma = await datOnline();
  assert.equal((await request(app).get('/api/hoa-don/online').set(nv(khach))).status, 401);
  assert.equal((await phucVu(ma, khach)).status, 401);
  assert.equal((await pool.query('SELECT trang_thai FROM HoaDon WHERE ma_hoa_don = ?', [ma]))[0][0].trang_thai, 'dang_pha_che');
});

test('đổi trạng thái thủ công sang da_phuc_vu cũng ghi người phục vụ; gọi thêm ly thì quay về pha chế nhưng GIỮ nhân viên đã nhận (không đổi người)', async () => {
  const ma = await datOnline();
  const p = await request(app).patch(`/api/hoa-don/${ma}/trang-thai`).set(nv(tk.quanly)).send({ trang_thai_moi: 'da_phuc_vu' });
  assert.equal(p.status, 200);
  assert.equal(p.body.data.ma_nhan_vien_phuc_vu, await maNv('quanly'));
  const them = await request(app).post(`/api/hoa-don/${ma}/dong`).set(nv(tk.quanly)).send({ ma_san_pham: sp, so_luong: 1 });
  assert.equal(them.status, 201);
  const [[h]] = await pool.query('SELECT trang_thai, ma_nhan_vien_phuc_vu AS n, thoi_gian_phuc_vu AS t FROM HoaDon WHERE ma_hoa_don = ?', [ma]);
  const truoc = h;
  assert.equal(h.trang_thai, 'dang_pha_che'); assert.equal(h.n, await maNv('quanly')); assert.ok(h.t, 'giờ nhận được giữ');
  assert.equal((await pool.query('SELECT ma_nhan_vien AS n FROM HoaDon WHERE ma_hoa_don = ?', [ma]))[0][0].n, await maNv('quanly'));
  // người KHÁC không nhận được nữa (cả nút Phục vụ lẫn đổi trạng thái); người đã nhận bấm lại thì được
  const khac = await phucVu(ma, tk.nhanvien);
  assert.equal(khac.status, 409); assert.equal(khac.body.loi, 'ORDER_DA_PHUC_VU');
  const khac2 = await request(app).patch(`/api/hoa-don/${ma}/trang-thai`).set(nv(tk.nhanvien)).send({ trang_thai_moi: 'da_phuc_vu' });
  assert.equal(khac2.status, 409); assert.equal(khac2.body.loi, 'ORDER_DO_NGUOI_KHAC_PHU_TRACH');
  assert.equal((await pool.query('SELECT trang_thai FROM HoaDon WHERE ma_hoa_don = ?', [ma]))[0][0].trang_thai, 'dang_pha_che');
  assert.equal((await phucVu(ma, tk.quanly)).status, 200);
  const [[sau]] = await pool.query('SELECT trang_thai, ma_nhan_vien AS nv, ma_nhan_vien_phuc_vu AS n, thoi_gian_phuc_vu AS t FROM HoaDon WHERE ma_hoa_don = ?', [ma]);
  assert.equal(sau.trang_thai, 'da_phuc_vu'); assert.equal(sau.n, await maNv('quanly')); assert.equal(sau.nv, await maNv('quanly')); assert.deepEqual(sau.t, truoc.t);
});

test('đơn online đã nhận rồi thêm món: không đổi nhân viên và vẫn thanh toán được ngay (không bị coi là chưa nhận)', async () => {
  const ma = await datOnline();
  assert.equal((await phucVu(ma, tk.quanly)).status, 200);
  const them = await request(app).post(`/api/hoa-don/${ma}/dong`).set(nv(tk.quanly)).send({ ma_san_pham: sp, so_luong: 1 });
  assert.equal(them.status, 201);
  assert.equal(them.body.data.trang_thai, 'dang_pha_che');
  assert.equal(them.body.data.ma_nhan_vien_phuc_vu, await maNv('quanly'));
  assert.equal(them.body.data.ma_nhan_vien, await maNv('quanly'), 'đơn vẫn gắn với người đã nhận');
  const tt = await request(app).post(`/api/hoa-don/${ma}/thanh-toan`).set(nv(tk.quanly)).send({ phuong_thuc_thanh_toan: 'tien_mat' });
  assert.equal(tt.status, 200, JSON.stringify(tt.body));
});

// Test POS-10 theo KHOẢNG NGÀY (web quản lý: năm / quý / tháng / từ ngày – đến ngày): tu_ngay, den_ngay, tong_hop, phân trang, quyền.
// Dữ liệu cô lập: nhân viên riêng TEST_HK_NV và các hóa đơn nằm trong năm 2033 (lọc theo ma_nhan_vien) nên không lệch với file test khác chạy song song.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const pool = require('../src/config/db');
const { taoApp } = require('../src/app');

const app = taoApp();
const token = {};
let nv;

const goi = (duong, ten) => request(app).get(duong).set('Authorization', `Bearer ${token[ten]}`);
const loc = q => `/api/hoa-don?ma_nhan_vien=${nv}&${q}`;

async function donDep() {
  await pool.query("DELETE h FROM HoaDon h JOIN NhanVien n ON n.ma_nhan_vien = h.ma_nhan_vien WHERE n.ho_ten = 'TEST_HK_NV'");
  await pool.query("DELETE t FROM TaiKhoan t JOIN NhanVien n ON n.ma_nhan_vien = t.ma_nhan_vien WHERE n.ho_ten = 'TEST_HK_NV'");
  await pool.query("DELETE FROM NhanVien WHERE ho_ten = 'TEST_HK_NV'");
}

before(async () => {
  await donDep();
  for (const [ten, mk] of [['admin', 'Admin@123'], ['quanly', 'Quanly@123'], ['nhanvien', 'Nhanvien@123']]) {
    token[ten] = (await request(app).post('/api/auth/dang-nhap').send({ ten_dang_nhap: ten, mat_khau: mk })).body.data.token;
  }
  nv = (await pool.query("INSERT INTO NhanVien (ho_ten, chuc_vu) VALUES ('TEST_HK_NV', 'test')"))[0].insertId;
  const them = (so, luc, tt, tien) => pool.query('INSERT INTO HoaDon (ma_nhan_vien, so_thu_tu, thoi_gian_tao, trang_thai, tong_tien) VALUES (?, ?, ?, ?, ?)', [nv, so, luc, tt, tien]);
  await them(1, '2033-01-15 10:00:00', 'da_thanh_toan', 100000);
  await them(2, '2033-03-31 23:59:59', 'da_thanh_toan', 50000);   // cuối ngày cuối quý 1: phải nằm trong quý 1
  await them(3, '2033-04-01 00:00:00', 'dang_pha_che', 0);        // đầu tháng 4: KHÔNG nằm trong quý 1
  await them(4, '2033-12-31 12:00:00', 'huy', 0);
  await them(5, '2034-01-01 00:00:00', 'da_thanh_toan', 7000);    // ngoài năm 2033
});
after(async () => { await donDep(); await pool.end(); });

test('khoảng ngày = cả năm: đủ hóa đơn, mới nhất trước, tong_hop tính trên toàn bộ kết quả', async () => {
  const r = await goi(loc('tu_ngay=2033-01-01&den_ngay=2033-12-31'), 'quanly');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.tong_so_ban_ghi, 4);
  const luc = r.body.data.map(h => h.thoi_gian_tao);
  assert.deepEqual(r.body.data.map(h => h.so_thu_tu), [4, 3, 2, 1], 'mới nhất trước');
  assert.equal(luc.length, 4);
  assert.deepEqual(r.body.tong_hop, { so_hoa_don: 4, so_da_thanh_toan: 2, doanh_thu: 150000, dang_xu_ly: 1, da_huy: 1 });
});

test('quý và tháng: hai đầu đều gồm cả ngày (23:59:59 ngày cuối vẫn thuộc, 00:00:00 ngày sau không thuộc)', async () => {
  const q1 = await goi(loc('tu_ngay=2033-01-01&den_ngay=2033-03-31'), 'admin');
  assert.deepEqual(q1.body.data.map(h => h.so_thu_tu).sort(), [1, 2]);
  assert.equal(q1.body.tong_hop.doanh_thu, 150000);
  const t4 = await goi(loc('tu_ngay=2033-04-01&den_ngay=2033-04-30'), 'admin');
  assert.deepEqual(t4.body.data.map(h => h.so_thu_tu), [3]);
  assert.equal(t4.body.tong_hop.doanh_thu, 0);
  const mot = await goi(loc('tu_ngay=2033-01-15&den_ngay=2033-01-15'), 'admin');
  assert.deepEqual(mot.body.data.map(h => h.so_thu_tu), [1], 'một ngày = tu_ngay bằng den_ngay');
});

test('chỉ có một đầu: tu_ngay hoặc den_ngay', async () => {
  const tu = await goi(loc('tu_ngay=2033-12-01'), 'admin');
  assert.deepEqual(tu.body.data.map(h => h.so_thu_tu), [5, 4]);
  const den = await goi(loc('den_ngay=2033-01-31'), 'admin');
  assert.deepEqual(den.body.data.map(h => h.so_thu_tu), [1]);
});

test('lọc thêm theo trạng thái và phân trang: tong_hop vẫn tính trên toàn bộ kết quả lọc, không phải trang hiện tại', async () => {
  const t2 = await goi(loc('tu_ngay=2033-01-01&den_ngay=2033-12-31&moi_trang=2&trang=2'), 'quanly');
  assert.equal(t2.body.data.length, 2);
  assert.deepEqual(t2.body.data.map(h => h.so_thu_tu), [2, 1]);
  assert.equal(t2.body.tong_so_ban_ghi, 4);
  assert.equal(t2.body.tong_hop.so_hoa_don, 4);
  assert.equal(t2.body.tong_hop.doanh_thu, 150000);
  const huy = await goi(loc('tu_ngay=2033-01-01&den_ngay=2033-12-31&trang_thai=huy'), 'quanly');
  assert.deepEqual(huy.body.data.map(h => h.so_thu_tu), [4]);
  assert.deepEqual(huy.body.tong_hop, { so_hoa_don: 1, so_da_thanh_toan: 0, doanh_thu: 0, dang_xu_ly: 0, da_huy: 1 });
});

test('khoảng rỗng: danh sách rỗng, tong_hop toàn số 0 (không phải null)', async () => {
  const r = await goi(loc('tu_ngay=2040-01-01&den_ngay=2040-12-31'), 'quanly');
  assert.deepEqual(r.body.data, []);
  assert.deepEqual(r.body.tong_hop, { so_hoa_don: 0, so_da_thanh_toan: 0, doanh_thu: 0, dang_xu_ly: 0, da_huy: 0 });
});

test('kiểu một ngày (app điện thoại) giữ nguyên: không có tong_hop, vẫn sắp so_thu_tu tăng dần', async () => {
  const r = await goi(loc('ngay=2033-03-31'), 'quanly');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.data.map(h => h.so_thu_tu), [2]);
  assert.equal('tong_hop' in r.body, false);
});

test('tham số sai: ngay cùng tu_ngay, tu_ngay sau den_ngay, ngày không tồn tại -> 400', async () => {
  for (const q of ['ngay=2033-01-01&tu_ngay=2033-01-01', 'ngay=2033-01-01&den_ngay=2033-01-01', 'tu_ngay=2033-02-01&den_ngay=2033-01-01',
    'tu_ngay=2033-02-30', 'den_ngay=abc', 'tu_ngay=2033-1-1']) {
    assert.equal((await goi(loc(q), 'quanly')).status, 400, q);
  }
});

test('quyền: nhân viên chỉ xin được khoảng đúng hôm nay; quản lý/admin xin được mọi khoảng', async () => {
  const hom = (await pool.query("SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS d"))[0][0].d;
  for (const q of ['tu_ngay=2033-01-01&den_ngay=2033-12-31', `tu_ngay=${hom}`, `den_ngay=${hom}`, `tu_ngay=2020-01-01&den_ngay=${hom}`]) {
    const r = await goi(`/api/hoa-don?${q}`, 'nhanvien');
    assert.equal(r.status, 403, q);
    assert.equal(r.body.loi, 'KHONG_DU_QUYEN');
  }
  assert.equal((await goi(`/api/hoa-don?tu_ngay=${hom}&den_ngay=${hom}`, 'nhanvien')).status, 200);
  assert.equal((await goi('/api/hoa-don?tu_ngay=2033-01-01&den_ngay=2033-12-31', 'admin')).status, 200);
});

test('tìm nâng cao theo tổng tiền: > < >= <= (biên đúng), kết hợp với khoảng ngày và trạng thái, tong_hop theo bộ lọc', async () => {
  // Năm 2033 của nhân viên riêng có tổng tiền: 100000, 50000, 0, 0 (và 7000 ngoài năm)
  const ds = async q => (await goi(loc(`tu_ngay=2033-01-01&den_ngay=2033-12-31&${q}`), 'quanly')).body;
  const so = async q => (await ds(q)).data.map(h => h.so_thu_tu).sort();
  assert.deepEqual(await so('toan_tu=gt&so_tien=50000'), [1], '> không gồm biên 50000');
  assert.deepEqual(await so('toan_tu=gte&so_tien=50000'), [1, 2], '>= gồm biên 50000');
  assert.deepEqual(await so('toan_tu=lt&so_tien=50000'), [3, 4], '< không gồm biên 50000');
  assert.deepEqual(await so('toan_tu=lte&so_tien=50000'), [2, 3, 4], '<= gồm biên 50000');
  assert.deepEqual(await so('toan_tu=gt&so_tien=0'), [1, 2]);
  assert.deepEqual(await so('toan_tu=gt&so_tien=100000'), []);
  const b = await ds('toan_tu=gte&so_tien=50000');
  assert.equal(b.tong_so_ban_ghi, 2);
  assert.deepEqual(b.tong_hop, { so_hoa_don: 2, so_da_thanh_toan: 2, doanh_thu: 150000, dang_xu_ly: 0, da_huy: 0 }, 'tong_hop cũng theo bộ lọc tổng tiền');
  assert.deepEqual(await so('toan_tu=lt&so_tien=1000&trang_thai=huy'), [4], 'kết hợp trạng thái');
  assert.deepEqual((await goi(loc('tu_ngay=2033-01-01&den_ngay=2033-03-31&toan_tu=gt&so_tien=60000'), 'admin')).body.data.map(h => h.so_thu_tu), [1], 'kết hợp khoảng ngày (quý 1)');
  // dùng được cả với kiểu một ngày (app điện thoại) và không kèm khoảng ngày
  assert.deepEqual((await goi(loc('ngay=2033-03-31&toan_tu=gte&so_tien=50000'), 'quanly')).body.data.map(h => h.so_thu_tu), [2]);
});

test('tìm kết hợp OR: khớp BẤT KỲ tiêu chí; khoảng ngày vẫn bắt buộc; mặc định và ket_hop=and vẫn là AND', async () => {
  // OR bỏ qua ma_nhan_vien của hàm loc (vì nó cũng là một tiêu chí) nên tự cô lập bằng cách chỉ giữ hóa đơn của nv thử
  const ma = async q => (await goi(`/api/hoa-don?moi_trang=200&${q}`, 'quanly')).body.data.filter(h => h.ma_nhan_vien === nv).map(h => h.so_thu_tu).sort();
  const nam = 'tu_ngay=2033-01-01&den_ngay=2033-12-31';
  assert.deepEqual(await ma(`${nam}&trang_thai=huy&toan_tu=gte&so_tien=100000&ket_hop=or`), [1, 4], 'đã hủy HOẶC >= 100000');
  assert.deepEqual(await ma(`${nam}&trang_thai=huy&toan_tu=gte&so_tien=100000&ket_hop=and`), [], 'AND: vừa hủy vừa >= 100000 -> rỗng');
  assert.deepEqual(await ma(`${nam}&trang_thai=huy&toan_tu=gte&so_tien=100000`), [], 'không gửi ket_hop = AND như cũ');
  assert.deepEqual(await ma(`${nam}&trang_thai=dang_pha_che&toan_tu=lt&so_tien=1000&ket_hop=or`), [3, 4], 'đang pha chế HOẶC < 1000 (hóa đơn 4 có tiền 0)');
  assert.deepEqual(await ma(`tu_ngay=2033-01-01&den_ngay=2033-03-31&trang_thai=huy&toan_tu=gte&so_tien=50000&ket_hop=or`), [1, 2], 'OR không phá phạm vi ngày: hóa đơn 4 (hủy, tháng 12) bị loại vì ngoài quý 1');
  assert.deepEqual(await ma(`${nam}&trang_thai=huy&ket_hop=or`), [4], 'chỉ một tiêu chí: OR giống AND');
  assert.deepEqual(await ma(`${nam}&ket_hop=or`), [1, 2, 3, 4], 'không có tiêu chí nào: giữ nguyên cả khoảng ngày');
  const r = await goi(`/api/hoa-don?${nam}&trang_thai=huy&toan_tu=gte&so_tien=100000&ket_hop=or&ma_nhan_vien=${nv}`, 'quanly');
  assert.equal(r.body.tong_so_ban_ghi, r.body.tong_hop.so_hoa_don, 'tong_hop và tổng số bản ghi cùng bộ lọc OR');
  assert.equal(r.body.tong_hop.da_huy >= 1 && r.body.tong_hop.so_da_thanh_toan >= 1, true, 'tong_hop gồm cả hóa đơn khớp điều kiện huy lẫn điều kiện tiền');
});

test('ket_hop sai -> 400', async () => {
  for (const q of ['ket_hop=xor', 'ket_hop=', 'ket_hop=1']) assert.equal((await goi(`/api/hoa-don?tu_ngay=2033-01-01&den_ngay=2033-12-31&${q}`, 'quanly')).status, 400, q);
});

test('tìm nâng cao tổng tiền: tham số sai -> 400, và không thể chèn SQL qua toan_tu', async () => {
  for (const q of ['toan_tu=gt', 'so_tien=1000', 'toan_tu=eq&so_tien=1', 'toan_tu=>&so_tien=1', "toan_tu=gt;DROP TABLE HoaDon&so_tien=1", 'toan_tu=gt&so_tien=abc', 'toan_tu=gt&so_tien=-5', 'toan_tu=gt&so_tien=99999999999']) {
    assert.equal((await goi(loc(`tu_ngay=2033-01-01&den_ngay=2033-12-31&${encodeURI(q)}`), 'quanly')).status, 400, q);
  }
  assert.equal((await pool.query("SELECT COUNT(*) AS n FROM HoaDon WHERE ma_nhan_vien = ?", [nv]))[0][0].n, 5, 'bảng HoaDon còn nguyên');
});

test('nhân viên không dùng được tìm nâng cao để vượt quyền xem hôm nay: vẫn bị chặn khoảng khác hôm nay', async () => {
  const r = await goi('/api/hoa-don?tu_ngay=2033-01-01&den_ngay=2033-12-31&toan_tu=gt&so_tien=0', 'nhanvien');
  assert.equal(r.status, 403);
});

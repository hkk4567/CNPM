// Test web khách: GET /api/cong-khai/san-pham (tìm nâng cao, lọc danh mục, sắp xếp, phân trang), /san-pham/:ma, /don-hang, /don-hang/:ma.
// Dữ liệu riêng: danh mục TEST_CS_DM, sản phẩm TEST_CS_* (không công thức nên không trừ kho), khách TEST_CS_*, SĐT 0999000555/666. Tự dọn.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
process.env.CONG_KHAI_TOI_DA_DAT_HANG = '1000';
process.env.CONG_KHAI_TOI_DA_DANG_NHAP = '1000';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const pool = require('../src/config/db');
const { taoApp } = require('../src/app');

const app = taoApp();
const MK = 'Matkhau123';
const SDT_A = '0999000555';
const SDT_B = '0999000666';
let dm; let spA; let spB; let spC; let spNgung; let tkA; let tkB;
const get = (d, t) => { const r = request(app).get(d); return t ? r.set('Authorization', `Bearer ${t}`) : r; };
const post = (d, b, t) => { const r = request(app).post(d); return (t ? r.set('Authorization', `Bearer ${t}`) : r).send(b); };

async function donDep() {
  await pool.query("DELETE c FROM ChiTietHoaDon c JOIN HoaDon h ON h.ma_hoa_don = c.ma_hoa_don JOIN KhachHang k ON k.ma_khach_hang = h.ma_khach_hang WHERE k.ten_khach_hang LIKE 'TEST\\_CS\\_%'");
  await pool.query("DELETE h FROM HoaDon h JOIN KhachHang k ON k.ma_khach_hang = h.ma_khach_hang WHERE k.ten_khach_hang LIKE 'TEST\\_CS\\_%'");
  await pool.query('DELETE FROM KhachHang WHERE ten_khach_hang LIKE ? OR so_dien_thoai IN (?, ?)', ['TEST\\_CS\\_%', SDT_A, SDT_B]);
  await pool.query("DELETE FROM SanPham WHERE ten_san_pham LIKE 'TEST\\_CS\\_%'");
  await pool.query("DELETE FROM DanhMuc WHERE ten_danh_muc = 'TEST_CS_DM'");
}
const them = async (ten, gia, moTa, trangThai = 'con_ban') =>
  (await pool.query('INSERT INTO SanPham (ma_danh_muc, ten_san_pham, gia_ban, mo_ta, trang_thai) VALUES (?, ?, ?, ?, ?)', [dm, ten, gia, moTa, trangThai]))[0].insertId;

before(async () => {
  await donDep();
  dm = (await pool.query("INSERT INTO DanhMuc (ten_danh_muc) VALUES ('TEST_CS_DM')"))[0].insertId;
  spA = await them('TEST_CS_Đường đen', 10000, 'Vị ngọt thanh');
  spB = await them('TEST_CS_Muối biển', 20000, 'Cà phê sữa muối');
  spC = await them('TEST_CS_Quế', 30000, null);
  spNgung = await them('TEST_CS_Ngừng', 5000, 'ngừng bán', 'ngung_ban');
  const dk = async (ten, sdt) => (await post('/api/cong-khai/dang-ky', { ten_khach_hang: ten, so_dien_thoai: sdt, mat_khau: MK })).body.data.token;
  tkA = await dk('TEST_CS_A', SDT_A);
  tkB = await dk('TEST_CS_B', SDT_B);
});
after(async () => { await donDep(); await pool.end(); });

const ten = r => r.body.data.map(s => s.ten_san_pham);

test('danh sách: không cần đăng nhập, có phân trang, danh mục, khoảng giá; món ngừng bán không hiện', async () => {
  const r = await get(`/api/cong-khai/san-pham?ma_danh_muc=${dm}`);
  assert.equal(r.status, 200);
  assert.deepEqual(ten(r).sort(), ['TEST_CS_Muối biển', 'TEST_CS_Quế', 'TEST_CS_Đường đen'].sort());
  assert.equal(r.body.tong_so_ban_ghi, 3);
  assert.equal(r.body.trang, 1);
  assert.equal(r.body.moi_trang, 12);
  assert.ok(r.body.danh_muc.some(d => d.ma_danh_muc === dm && d.so_san_pham === 3));
  assert.ok(r.body.khoang_gia.min <= 10000 && r.body.khoang_gia.max >= 30000);
  assert.ok(!('so_ly_toi_da' in r.body.data[0]), 'không lộ tồn kho');
  assert.ok('mo_ta' in r.body.data[0] && 'ma_danh_muc' in r.body.data[0]);
});

test('tìm kiếm: không phân biệt dấu/đ, nhiều từ (AND), khớp cả mô tả', async () => {
  const q = async k => ten(await get(`/api/cong-khai/san-pham?ma_danh_muc=${dm}&tu_khoa=${encodeURIComponent(k)}`));
  assert.deepEqual(await q('duong den'), ['TEST_CS_Đường đen']);
  assert.deepEqual(await q('ĐƯỜNG'), ['TEST_CS_Đường đen']);
  assert.deepEqual(await q('ngot thanh'), ['TEST_CS_Đường đen'], 'khớp mô tả');
  assert.deepEqual(await q('ca phe muoi'), ['TEST_CS_Muối biển'], 'mọi từ phải có (mô tả + tên)');
  assert.deepEqual(await q('muoi duong'), [], 'AND: một từ không có thì loại');
  assert.deepEqual((await q('   ')).length, 3, 'từ khóa toàn khoảng trắng = không lọc');
  assert.deepEqual(await q('%'), [], '% là ký tự thường');
});

test('lọc giá, sắp xếp, phân trang', async () => {
  const base = `/api/cong-khai/san-pham?ma_danh_muc=${dm}`;
  assert.deepEqual(ten(await get(`${base}&gia_tu=15000&gia_den=25000`)), ['TEST_CS_Muối biển']);
  assert.deepEqual(ten(await get(`${base}&sap_xep=gia_giam`)), ['TEST_CS_Quế', 'TEST_CS_Muối biển', 'TEST_CS_Đường đen']);
  assert.deepEqual(ten(await get(`${base}&sap_xep=gia_tang`)), ['TEST_CS_Đường đen', 'TEST_CS_Muối biển', 'TEST_CS_Quế']);
  const t2 = await get(`${base}&sap_xep=gia_tang&moi_trang=2&trang=2`);
  assert.deepEqual(ten(t2), ['TEST_CS_Quế']);
  assert.equal(t2.body.tong_so_ban_ghi, 3);
  assert.equal((await get(`${base}&chi_giam_gia=1`)).body.tong_so_ban_ghi, 0);
  assert.equal((await get(`${base}&chi_con_hang=true`)).body.tong_so_ban_ghi, 3, 'món không công thức = còn hàng');
});

test('lọc nhiều loại: ma_danh_muc=a,b (hoặc lặp tham số) trả món của BẤT KỲ loại nào; mã trùng/khoảng trắng vẫn đúng', async () => {
  const [[{ ma_danh_muc: dm2 }]] = await pool.query('SELECT ma_danh_muc FROM DanhMuc WHERE ma_danh_muc <> ? ORDER BY ma_danh_muc LIMIT 1', [dm]);
  const ngoai = (await get(`/api/cong-khai/san-pham?ma_danh_muc=${dm2}&moi_trang=48`)).body.tong_so_ban_ghi;
  const trong = (await get(`/api/cong-khai/san-pham?ma_danh_muc=${dm}`)).body.tong_so_ban_ghi;
  for (const q of [`ma_danh_muc=${dm},${dm2}`, `ma_danh_muc=${dm}&ma_danh_muc=${dm2}`, `ma_danh_muc=${dm},${dm2},${dm}`]) {
    const r = await get(`/api/cong-khai/san-pham?${q}&moi_trang=48`);
    assert.equal(r.status, 200, q);
    assert.equal(r.body.tong_so_ban_ghi, trong + ngoai, q);
  }
  // kết hợp với từ khóa: chỉ giữ món khớp trong các loại đã chọn
  const k = await get(`/api/cong-khai/san-pham?ma_danh_muc=${dm},${dm2}&tu_khoa=${encodeURIComponent('duong den')}`);
  assert.deepEqual(ten(k), ['TEST_CS_Đường đen']);
});

test('tham số sai -> 400', async () => {
  for (const q of ['gia_tu=5000&gia_den=1000', 'sap_xep=lung_tung', 'moi_trang=49', 'trang=0', 'gia_tu=abc', 'chi_con_hang=co', 'ma_danh_muc=x', 'ma_danh_muc=1,x', 'ma_danh_muc=1,,2', 'ma_danh_muc=0,2']) {
    const r = await get(`/api/cong-khai/san-pham?${q}`);
    assert.equal(r.status, 400, q);
  }
});

test('chi tiết sản phẩm: có mô tả + món cùng danh mục; ngừng bán/không có/sai mã -> 404/400', async () => {
  const r = await get(`/api/cong-khai/san-pham/${spA}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.data.ten_san_pham, 'TEST_CS_Đường đen');
  assert.equal(r.body.data.mo_ta, 'Vị ngọt thanh');
  assert.equal(r.body.data.con_hang, true);
  assert.deepEqual(r.body.data.lien_quan.map(s => s.ten_san_pham).sort(), ['TEST_CS_Muối biển', 'TEST_CS_Quế'].sort());
  assert.ok(!r.body.data.lien_quan.some(s => s.ma_san_pham === spA), 'không tự liên quan chính nó');
  assert.equal((await get(`/api/cong-khai/san-pham/${spC}`)).body.data.mo_ta, null);
  assert.equal((await get(`/api/cong-khai/san-pham/${spNgung}`)).status, 404);
  assert.equal((await get('/api/cong-khai/san-pham/99999999')).status, 404);
  assert.equal((await get('/api/cong-khai/san-pham/abc')).status, 400);
});

test('đơn hàng: bắt buộc đăng nhập khách (401)', async () => {
  assert.equal((await get('/api/cong-khai/don-hang')).status, 401);
  assert.equal((await get('/api/cong-khai/don-hang/1')).status, 401);
});

test('đơn hàng: khách thấy đơn của mình (mới nhất trước), chi tiết đúng, không thấy đơn người khác', async () => {
  assert.deepEqual((await get('/api/cong-khai/don-hang', tkA)).body.data, [], 'chưa đặt thì rỗng');
  const d1 = await post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: spA, so_luong: 2, ghi_chu: 'ít đá' }, { ma_san_pham: spB, so_luong: 1 }] }, tkA);
  assert.equal(d1.status, 201);
  const d2 = await post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: spC, so_luong: 1 }] }, tkA);
  const db1 = await post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: spC, so_luong: 3 }] }, tkB);
  assert.equal(db1.status, 201);

  const ds = await get('/api/cong-khai/don-hang', tkA);
  assert.equal(ds.status, 200);
  assert.equal(ds.body.tong_so_ban_ghi, 2);
  assert.deepEqual(ds.body.data.map(d => d.ma_hoa_don), [d2.body.data.ma_hoa_don, d1.body.data.ma_hoa_don], 'mới nhất trước');
  const don = ds.body.data[1];
  assert.equal(don.trang_thai, 'dang_pha_che');
  assert.equal(don.so_mon, 3);
  assert.equal(don.tong_tien_hang, 40000);
  assert.equal(don.tong_phai_tra, 40000);
  assert.equal(don.chi_tiet.length, 2);
  const dong = don.chi_tiet.find(c => c.ma_san_pham === spA);
  assert.deepEqual([dong.so_luong, dong.don_gia, dong.thanh_tien], [2, 10000, 20000]);
  assert.equal(dong.ghi_chu, 'ít đá', 'bỏ nhãn [Online] do hệ thống thêm');
  assert.ok(!JSON.stringify(ds.body).includes('Online]'), 'không lộ nhãn nội bộ');
  assert.ok(!('ten_nhan_vien' in don) && !('ma_nhan_vien' in don), 'không lộ nhân viên');

  const ct = await get(`/api/cong-khai/don-hang/${d1.body.data.ma_hoa_don}`, tkA);
  assert.equal(ct.status, 200);
  assert.equal(ct.body.data.so_thu_tu, d1.body.data.so_thu_tu);
  // đơn của người khác: 404 giống như không tồn tại
  assert.equal((await get(`/api/cong-khai/don-hang/${d1.body.data.ma_hoa_don}`, tkB)).status, 404);
  assert.equal((await get('/api/cong-khai/don-hang/99999999', tkA)).status, 404);
  assert.equal((await get('/api/cong-khai/don-hang', tkB)).body.tong_so_ban_ghi, 1);
});

test('đơn hàng: lọc trạng thái, phân trang, tham số sai', async () => {
  assert.equal((await get('/api/cong-khai/don-hang?trang_thai=dang_pha_che', tkA)).body.tong_so_ban_ghi, 2);
  assert.equal((await get('/api/cong-khai/don-hang?trang_thai=da_thanh_toan', tkA)).body.tong_so_ban_ghi, 0);
  const t = await get('/api/cong-khai/don-hang?moi_trang=1&trang=2', tkA);
  assert.equal(t.body.data.length, 1);
  assert.equal(t.body.tong_so_ban_ghi, 2);
  assert.equal((await get('/api/cong-khai/don-hang?trang_thai=abc', tkA)).status, 400);
  assert.equal((await get('/api/cong-khai/don-hang?moi_trang=31', tkA)).status, 400);
});

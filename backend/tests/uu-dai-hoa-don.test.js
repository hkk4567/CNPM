// Test ưu đãi cấp HÓA ĐƠN: khuyến mãi hóa đơn (tự động) + voucher (nhập mã) + cộng dồn với khuyến mãi sản phẩm.
// Dữ liệu riêng TEST_UD_*. Khuyến mãi hóa đơn của test có đơn tối thiểu 280.000đ (cao hơn mọi test khác ~255.000đ, thấp hơn ngưỡng 500.000đ của seed)
// nên không làm lệch tổng tiền của các file test chạy song song; được cho hết hạn ngay khi dùng xong.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const pool = require('../src/config/db');
const { taoApp } = require('../src/app');
const { voiKhoaTrigger } = require('./_tien-ich-snapshot');
const uuDai = require('../src/modules/uu-dai-hoa-don/uu-dai.service');

const app = taoApp();
const token = {};
const orders = [];
let sp; let dm; let kh; let kmSp;
const goi = (pt, duong, ten = 'nhanvien') => { const r = request(app)[pt](duong); return ten ? r.set('Authorization', `Bearer ${token[ten]}`) : r; };
const MOT_NGAY = 24 * 3600 * 1000;
const khoang = (tu = -1, den = 30) => ({ ngay_bat_dau: new Date(Date.now() + tu * MOT_NGAY).toISOString(), ngay_ket_thuc: new Date(Date.now() + den * MOT_NGAY).toISOString() });
async function taoOrder(soLy, maKhach = null) {
  const r = await goi('post', '/api/hoa-don').send({ ma_khach_hang: maKhach, items: [{ ma_san_pham: sp, so_luong: soLy }] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  orders.push(r.body.data.ma_hoa_don);
  return r.body.data;
}
const tra = ma => goi('post', `/api/hoa-don/${ma}/thanh-toan`).send({ phuong_thuc_thanh_toan: 'tien_mat' });

async function don() {
  await voiKhoaTrigger(pool, async () => {
    await pool.query('DROP TRIGGER IF EXISTS trg_readonly_hoadondathanhtoan_delete');
    try {
      const [rows] = await pool.query(`SELECT DISTINCT h.ma_hoa_don FROM HoaDon h JOIN ChiTietHoaDon c ON c.ma_hoa_don = h.ma_hoa_don JOIN SanPham s ON s.ma_san_pham = c.ma_san_pham WHERE s.ten_san_pham LIKE 'TEST\\_UD\\_%'`);
      const ids = [...new Set([...orders.map(Number), ...rows.map(r => Number(r.ma_hoa_don))])];
      if (ids.length) {
        await pool.query('DELETE FROM HoaDonDaThanhToan WHERE ma_hoa_don IN (?)', [ids]);
        await pool.query('DELETE FROM ChiTietHoaDon WHERE ma_hoa_don IN (?)', [ids]);
        await pool.query('DELETE FROM HoaDon WHERE ma_hoa_don IN (?)', [ids]);
      }
      await pool.query("DELETE FROM Voucher WHERE ma_code LIKE 'TESTUD%'");
      await pool.query("DELETE FROM KhuyenMaiHoaDon WHERE ten_khuyen_mai LIKE 'TEST\\_UD\\_%'");
      await pool.query("DELETE FROM KhuyenMai WHERE ten_khuyen_mai LIKE 'TEST\\_UD\\_%'");
      await pool.query("DELETE FROM SanPham WHERE ten_san_pham LIKE 'TEST\\_UD\\_%'");
      await pool.query("DELETE FROM KhachHang WHERE ten_khach_hang LIKE 'TEST\\_UD\\_%'");
      await pool.query("DELETE FROM DanhMuc WHERE ten_danh_muc LIKE 'TEST\\_UD\\_%'");
      orders.length = 0;
    } finally {
      await pool.query(`CREATE TRIGGER trg_readonly_hoadondathanhtoan_delete BEFORE DELETE ON HoaDonDaThanhToan FOR EACH ROW
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LỖI: Bảng HoaDonDaThanhToan chỉ được phép thêm mới, tuyệt đối không được sửa hay xóa!'`);
    }
  });
}

before(async () => {
  await don();
  for (const [ten, mk] of [['admin', 'Admin@123'], ['quanly', 'Quanly@123'], ['nhanvien', 'Nhanvien@123']]) {
    const r = await request(app).post('/api/auth/dang-nhap').send({ ten_dang_nhap: ten, mat_khau: mk });
    token[ten] = r.body?.data?.token; assert.ok(token[ten], `Đăng nhập ${ten} thất bại`);
  }
  dm = (await pool.query("INSERT INTO DanhMuc (ten_danh_muc) VALUES ('TEST_UD_DM')"))[0].insertId;
  sp = (await pool.query('INSERT INTO SanPham (ma_danh_muc, ten_san_pham, gia_ban) VALUES (?, ?, 110000)', [dm, 'TEST_UD_SP']))[0].insertId;
  kh = (await pool.query("INSERT INTO KhachHang (ten_khach_hang, so_dien_thoai) VALUES ('TEST_UD_KH', '0999000777')"))[0].insertId;
  // khuyến mãi theo SẢN PHẨM: giảm 10.000đ mỗi ly -> mỗi ly còn 100.000đ
  const r = await goi('post', '/api/khuyen-mai', 'quanly').send({ ten_khuyen_mai: 'TEST_UD_KM_SP', loai_giam: 'so_tien', gia_tri_giam: 10000, ...khoang(), ma_san_pham: [sp] });
  assert.equal(r.status, 201, JSON.stringify(r.body)); kmSp = r.body.data.ma_khuyen_mai;
});
after(async () => { try { await don(); } finally { await pool.end(); } });

// ---------- tính toán thuần ----------
test('soTienGiam: phần trăm/số tiền, làm tròn xuống, trần giam_toi_da, không vượt số tiền cơ sở', () => {
  assert.equal(uuDai.soTienGiam({ loai_giam: 'phan_tram', gia_tri_giam: 10, giam_toi_da: null }, 123456), 12345); // 12345,6 -> xuống
  assert.equal(uuDai.soTienGiam({ loai_giam: 'phan_tram', gia_tri_giam: 10, giam_toi_da: 5000 }, 123456), 5000);
  assert.equal(uuDai.soTienGiam({ loai_giam: 'so_tien', gia_tri_giam: 50000, giam_toi_da: null }, 30000), 30000, 'giảm không vượt tiền hàng');
  assert.equal(uuDai.soTienGiam({ loai_giam: 'phan_tram', gia_tri_giam: 100, giam_toi_da: null }, 777), 777);
  assert.equal(uuDai.soTienGiam({ loai_giam: 'phan_tram', gia_tri_giam: 10, giam_toi_da: null }, 0), 0);
});

test('tinhUuDai: chọn KM hóa đơn lợi nhất (đủ điều kiện), voucher tính trên SỐ CÒN LẠI, tổng không âm', () => {
  const km = [
    { ma: 1, ten: 'A', loai_giam: 'phan_tram', gia_tri_giam: 10, don_toi_thieu: 100000, giam_toi_da: 15000 },  // 300k -> 15.000 (bị trần)
    { ma: 2, ten: 'B', loai_giam: 'so_tien', gia_tri_giam: 20000, don_toi_thieu: 0, giam_toi_da: null },        // 20.000 -> lợi nhất
    { ma: 3, ten: 'C', loai_giam: 'phan_tram', gia_tri_giam: 50, don_toi_thieu: 400000, giam_toi_da: null },    // chưa đủ điều kiện
    { ma: 4, ten: 'D', loai_giam: 'so_tien', gia_tri_giam: 20000, don_toi_thieu: 0, giam_toi_da: null },        // bằng B -> giữ mã nhỏ hơn
  ];
  const vc = { ma: 9, ma_code: 'X', ten: 'V', loai_giam: 'phan_tram', gia_tri_giam: 10, giam_toi_da: null };
  const r = uuDai.tinhUuDai(300000, km, vc);
  assert.deepEqual(r.khuyen_mai_hoa_don, { ma: 2, ten: 'B', so_tien: 20000 });
  assert.equal(r.voucher.so_tien, 28000, '10% của (300.000 - 20.000)');
  assert.equal(r.tong_giam, 48000); assert.equal(r.tong_phai_tra, 252000);
  const re = uuDai.tinhUuDai(10000, [{ ma: 1, ten: 'A', loai_giam: 'so_tien', gia_tri_giam: 8000, don_toi_thieu: 0, giam_toi_da: null }], { ma: 9, ma_code: 'X', ten: 'V', loai_giam: 'so_tien', gia_tri_giam: 8000, giam_toi_da: null });
  assert.equal(re.tong_phai_tra, 0, 'voucher chỉ giảm phần còn lại (2.000), không âm');
  assert.deepEqual(uuDai.tinhUuDai(50000, [], null), { khuyen_mai_hoa_don: null, voucher: null, tong_giam: 0, tong_phai_tra: 50000 });
});

test('phanBoGiam: tổng phân bổ luôn đúng bằng tổng giảm và không dòng nào bị giảm quá thành tiền của nó', () => {
  assert.deepEqual(uuDai.phanBoGiam([100000, 100000, 100000], 35000), [11667, 11667, 11666]);
  assert.deepEqual(uuDai.phanBoGiam([50000, 0, 150000], 0), [0, 0, 0]);
  for (let lan = 0; lan < 500; lan++) {
    const n = 1 + Math.floor(Math.random() * 6);
    const tt = Array.from({ length: n }, () => Math.floor(Math.random() * 300) * 1000);
    const tong = tt.reduce((s, x) => s + x, 0);
    const giam = Math.floor(Math.random() * (tong + 1));
    const p = uuDai.phanBoGiam(tt, giam);
    assert.equal(p.reduce((s, x) => s + x, 0), tong > 0 ? giam : 0, JSON.stringify({ tt, giam, p }));
    p.forEach((x, i) => assert.ok(x >= 0 && x <= tt[i], JSON.stringify({ tt, giam, p })));
  }
});

// ---------- quản lý khuyến mãi hóa đơn ----------
test('KM hóa đơn: tạo/xem/sửa/xóa, kiểm tra đầu vào, danh sách theo trạng thái, nhân viên 403', async () => {
  const hop = { ten_khuyen_mai: 'TEST_UD_KM_QL', loai_giam: 'phan_tram', gia_tri_giam: 8, don_toi_thieu: 999000, giam_toi_da: 10000, ...khoang(2, 10) };
  const t = await goi('post', '/api/khuyen-mai-hoa-don', 'quanly').send(hop);
  assert.equal(t.status, 201, JSON.stringify(t.body));
  const ma = t.body.data.ma;
  assert.equal(t.body.data.trang_thai, 'sap_dien_ra'); assert.equal(t.body.data.so_luot_dung, 0); assert.equal(t.body.data.giam_toi_da, 10000);
  const macDinh = await goi('post', '/api/khuyen-mai-hoa-don', 'admin').send({ ten_khuyen_mai: 'TEST_UD_KM_MD', loai_giam: 'so_tien', gia_tri_giam: 5000, ...khoang(2, 3) });
  assert.equal(macDinh.status, 201); assert.equal(macDinh.body.data.don_toi_thieu, 0); assert.equal(macDinh.body.data.giam_toi_da, null);

  for (const [mo_ta, body] of [
    ['phần trăm > 100', { ...hop, gia_tri_giam: 120 }], ['ngày bắt đầu sau ngày kết thúc', { ...hop, ...khoang(5, 1) }], ['thiếu tên', { ...hop, ten_khuyen_mai: undefined }],
    ['giá trị 0', { ...hop, gia_tri_giam: 0 }], ['đơn tối thiểu âm', { ...hop, don_toi_thieu: -1 }], ['giảm tối đa 0', { ...hop, giam_toi_da: 0 }], ['trường lạ', { ...hop, ma_code: 'ABC' }],
  ]) assert.equal((await goi('post', '/api/khuyen-mai-hoa-don', 'quanly').send(body)).status, 400, mo_ta);

  // sửa: kiểm tra chéo trên giá trị SAU khi gộp (đổi sang phan_tram khi giá trị cũ > 100)
  assert.equal((await goi('patch', `/api/khuyen-mai-hoa-don/${ma}`, 'quanly').send({ don_toi_thieu: 888000 })).body.data.don_toi_thieu, 888000);
  const macDinhMa = macDinh.body.data.ma;
  await goi('patch', `/api/khuyen-mai-hoa-don/${macDinhMa}`, 'quanly').send({ gia_tri_giam: 500 }); // so_tien: 500đ hợp lệ
  assert.equal((await goi('patch', `/api/khuyen-mai-hoa-don/${macDinhMa}`, 'quanly').send({ loai_giam: 'phan_tram', gia_tri_giam: 500 })).status, 400);
  assert.equal((await goi('patch', `/api/khuyen-mai-hoa-don/${macDinhMa}`, 'quanly').send({ loai_giam: 'phan_tram' })).status, 400, 'giá trị cũ 500 gộp với phan_tram -> vượt 100%');
  assert.equal((await goi('patch', `/api/khuyen-mai-hoa-don/${macDinhMa}`, 'quanly').send({ ten_khuyen_mai: 'x', ma_code: 'Q' })).status, 400, 'trường không được sửa');

  const ds = await goi('get', '/api/khuyen-mai-hoa-don?trang_thai=sap_dien_ra&moi_trang=100', 'quanly');
  assert.ok(ds.body.data.some(x => x.ma === ma) && ds.body.data.every(x => x.trang_thai === 'sap_dien_ra'), 'lọc theo trạng thái');
  assert.equal((await goi('get', '/api/khuyen-mai-hoa-don?trang_thai=sai', 'quanly')).status, 400);
  assert.equal((await goi('get', `/api/khuyen-mai-hoa-don/${ma}`, 'admin')).status, 200);
  assert.equal((await goi('get', '/api/khuyen-mai-hoa-don/99999999', 'admin')).status, 404);

  for (const [pt, duong] of [['get', '/api/khuyen-mai-hoa-don'], ['post', '/api/khuyen-mai-hoa-don'], ['patch', `/api/khuyen-mai-hoa-don/${ma}`], ['delete', `/api/khuyen-mai-hoa-don/${ma}`], ['get', '/api/voucher'], ['post', '/api/voucher']]) {
    assert.equal((await goi(pt, duong, 'nhanvien').send({})).status, 403, `${pt} ${duong}`);
  }
  assert.equal((await goi('get', '/api/khuyen-mai-hoa-don', null)).status, 401);
  assert.equal((await goi('delete', `/api/khuyen-mai-hoa-don/${ma}`, 'quanly')).body.data.da_xoa, true);
  assert.equal((await goi('delete', `/api/khuyen-mai-hoa-don/${ma}`, 'quanly')).status, 404);
  await goi('delete', `/api/khuyen-mai-hoa-don/${macDinhMa}`, 'quanly');
});

// ---------- quản lý voucher ----------
test('Voucher: mã code tự IN HOA + duy nhất, không đổi được ma_code, kiểm tra đầu vào, xóa', async () => {
  const hop = { ma_code: 'testud-quanly', ten_voucher: 'TEST_UD_VC', loai_giam: 'so_tien', gia_tri_giam: 10000, don_toi_thieu: 50000, ...khoang() };
  const t = await goi('post', '/api/voucher', 'quanly').send(hop);
  assert.equal(t.status, 201, JSON.stringify(t.body));
  assert.equal(t.body.data.ma_code, 'TESTUD-QUANLY'); assert.equal(t.body.data.trang_thai, 'dang_chay'); assert.equal(t.body.data.tong_da_giam, 0);
  assert.equal((await goi('post', '/api/voucher', 'admin').send({ ...hop, ma_code: 'TESTUD-QUANLY' })).status, 409, 'trùng mã (không phân biệt hoa thường)');
  for (const ma_code of ['ab', 'có dấu', 'mã có khoảng trắng', 'X'.repeat(31)]) assert.equal((await goi('post', '/api/voucher', 'quanly').send({ ...hop, ma_code })).status, 400, ma_code);
  assert.equal((await goi('post', '/api/voucher', 'quanly').send({ ...hop, ma_code: undefined })).status, 400, 'thiếu ma_code');
  assert.equal((await goi('patch', `/api/voucher/${t.body.data.ma}`, 'quanly').send({ ma_code: 'TESTUD-DOI' })).status, 400, 'ma_code không đổi được');
  const sua = await goi('patch', `/api/voucher/${t.body.data.ma}`, 'quanly').send({ gia_tri_giam: 15000, giam_toi_da: 12000 });
  assert.equal(sua.body.data.gia_tri_giam, 15000); assert.equal(sua.body.data.giam_toi_da, 12000);
  assert.equal((await goi('delete', `/api/voucher/${t.body.data.ma}`, 'quanly')).body.data.da_xoa, true);
});

// ---------- luồng POS: xem trước, nhập voucher, thanh toán, snapshot, báo cáo ----------
test('thanh toán: KM sản phẩm + KM hóa đơn + voucher cộng dồn; snapshot, phân bổ vào dòng, điểm, báo cáo khớp', async () => {
  const km = await goi('post', '/api/khuyen-mai-hoa-don', 'quanly').send({ ten_khuyen_mai: 'TEST_UD_KM_POS', loai_giam: 'phan_tram', gia_tri_giam: 10, don_toi_thieu: 280000, giam_toi_da: 25000, ...khoang() });
  assert.equal(km.status, 201);
  const vc = await goi('post', '/api/voucher', 'quanly').send({ ma_code: 'TESTUD10K', ten_voucher: 'TEST_UD_VC10K', loai_giam: 'so_tien', gia_tri_giam: 10000, don_toi_thieu: 100000, ...khoang() });
  assert.equal(vc.status, 201);

  const hd = await taoOrder(3, kh); // 3 x 110.000, KM sản phẩm -10.000/ly => sau giảm sản phẩm 300.000
  const ma = hd.ma_hoa_don;
  assert.equal(hd.tong_tien_tam_tinh, 300000); assert.equal(hd.tong_giam_gia, 30000);

  // xem trước khi chưa có voucher: chỉ KM hóa đơn (10% = 30.000, bị trần 25.000)
  let ct = (await goi('get', `/api/hoa-don/${ma}`)).body.data;
  assert.equal(ct.uu_dai.khuyen_mai_hoa_don.so_tien, 25000); assert.equal(ct.uu_dai.voucher, null); assert.equal(ct.uu_dai.tong_phai_tra, 275000);

  // nhập voucher: mã sai 404, thường/hoa đều được
  assert.equal((await goi('post', `/api/hoa-don/${ma}/voucher`).send({ ma_code: 'KHONGCO' })).status, 404);
  assert.equal((await goi('post', `/api/hoa-don/${ma}/voucher`).send({})).status, 400);
  const ap = await goi('post', `/api/hoa-don/${ma}/voucher`).send({ ma_code: 'testud10k' });
  assert.equal(ap.status, 200, JSON.stringify(ap.body));
  assert.equal(ap.body.data.ma_code_voucher, 'TESTUD10K');
  assert.equal(ap.body.data.uu_dai.voucher.so_tien, 10000); assert.equal(ap.body.data.uu_dai.tong_giam, 35000); assert.equal(ap.body.data.uu_dai.tong_phai_tra, 265000);

  // voucher đang gắn vào order => không xóa được
  assert.equal((await goi('delete', `/api/voucher/${vc.body.data.ma}`, 'quanly')).status, 409);

  const res = await tra(ma);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.diem_cong, 26, 'điểm tính trên số tiền khách thực trả: floor(265.000 / 10.000)');
  assert.equal(Number(res.body.data.hoa_don.tong_tien), 265000);
  assert.equal(res.body.data.hoa_don.uu_dai.tong_phai_tra, 265000);

  const [[snap]] = await pool.query('SELECT * FROM HoaDonDaThanhToan WHERE ma_hoa_don = ?', [ma]);
  assert.deepEqual([Number(snap.tong_tien_hang), Number(snap.tong_giam_gia), Number(snap.giam_gia_hoa_don), Number(snap.giam_gia_voucher), Number(snap.tong_tien)], [330000, 30000, 25000, 10000, 265000]);
  assert.equal(snap.ma_km_hoa_don, km.body.data.ma); assert.equal(snap.ma_voucher, vc.body.data.ma);
  const [[{ phanBo }]] = await pool.query('SELECT SUM(giam_gia_hd) AS phanBo FROM ChiTietHoaDon WHERE ma_hoa_don = ?', [ma]);
  assert.equal(Number(phanBo), 35000, 'phần giảm cấp hóa đơn được phân bổ hết vào các dòng');

  // xem lại hóa đơn đã thanh toán: lấy số đã chụp, vẫn đúng khi KM/voucher bị sửa sau đó
  await goi('patch', `/api/khuyen-mai-hoa-don/${km.body.data.ma}`, 'quanly').send({ gia_tri_giam: 1, ...khoang(-3, -2) });
  await goi('patch', `/api/voucher/${vc.body.data.ma}`, 'quanly').send({ gia_tri_giam: 1, ...khoang(-3, -2) });
  ct = (await goi('get', `/api/hoa-don/${ma}`)).body.data;
  assert.deepEqual([ct.uu_dai.khuyen_mai_hoa_don.so_tien, ct.uu_dai.voucher.so_tien, ct.uu_dai.voucher.ma_code, ct.uu_dai.tong_phai_tra], [25000, 10000, 'TESTUD10K', 265000]);

  // thống kê dùng: KM hóa đơn / voucher ghi nhận lượt dùng và tổng đã giảm
  const xemKm = (await goi('get', `/api/khuyen-mai-hoa-don/${km.body.data.ma}`, 'quanly')).body.data;
  const xemVc = (await goi('get', `/api/voucher/${vc.body.data.ma}`, 'quanly')).body.data;
  assert.deepEqual([xemKm.so_luot_dung, xemKm.tong_da_giam, xemVc.so_luot_dung, xemVc.tong_da_giam, xemVc.trang_thai], [1, 25000, 1, 10000, 'het_han']);
  assert.equal((await goi('delete', `/api/voucher/${vc.body.data.ma}`, 'quanly')).status, 409, 'đã dùng thì không xóa');
  assert.equal((await goi('delete', `/api/khuyen-mai-hoa-don/${km.body.data.ma}`, 'quanly')).status, 409);

  // báo cáo theo sản phẩm: doanh thu của sản phẩm test = số khách thực trả (đã gồm phần giảm cấp hóa đơn)
  const homNay = new Date().toISOString().slice(0, 10);
  const bc = await goi('get', `/api/bao-cao/san-pham-ban-chay?tu_ngay=${homNay}&den_ngay=${homNay}&top=100&xep_theo=doanh_thu`, 'admin');
  assert.equal(Number(bc.body.data.find(x => x.ma_san_pham === sp).doanh_thu), 265000, 'BC-02 khớp doanh thu hóa đơn');
  const hdDanhMuc = await goi('get', `/api/bao-cao/doanh-thu-theo-danh-muc?tu_ngay=${homNay}&den_ngay=${homNay}`, 'admin');
  assert.equal(Number(hdDanhMuc.body.data.find(x => x.ten_danh_muc === 'TEST_UD_DM').doanh_thu), 265000, 'BC-03 khớp doanh thu hóa đơn');
});

test('voucher hết hạn/không đủ điều kiện: chặn lúc nhập và lúc thanh toán (409, order vẫn mở); bỏ voucher thì thanh toán được', async () => {
  const hetHan = await goi('post', '/api/voucher', 'quanly').send({ ma_code: 'TESTUD-HETHAN', ten_voucher: 'TEST_UD_VC_HH', loai_giam: 'phan_tram', gia_tri_giam: 10, ...khoang(-5, -1) });
  const sapToi = await goi('post', '/api/voucher', 'quanly').send({ ma_code: 'TESTUD-SAPTOI', ten_voucher: 'TEST_UD_VC_ST', loai_giam: 'phan_tram', gia_tri_giam: 10, ...khoang(1, 5) });
  const cao = await goi('post', '/api/voucher', 'quanly').send({ ma_code: 'TESTUD-DON200K', ten_voucher: 'TEST_UD_VC_200', loai_giam: 'phan_tram', gia_tri_giam: 10, don_toi_thieu: 200000, ...khoang() });
  assert.equal([hetHan, sapToi, cao].every(x => x.status === 201), true);

  const hd = await taoOrder(3); // 300.000 sau giảm sản phẩm (KM hóa đơn của test trước đã hết hạn)
  const ma = hd.ma_hoa_don;
  const loiMa = async code => { const r = await goi('post', `/api/hoa-don/${ma}/voucher`).send({ ma_code: code }); return [r.status, r.body.loi]; };
  assert.deepEqual(await loiMa('TESTUD-HETHAN'), [409, 'VOUCHER_HET_HAN']);
  assert.deepEqual(await loiMa('TESTUD-SAPTOI'), [409, 'VOUCHER_CHUA_BAT_DAU']);
  assert.equal((await goi('post', `/api/hoa-don/${ma}/voucher`).send({ ma_code: 'TESTUD-DON200K' })).status, 200);

  // giảm số lượng xuống 1 ly (100.000đ < 200.000đ) sau khi đã nhập voucher: lúc thanh toán bị chặn, order giữ nguyên
  const dong = (await goi('get', `/api/hoa-don/${ma}`)).body.data.chi_tiet[0].ma_chi_tiet;
  assert.equal((await goi('patch', `/api/hoa-don/${ma}/dong/${dong}`).send({ so_luong: 1 })).status, 200);
  const xem = (await goi('get', `/api/hoa-don/${ma}`)).body.data;
  assert.equal(xem.uu_dai.voucher, null, 'xem trước: voucher không còn đủ điều kiện nên không tính'); assert.equal(xem.uu_dai.canh_bao_voucher.ma, 'VOUCHER_CHUA_DU_DIEU_KIEN');
  const chan = await tra(ma);
  assert.equal(chan.status, 409); assert.equal(chan.body.loi, 'VOUCHER_CHUA_DU_DIEU_KIEN');
  assert.equal((await goi('get', `/api/hoa-don/${ma}`)).body.data.trang_thai, 'dang_pha_che', 'order vẫn mở');
  assert.equal((await pool.query('SELECT 1 FROM HoaDonDaThanhToan WHERE ma_hoa_don = ?', [ma]))[0].length, 0, 'không ghi snapshot khi bị chặn');

  // bỏ voucher rồi thanh toán bình thường
  const bo = await goi('delete', `/api/hoa-don/${ma}/voucher`);
  assert.equal(bo.status, 200); assert.equal(bo.body.data.uu_dai.voucher, null); assert.equal(bo.body.data.ma_voucher, null);
  const ok = await tra(ma);
  assert.equal(ok.status, 200, JSON.stringify(ok.body)); assert.equal(Number(ok.body.data.hoa_don.tong_tien), 100000);
  const [[snap]] = await pool.query('SELECT giam_gia_hoa_don, giam_gia_voucher, ma_km_hoa_don, ma_voucher FROM HoaDonDaThanhToan WHERE ma_hoa_don = ?', [ma]);
  assert.deepEqual([Number(snap.giam_gia_hoa_don), Number(snap.giam_gia_voucher), snap.ma_km_hoa_don, snap.ma_voucher], [0, 0, null, null]);

  // order đã thanh toán / đã hủy: không nhập, không bỏ voucher
  assert.equal((await goi('post', `/api/hoa-don/${ma}/voucher`).send({ ma_code: 'TESTUD-DON200K' })).status, 409);
  assert.equal((await goi('delete', `/api/hoa-don/${ma}/voucher`)).status, 409);
  const h2 = await taoOrder(1);
  assert.equal((await goi('post', `/api/hoa-don/${h2.ma_hoa_don}/huy`).send({})).status, 200);
  assert.equal((await goi('post', `/api/hoa-don/${h2.ma_hoa_don}/voucher`).send({ ma_code: 'TESTUD-DON200K' })).status, 409);
  assert.equal((await goi('get', `/api/hoa-don/${h2.ma_hoa_don}`)).body.data.uu_dai, null, 'order đã hủy: không có uu_dai');
  assert.equal((await goi('post', '/api/hoa-don/99999999/voucher').send({ ma_code: 'TESTUD-DON200K' })).status, 404);
});

test('voucher hết hạn đúng lúc thanh toán (hết hạn sau khi đã nhập): 409 VOUCHER_HET_HAN, đổi sang voucher khác thì thanh toán được', async () => {
  const a = await goi('post', '/api/voucher', 'quanly').send({ ma_code: 'TESTUD-A', ten_voucher: 'TEST_UD_VC_A', loai_giam: 'phan_tram', gia_tri_giam: 10, ...khoang() });
  const b = await goi('post', '/api/voucher', 'quanly').send({ ma_code: 'TESTUD-B', ten_voucher: 'TEST_UD_VC_B', loai_giam: 'phan_tram', gia_tri_giam: 50, giam_toi_da: 20000, ...khoang() });
  const hd = await taoOrder(2, kh); const ma = hd.ma_hoa_don; // 200.000 sau giảm sản phẩm
  assert.equal((await goi('post', `/api/hoa-don/${ma}/voucher`).send({ ma_code: 'TESTUD-A' })).status, 200);
  await pool.query('UPDATE Voucher SET ngay_ket_thuc = NOW() - INTERVAL 1 MINUTE, ngay_bat_dau = NOW() - INTERVAL 1 DAY WHERE ma_voucher = ?', [a.body.data.ma]);
  const chan = await tra(ma);
  assert.deepEqual([chan.status, chan.body.loi], [409, 'VOUCHER_HET_HAN']);
  // đổi voucher: nhập mã khác ghi đè mã cũ
  const doi = await goi('post', `/api/hoa-don/${ma}/voucher`).send({ ma_code: 'TESTUD-B' });
  assert.equal(doi.body.data.uu_dai.voucher.ma_code, 'TESTUD-B'); assert.equal(doi.body.data.uu_dai.voucher.so_tien, 20000, '50% bị trần 20.000');
  const ok = await tra(ma);
  assert.equal(ok.status, 200); assert.equal(Number(ok.body.data.hoa_don.tong_tien), 180000);
  assert.equal(ok.body.data.diem_cong, 18);
  void b;
});

// ---------- giới hạn lượt dùng voucher ----------
const taoKh = async (ten, sdt) => (await pool.query('INSERT INTO KhachHang (ten_khach_hang, so_dien_thoai) VALUES (?, ?)', [ten, sdt]))[0].insertId;
const taoVc = async (ma, them = {}) => {
  const r = await goi('post', '/api/voucher', 'quanly').send({ ma_code: ma, ten_voucher: `TEST_UD_${ma}`, loai_giam: 'so_tien', gia_tri_giam: 10000, ...khoang(), ...them });
  assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data;
};
const nhap = (ma, code) => goi('post', `/api/hoa-don/${ma}/voucher`).send({ ma_code: code });

test('lyDoVoucherKhongDung: hết lượt tổng, cần khách, khách đã dùng đủ lần; không truyền dung thì bỏ qua giới hạn', () => {
  const v = { ma_code: 'X', dang_hieu_luc: 1, chua_bat_dau: 0, don_toi_thieu: 0, so_luot_toi_da: 5, moi_khach_toi_da: 1, chu_ky_ngay: 30 };
  assert.equal(uuDai.lyDoVoucherKhongDung(v, 1000), null);
  assert.equal(uuDai.lyDoVoucherKhongDung(v, 1000, { co_khach: true, tong: 0, khach: 0 }), null);
  assert.equal(uuDai.lyDoVoucherKhongDung(v, 1000, { co_khach: true, tong: 5, khach: 0 }).ma, 'VOUCHER_HET_LUOT');
  assert.equal(uuDai.lyDoVoucherKhongDung(v, 1000, { co_khach: false, tong: 0, khach: 0 }).ma, 'VOUCHER_CAN_KHACH');
  const da = uuDai.lyDoVoucherKhongDung(v, 1000, { co_khach: true, tong: 1, khach: 1 });
  assert.equal(da.ma, 'VOUCHER_KHACH_DA_DUNG'); assert.match(da.thong_bao, /30 ngày gần nhất/);
  assert.equal(uuDai.lyDoVoucherKhongDung({ ...v, moi_khach_toi_da: null, chu_ky_ngay: null, so_luot_toi_da: null }, 1000, { co_khach: false, tong: 99, khach: 99 }), null, 'không giới hạn thì khách lẻ vẫn dùng được');
});

test('Voucher giới hạn lượt: kiểm tra đầu vào, mặc định không giới hạn, sửa được và đưa về null', async () => {
  const sai = (them, truong) => goi('post', '/api/voucher', 'quanly').send({ ma_code: 'TESTUD-L0', ten_voucher: 'TEST_UD_L0', loai_giam: 'so_tien', gia_tri_giam: 1000, ...khoang(), ...them })
    .then(r => { assert.equal(r.status, 400, JSON.stringify(them)); assert.ok(JSON.stringify(r.body).includes(truong), JSON.stringify(r.body)); });
  await sai({ so_luot_toi_da: 0 }, 'so_luot_toi_da');
  await sai({ moi_khach_toi_da: 1.5 }, 'moi_khach_toi_da');
  await sai({ chu_ky_ngay: 7 }, 'chu_ky_ngay');                      // có chu kỳ mà không có moi_khach_toi_da
  const mac = await taoVc('TESTUD-L1');
  assert.deepEqual([mac.so_luot_toi_da, mac.moi_khach_toi_da, mac.chu_ky_ngay, mac.so_luot_dung], [null, null, null, 0]);
  const gh = await goi('patch', `/api/voucher/${mac.ma}`, 'quanly').send({ so_luot_toi_da: 10, moi_khach_toi_da: 1, chu_ky_ngay: 30 });
  assert.deepEqual([gh.status, gh.body.data.so_luot_toi_da, gh.body.data.moi_khach_toi_da, gh.body.data.chu_ky_ngay], [200, 10, 1, 30]);
  const loi = await goi('patch', `/api/voucher/${mac.ma}`, 'quanly').send({ moi_khach_toi_da: null }); // còn chu_ky_ngay=30 -> không hợp lệ
  assert.equal(loi.status, 400);
  const bo = await goi('patch', `/api/voucher/${mac.ma}`, 'quanly').send({ moi_khach_toi_da: null, chu_ky_ngay: null, so_luot_toi_da: null });
  assert.deepEqual([bo.status, bo.body.data.moi_khach_toi_da, bo.body.data.chu_ky_ngay, bo.body.data.so_luot_toi_da], [200, null, null, null]);
});

test('mỗi khách 1 lần + tổng 2 lượt: khách lẻ bị chặn, khách đã dùng bị chặn, hết lượt tổng thì khách mới cũng bị chặn', async () => {
  const [a, b, c] = [await taoKh('TEST_UD_KA', '0999000801'), await taoKh('TEST_UD_KB', '0999000802'), await taoKh('TEST_UD_KC', '0999000803')];
  await taoVc('TESTUD-LUOT', { so_luot_toi_da: 2, moi_khach_toi_da: 1 });
  const le = await taoOrder(1);
  const r0 = await nhap(le.ma_hoa_don, 'TESTUD-LUOT');
  assert.deepEqual([r0.status, r0.body.loi], [409, 'VOUCHER_CAN_KHACH']);
  const a1 = await taoOrder(1, a);
  assert.equal((await nhap(a1.ma_hoa_don, 'TESTUD-LUOT')).status, 200);
  assert.equal((await tra(a1.ma_hoa_don)).status, 200);
  const a2 = await taoOrder(1, a);
  const r1 = await nhap(a2.ma_hoa_don, 'testud-luot');
  assert.deepEqual([r1.status, r1.body.loi], [409, 'VOUCHER_KHACH_DA_DUNG']);
  const b1 = await taoOrder(1, b);
  assert.equal((await nhap(b1.ma_hoa_don, 'TESTUD-LUOT')).status, 200);
  assert.equal((await tra(b1.ma_hoa_don)).status, 200);
  const c1 = await taoOrder(1, c);
  const r2 = await nhap(c1.ma_hoa_don, 'TESTUD-LUOT');
  assert.deepEqual([r2.status, r2.body.loi], [409, 'VOUCHER_HET_LUOT']);
  const ds = await goi('get', '/api/voucher?moi_trang=100', 'quanly');
  assert.equal(ds.body.data.find(v => v.ma_code === 'TESTUD-LUOT').so_luot_dung, 2);
  // order lẻ vẫn thanh toán được khi không dùng voucher
  assert.equal((await tra(le.ma_hoa_don)).status, 200);
});

test('xem trước cảnh báo khi đổi khách/lượt đã hết; thanh toán đồng thời cùng khách + cùng voucher chỉ một đơn được giảm', async () => {
  const k = await taoKh('TEST_UD_KD', '0999000804');
  await taoVc('TESTUD-DT', { moi_khach_toi_da: 1 });
  const x = await taoOrder(1, k); const y = await taoOrder(1, k);
  assert.equal((await nhap(x.ma_hoa_don, 'TESTUD-DT')).status, 200);
  assert.equal((await nhap(y.ma_hoa_don, 'TESTUD-DT')).status, 200, 'cả hai cùng nhập được vì order đang mở chưa giữ chỗ');
  const [r1, r2] = await Promise.all([tra(x.ma_hoa_don), tra(y.ma_hoa_don)]);
  assert.deepEqual([r1.status, r2.status].sort(), [200, 409]);
  const thua = r1.status === 409 ? r1 : r2; const maThua = r1.status === 409 ? x.ma_hoa_don : y.ma_hoa_don;
  assert.equal(thua.body.loi, 'VOUCHER_KHACH_DA_DUNG');
  const xem = await goi('get', `/api/hoa-don/${maThua}`);
  assert.equal(xem.body.data.trang_thai !== 'da_thanh_toan', true, 'order bị chặn vẫn mở');
  assert.equal(xem.body.data.uu_dai.canh_bao_voucher.ma, 'VOUCHER_KHACH_DA_DUNG');
  assert.equal(xem.body.data.uu_dai.voucher, null);
  assert.equal((await goi('delete', `/api/hoa-don/${maThua}/voucher`)).status, 200);
  assert.equal((await tra(maThua)).status, 200, 'bỏ voucher thì thanh toán được');
});

test('khoảng tính theo khách: chu_ky_ngay tính N ngày gần nhất; không có chu kỳ thì tính từ ngày bắt đầu của voucher', async () => {
  const repo = require('../src/modules/uu-dai-hoa-don/uu-dai.repository');
  const k = await taoKh('TEST_UD_KE', '0999000805');
  const v = await taoVc('TESTUD-KHOANG', { moi_khach_toi_da: 1, chu_ky_ngay: 30 });
  const o = await taoOrder(1, k);
  assert.equal((await nhap(o.ma_hoa_don, 'TESTUD-KHOANG')).status, 200);
  assert.equal((await tra(o.ma_hoa_don)).status, 200);
  const dem = (them, ma = k) => repo.demLuotDung({ ma: v.ma, chu_ky_ngay: null, ngay_bat_dau: new Date(Date.now() - MOT_NGAY), ...them }, ma);
  assert.deepEqual(await dem({ chu_ky_ngay: 30 }), { tong: 1, khach: 1 });
  assert.deepEqual(await dem({ chu_ky_ngay: 1 }), { tong: 1, khach: 1 });
  assert.deepEqual(await dem({}), { tong: 1, khach: 1 }, 'không chu kỳ: từ ngày bắt đầu (hôm qua)');
  assert.deepEqual(await dem({ ngay_bat_dau: new Date(Date.now() + MOT_NGAY) }), { tong: 1, khach: 0 }, 'đợt mới bắt đầu sau lần dùng -> khách được dùng lại');
  assert.deepEqual(await dem({ chu_ky_ngay: 30 }, null), { tong: 1, khach: 0 }, 'khách lẻ không có lượt theo khách');
});

// ---------- tìm nâng cao ----------
test('tìm nâng cao voucher: từ khóa không dấu, loại, toán tử giá trị/đơn tối thiểu/lượt dùng, khoảng thời gian áp dụng, loại giới hạn', async () => {
  const ngay = n => new Date(Date.now() + n * MOT_NGAY).toISOString().slice(0, 10);
  const k = await taoKh('TEST_UD_KTK', '0999000806');
  const a = await taoVc('TESTUD-TKA', { ten_voucher: 'TEST_UD_TK Chào bạn', loai_giam: 'phan_tram', gia_tri_giam: 10, don_toi_thieu: 50000, so_luot_toi_da: 100, moi_khach_toi_da: 1, chu_ky_ngay: 30, ...khoang(-1, 10) });
  await taoVc('TESTUD-TKB', { ten_voucher: 'TEST_UD_TK Đường ngọt', loai_giam: 'so_tien', gia_tri_giam: 20000, don_toi_thieu: 100000, ...khoang(20, 40) });
  await taoVc('TESTUD-TKC', { ten_voucher: 'TEST_UD_TK Cũ', loai_giam: 'phan_tram', gia_tri_giam: 30, don_toi_thieu: 0, so_luot_toi_da: 5, ...khoang(-40, -10) });
  const o = await taoOrder(1, k);
  assert.equal((await nhap(o.ma_hoa_don, 'TESTUD-TKA')).status, 200);
  assert.equal((await tra(o.ma_hoa_don)).status, 200);
  const tim = async (qs, duong = '/api/voucher') => {
    const r = await goi('get', `${duong}?moi_trang=100&${qs}`, 'quanly');
    assert.equal(r.status, 200, `${qs} -> ${JSON.stringify(r.body)}`);
    return r.body.data.map(v => v.ma_code ?? v.ten_khuyen_mai).sort().map(x => x.replace('TESTUD-TK', '')).join(',');
  };
  const co = 'q=TESTUD-TK';
  assert.equal(await tim(co), 'A,B,C');
  assert.equal(await tim('q=duong ngot'), 'B', 'không phân biệt dấu và đ/d');
  assert.equal(await tim('q=TEST_UD_TK chao ban'), 'A');
  assert.equal(await tim(`${co}&loai_giam=phan_tram`), 'A,C');
  assert.equal(await tim(`${co}&trang_thai=het_han`), 'C');
  assert.equal(await tim(`${co}&loai_giam=phan_tram&gia_tri_giam_toan_tu=gt&gia_tri_giam=10`), 'C');
  assert.equal(await tim(`${co}&loai_giam=phan_tram&gia_tri_giam_toan_tu=gte&gia_tri_giam=10`), 'A,C');
  assert.equal(await tim(`${co}&gia_tri_giam_toan_tu=eq&gia_tri_giam=20000`), 'B');
  assert.equal(await tim(`${co}&loai_giam=phan_tram&gia_tri_giam_toan_tu=lt&gia_tri_giam=30`), 'A');
  assert.equal(await tim(`${co}&don_toi_thieu_toan_tu=gte&don_toi_thieu=50000`), 'A,B');
  assert.equal(await tim(`${co}&don_toi_thieu_toan_tu=lte&don_toi_thieu=50000`), 'A,C');
  assert.equal(await tim(`${co}&so_luot_dung_toan_tu=eq&so_luot_dung=1`), 'A');
  assert.equal(await tim(`${co}&so_luot_dung_toan_tu=lt&so_luot_dung=1`), 'B,C');
  assert.equal(await tim(`${co}&hieu_luc_tu=${ngay(-5)}&hieu_luc_den=${ngay(1)}`), 'A');
  assert.equal(await tim(`${co}&hieu_luc_tu=${ngay(30)}&hieu_luc_den=${ngay(50)}`), 'B');
  assert.equal(await tim(`${co}&hieu_luc_tu=${ngay(-50)}&hieu_luc_den=${ngay(-35)}`), 'C');
  assert.equal(await tim(`${co}&hieu_luc_den=${ngay(-20)}`), 'C', 'chỉ có "đến": voucher bắt đầu trước mốc đó');
  assert.equal(await tim(`${co}&hieu_luc_tu=${ngay(15)}`), 'B', 'chỉ có "từ": voucher còn hiệu lực từ mốc đó trở đi');
  assert.equal(await tim(`${co}&gioi_han=khach`), 'A');
  assert.equal(await tim(`${co}&gioi_han=tong`), 'A,C');
  assert.equal(await tim(`${co}&gioi_han=khong`), 'B');
  assert.equal(await tim(`${co}&loai_giam=phan_tram&don_toi_thieu_toan_tu=gte&don_toi_thieu=1&gia_tri_giam_toan_tu=lte&gia_tri_giam=10`), 'A', 'kết hợp nhiều điều kiện bằng VÀ');
  assert.equal((await goi('get', `/api/voucher?${co}&moi_trang=1&trang=2`, 'quanly')).body.tong_so_ban_ghi, 3, 'tổng bản ghi theo bộ lọc, không theo trang');
  void a;
  // đầu vào sai
  for (const qs of ['gia_tri_giam=5', 'gia_tri_giam_toan_tu=gt', 'gia_tri_giam_toan_tu=lol&gia_tri_giam=1', 'so_luot_dung_toan_tu=gt&so_luot_dung=-1', 'hieu_luc_tu=2026-13-45', `hieu_luc_tu=${ngay(5)}&hieu_luc_den=${ngay(1)}`, 'gioi_han=la', 'loai_giam=x']) {
    assert.equal((await goi('get', `/api/voucher?${qs}`, 'quanly')).status, 400, qs);
  }
  assert.equal((await goi('get', '/api/voucher?q=x', 'nhanvien')).status, 403);
});

test('tìm nâng cao khuyến mãi hóa đơn: từ khóa, toán tử, thời gian áp dụng', async () => {
  const ngay = n => new Date(Date.now() + n * MOT_NGAY).toISOString().slice(0, 10);
  const tao = async (ten, them) => { const r = await goi('post', '/api/khuyen-mai-hoa-don', 'quanly').send({ ten_khuyen_mai: ten, ...them }); assert.equal(r.status, 201, JSON.stringify(r.body)); };
  await tao('TEST_UD_TKM Cuối tuần', { loai_giam: 'phan_tram', gia_tri_giam: 5, don_toi_thieu: 300000, ...khoang(-1, 5) });
  await tao('TEST_UD_TKM Đại lễ', { loai_giam: 'so_tien', gia_tri_giam: 40000, don_toi_thieu: 900000, ...khoang(100, 110) });
  const tim = async qs => (await goi('get', `/api/khuyen-mai-hoa-don?moi_trang=100&${qs.includes('q=') ? '' : 'q=TEST_UD_TKM&'}${qs}`, 'quanly')).body.data.map(x => x.ten_khuyen_mai.replace('TEST_UD_TKM ', '')).sort().join(',');
  assert.equal(await tim(''), 'Cuối tuần,Đại lễ');
  assert.equal(await tim('q=TEST_UD_TKM dai le'), 'Đại lễ', 'không phân biệt dấu và đ/d');
  assert.equal(await tim('loai_giam=so_tien'), 'Đại lễ');
  assert.equal(await tim('don_toi_thieu_toan_tu=gte&don_toi_thieu=500000'), 'Đại lễ');
  assert.equal(await tim(`hieu_luc_tu=${ngay(0)}&hieu_luc_den=${ngay(3)}`), 'Cuối tuần');
  assert.equal(await tim('gia_tri_giam_toan_tu=lte&gia_tri_giam=5'), 'Cuối tuần');
});

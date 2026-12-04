// Test cong-khai: web khách hàng. Xem menu công khai; đăng ký/đăng nhập khách; thêm giỏ + đặt hàng BẮT BUỘC đăng nhập.
// Cần MySQL + dữ liệu mẫu (npm run db:test). Dữ liệu riêng của file này: khách TEST_CK_*, sản phẩm TEST_CK_SP (không công thức nên không trừ kho),
// SĐT 0999000xxx; tự dọn trong after(). Mỗi file test chỉ khẳng định trên dữ liệu của chính mình.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
process.env.CONG_KHAI_TOI_DA_DAT_HANG = '1000';
process.env.CONG_KHAI_TOI_DA_DANG_NHAP = '1000'; // file này gọi đăng nhập/đăng ký nhiều lần từ cùng một IP: không tự bị chặn (việc chặn được test riêng ở gioi-han.test.js)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const pool = require('../src/config/db');
const { taoApp } = require('../src/app');

const app = taoApp();
const SDT_MOI = '0999000111';
const SDT_CU = '0999000222'; // khách do nhân viên tạo tại quầy (chưa có mật khẩu)
const SDT_VC = '0999000444'; // khách dùng cho test voucher
const SDT_DOI = '0999000333'; // tài khoản riêng cho test đổi mật khẩu (không làm mất hiệu lực token dùng ở test khác)
const MK = 'Matkhau123';
let sp; let nl; let tokenNv; let tokenKhach; let maKhachMoi;

const post = (duong, body, token) => { const r = request(app).post(duong); return (token ? r.set('Authorization', `Bearer ${token}`) : r).send(body); };

async function donDep() {
  await pool.query("DELETE c FROM ChiTietHoaDon c JOIN HoaDon h ON h.ma_hoa_don = c.ma_hoa_don JOIN KhachHang k ON k.ma_khach_hang = h.ma_khach_hang WHERE k.ten_khach_hang LIKE 'TEST\\_CK\\_%'");
  await pool.query("DELETE h FROM HoaDon h JOIN KhachHang k ON k.ma_khach_hang = h.ma_khach_hang WHERE k.ten_khach_hang LIKE 'TEST\\_CK\\_%'");
  await pool.query("DELETE FROM KhachHang WHERE ten_khach_hang LIKE 'TEST\\_CK\\_%' OR so_dien_thoai IN (?, ?, ?, ?)", [SDT_MOI, SDT_CU, SDT_DOI, SDT_VC]);
  await pool.query("DELETE FROM Voucher WHERE ma_code LIKE 'TEST\\_CK\\_%'");
  await pool.query("DELETE ct FROM CongThuc ct JOIN SanPham s ON s.ma_san_pham = ct.ma_san_pham WHERE s.ten_san_pham = 'TEST_CK_SP'");
  await pool.query("DELETE FROM SanPham WHERE ten_san_pham = 'TEST_CK_SP'");
  await pool.query("DELETE FROM NguyenLieu WHERE ten_nguyen_lieu = 'TEST_CK_NL'");
}

before(async () => {
  await donDep();
  const [[{ ma_danh_muc: dm }]] = await pool.query('SELECT ma_danh_muc FROM DanhMuc ORDER BY ma_danh_muc LIMIT 1');
  sp = (await pool.query("INSERT INTO SanPham (ma_danh_muc, ten_san_pham, gia_ban) VALUES (?, 'TEST_CK_SP', 20000)", [dm]))[0].insertId;
  nl = (await pool.query("INSERT INTO NguyenLieu (ten_nguyen_lieu, don_vi_tinh, so_luong_ton) VALUES ('TEST_CK_NL', 'g', 1000)"))[0].insertId;
  await pool.query('INSERT INTO CongThuc (ma_san_pham, ma_nguyen_lieu, dinh_luong) VALUES (?, ?, 20)', [sp, nl]); // 20g/ly: kiểm tra đặt thất bại KHÔNG trừ kho
  const hieuLuc = "NOW() - INTERVAL 1 DAY, NOW() + INTERVAL 30 DAY";
  await pool.query(`INSERT INTO Voucher (ma_code, ten_voucher, loai_giam, gia_tri_giam, don_toi_thieu, giam_toi_da, ngay_bat_dau, ngay_ket_thuc, moi_khach_toi_da) VALUES
    ('TEST_CK_V10', 'Test 10% (tối đa 5.000đ, đơn từ 30.000đ)', 'phan_tram', 10, 30000, 5000, ${hieuLuc}, NULL),
    ('TEST_CK_1LAN', 'Test 3.000đ mỗi khách 1 lần', 'so_tien', 3000, 0, NULL, ${hieuLuc}, 1),
    ('TEST_CK_HETHAN', 'Test hết hạn', 'so_tien', 1000, 0, NULL, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 1 DAY, NULL)`);
  tokenNv = (await post('/api/auth/dang-nhap', { ten_dang_nhap: 'nhanvien', mat_khau: 'Nhanvien@123' })).body.data.token;
});
after(async () => { await donDep(); await pool.end(); });

test('GET /api/cong-khai/menu: không cần đăng nhập, chỉ trả trường công khai', async () => {
  const res = await request(app).get('/api/cong-khai/menu');
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.ok(Array.isArray(res.body.data));
  for (const s of res.body.data) {
    assert.ok('ma_san_pham' in s && 'ten_san_pham' in s && 'gia_sau_giam' in s && 'con_hang' in s);
    assert.ok(!('so_ly_toi_da' in s), 'không lộ tồn kho');
  }
});

test('đặt hàng khi CHƯA đăng nhập hoặc dùng token nhân viên -> 401, không tạo hóa đơn', async () => {
  const truoc = (await pool.query('SELECT COUNT(*) AS n FROM HoaDon WHERE ma_khach_hang IS NOT NULL AND nguon = ?', ['online']))[0][0].n;
  const a = await post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: sp, so_luong: 1 }] });
  assert.equal(a.status, 401);
  const b = await post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: sp, so_luong: 1 }] }, tokenNv);
  assert.equal(b.status, 401);
  assert.equal(b.body.loi, 'TOKEN_KHONG_HOP_LE');
  const sau = (await pool.query('SELECT COUNT(*) AS n FROM HoaDon WHERE ma_khach_hang IS NOT NULL AND nguon = ?', ['online']))[0][0].n;
  assert.equal(sau, truoc);
});

test('đăng ký: dữ liệu sai bị từ chối (400)', async () => {
  const ok = { ten_khach_hang: 'TEST_CK_A', so_dien_thoai: SDT_MOI, mat_khau: MK };
  for (const sai of [{ so_dien_thoai: '123' }, { mat_khau: 'ngan1' }, { mat_khau: 'chitoanchu' }, { ten_khach_hang: '' }]) {
    const res = await post('/api/cong-khai/dang-ky', { ...ok, ...sai });
    assert.equal(res.status, 400, JSON.stringify(sai));
  }
  assert.equal((await pool.query('SELECT COUNT(*) AS n FROM KhachHang WHERE so_dien_thoai = ?', [SDT_MOI]))[0][0].n, 0);
});

test('đăng ký khách mới: 201, có token, mật khẩu được băm, đăng ký lại cùng SĐT -> 409', async () => {
  const res = await post('/api/cong-khai/dang-ky', { ten_khach_hang: 'TEST_CK_A', so_dien_thoai: SDT_MOI, mat_khau: MK });
  assert.equal(res.status, 201);
  assert.equal(typeof res.body.data.token, 'string');
  assert.equal(res.body.data.da_co_the_thanh_vien, false);
  assert.ok(!JSON.stringify(res.body).includes('mat_khau'), 'không trả mật khẩu/băm');
  tokenKhach = res.body.data.token; maKhachMoi = res.body.data.khach_hang.ma_khach_hang;
  const [[r]] = await pool.query('SELECT mat_khau_hash FROM KhachHang WHERE ma_khach_hang = ?', [maKhachMoi]);
  assert.ok(r.mat_khau_hash.startsWith('$2') && r.mat_khau_hash !== MK);
  const lai = await post('/api/cong-khai/dang-ky', { ten_khach_hang: 'TEST_CK_B', so_dien_thoai: SDT_MOI, mat_khau: 'Khac12345' });
  assert.equal(lai.status, 409);
  assert.equal(lai.body.loi, 'SDT_DA_DANG_KY');
});

test('đăng nhập: đúng -> token; sai mật khẩu và SĐT chưa đăng ký cùng một lỗi 401', async () => {
  const dung = await post('/api/cong-khai/dang-nhap', { so_dien_thoai: SDT_MOI, mat_khau: MK });
  assert.equal(dung.status, 200);
  assert.equal(dung.body.data.khach_hang.so_dien_thoai, SDT_MOI);
  const sai = await post('/api/cong-khai/dang-nhap', { so_dien_thoai: SDT_MOI, mat_khau: 'Sai123456' });
  const khong = await post('/api/cong-khai/dang-nhap', { so_dien_thoai: '0999000999', mat_khau: MK });
  assert.equal(sai.status, 401); assert.equal(khong.status, 401);
  assert.equal(sai.body.loi, 'SAI_THONG_TIN'); assert.equal(khong.body.loi, 'SAI_THONG_TIN');
  assert.equal(sai.body.thong_bao, khong.body.thong_bao);
});

test('khách do quầy tạo (chưa có mật khẩu): chưa đăng nhập được; đăng ký = nhận lại thẻ + giữ điểm/tên cũ; lần 2 -> 409', async () => {
  await pool.query("INSERT INTO KhachHang (ten_khach_hang, so_dien_thoai, diem_tich_luy) VALUES ('TEST_CK_QUAY', ?, 7)", [SDT_CU]);
  const truoc = await post('/api/cong-khai/dang-nhap', { so_dien_thoai: SDT_CU, mat_khau: MK });
  assert.equal(truoc.status, 401);
  const res = await post('/api/cong-khai/dang-ky', { ten_khach_hang: 'Tên khác', so_dien_thoai: SDT_CU, mat_khau: MK });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.da_co_the_thanh_vien, true);
  assert.equal(res.body.data.khach_hang.diem_tich_luy, 7);
  assert.equal(res.body.data.khach_hang.ten_khach_hang, 'TEST_CK_QUAY');
  assert.equal((await post('/api/cong-khai/dang-ky', { ten_khach_hang: 'X', so_dien_thoai: SDT_CU, mat_khau: 'Khac12345' })).status, 409);
  assert.equal((await post('/api/cong-khai/dang-nhap', { so_dien_thoai: SDT_CU, mat_khau: MK })).status, 200);
});

test('token khách và token nhân viên KHÔNG dùng lẫn cho nhau', async () => {
  const toi = await request(app).get('/api/cong-khai/toi').set('Authorization', `Bearer ${tokenKhach}`);
  assert.equal(toi.status, 200);
  assert.equal(toi.body.data.ma_khach_hang, maKhachMoi);
  assert.equal((await request(app).get('/api/cong-khai/toi').set('Authorization', `Bearer ${tokenNv}`)).status, 401);
  assert.equal((await request(app).get('/api/cong-khai/toi')).status, 401);
  // token khách có sub = mã khách (có thể trùng mã tài khoản nhân viên) nhưng phải bị từ chối ở API nhân viên
  const hd = await request(app).get('/api/hoa-don').set('Authorization', `Bearer ${tokenKhach}`);
  assert.equal(hd.status, 401);
  // Ép TRÙNG số: token khách (loai = 'khach') có sub đúng bằng mã tài khoản admin. Nếu auth.service không chặn, kẻ đăng ký tài khoản khách
  // có mã trùng sẽ thành admin. Phải bị từ chối.
  const [[{ ma_tai_khoan: maAdmin }]] = await pool.query("SELECT ma_tai_khoan FROM TaiKhoan WHERE ten_dang_nhap = 'admin'");
  const gia = jwt.sign({ sub: String(maAdmin), loai: 'khach' }, process.env.JWT_SECRET, { expiresIn: '5m' });
  const giaMao = await request(app).get('/api/hoa-don').set('Authorization', `Bearer ${gia}`);
  assert.equal(giaMao.status, 401);
  assert.equal(giaMao.body.loi, 'TOKEN_KHONG_HOP_LE');
});

test('đặt hàng: giỏ trống -> 400; sản phẩm không tồn tại -> 404 và không tạo hóa đơn', async () => {
  const a = await post('/api/cong-khai/dat-hang', { items: [] }, tokenKhach);
  assert.equal(a.status, 400);
  const dem = async () => (await pool.query('SELECT COUNT(*) AS n FROM HoaDon WHERE ma_khach_hang = ?', [maKhachMoi]))[0][0].n;
  const truoc = await dem();
  const b = await post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: 99999999, so_luong: 1 }] }, tokenKhach);
  assert.equal(b.status, 404);
  assert.equal(await dem(), truoc);
});

test('đặt hàng khi đã đăng nhập: order online gắn đúng khách trong token (không giả mạo được), đang pha chế', async () => {
  const res = await post('/api/cong-khai/dat-hang', { ma_khach_hang: 1, ten_khach: 'Giả mạo', items: [{ ma_san_pham: sp, so_luong: 2, ghi_chu: 'ít đá' }] }, tokenKhach);
  assert.equal(res.status, 201);
  assert.equal(res.body.data.tong_tien_hang, 40000);
  const [[h]] = await pool.query(
    `SELECT h.ma_khach_hang, h.nguon, h.trang_thai, n.ho_ten AS nv, c.ghi_chu
       FROM HoaDon h JOIN NhanVien n ON n.ma_nhan_vien = h.ma_nhan_vien JOIN ChiTietHoaDon c ON c.ma_hoa_don = h.ma_hoa_don
      WHERE h.ma_hoa_don = ?`, [res.body.data.ma_hoa_don]);
  assert.equal(h.ma_khach_hang, maKhachMoi);
  assert.equal(h.nguon, 'online');
  assert.equal(h.trang_thai, 'dang_pha_che');
  assert.equal(h.nv, 'Khách tự đặt (online)');
  assert.ok(h.ghi_chu.includes('TEST_CK_A') && h.ghi_chu.includes('ít đá'));
});

test('đổi mật khẩu: sai mật khẩu cũ 401, mới trùng cũ / quá yếu / thiếu token bị chặn; đúng thì token CŨ hết hiệu lực, token MỚI dùng được', async () => {
  const MK_MOI = 'MatkhauMoi456';
  const dk = await post('/api/cong-khai/dang-ky', { ten_khach_hang: 'TEST_CK_C', so_dien_thoai: SDT_DOI, mat_khau: MK });
  assert.equal(dk.status, 201);
  const tokenCu = dk.body.data.token;
  const doi = (body, token = tokenCu) => post('/api/cong-khai/doi-mat-khau', body, token);

  assert.equal((await post('/api/cong-khai/doi-mat-khau', { mat_khau_cu: MK, mat_khau_moi: MK_MOI })).status, 401, 'không token');
  assert.equal((await doi({ mat_khau_cu: MK, mat_khau_moi: MK_MOI }, tokenNv)).status, 401, 'token nhân viên');
  const sai = await doi({ mat_khau_cu: 'Sai123456', mat_khau_moi: MK_MOI });
  assert.equal(sai.status, 401); assert.equal(sai.body.loi, 'SAI_MAT_KHAU_CU');
  const trung = await doi({ mat_khau_cu: MK, mat_khau_moi: MK });
  assert.equal(trung.status, 400); assert.equal(trung.body.loi, 'MAT_KHAU_MOI_TRUNG_CU');
  assert.equal((await doi({ mat_khau_cu: MK, mat_khau_moi: 'yeu' })).status, 400);
  assert.equal((await doi({ mat_khau_cu: MK, mat_khau_moi: MK_MOI, ma_khach_hang: 1 })).status, 400, 'trường lạ bị từ chối');
  // các lần thất bại ở trên không đổi gì: mật khẩu cũ vẫn đăng nhập được, token cũ vẫn dùng được
  assert.equal((await post('/api/cong-khai/dang-nhap', { so_dien_thoai: SDT_DOI, mat_khau: MK })).status, 200);
  assert.equal((await request(app).get('/api/cong-khai/toi').set('Authorization', `Bearer ${tokenCu}`)).status, 200);

  const ok = await doi({ mat_khau_cu: MK, mat_khau_moi: MK_MOI });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.da_doi, true);
  const tokenMoi = ok.body.data.token;
  // token cũ hết hiệu lực ngay (kể cả để đặt hàng); token mới dùng được
  const cu = await request(app).get('/api/cong-khai/toi').set('Authorization', `Bearer ${tokenCu}`);
  assert.equal(cu.status, 401); assert.equal(cu.body.loi, 'PHIEN_HET_HIEU_LUC');
  assert.equal((await post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: sp, so_luong: 1 }] }, tokenCu)).status, 401);
  assert.equal((await request(app).get('/api/cong-khai/toi').set('Authorization', `Bearer ${tokenMoi}`)).status, 200);
  // đăng nhập: mật khẩu cũ không còn, mật khẩu mới được
  assert.equal((await post('/api/cong-khai/dang-nhap', { so_dien_thoai: SDT_DOI, mat_khau: MK })).status, 401);
  assert.equal((await post('/api/cong-khai/dang-nhap', { so_dien_thoai: SDT_DOI, mat_khau: MK_MOI })).status, 200);
  const [[r]] = await pool.query('SELECT mat_khau_hash FROM KhachHang WHERE so_dien_thoai = ?', [SDT_DOI]);
  assert.ok(r.mat_khau_hash.startsWith('$2') && r.mat_khau_hash !== MK_MOI);
});

// ---------- Voucher khi khách đặt hàng (5c) ----------
const tonNl = async () => Number((await pool.query('SELECT so_luong_ton FROM NguyenLieu WHERE ma_nguyen_lieu = ?', [nl]))[0][0].so_luong_ton);
const demDon = async ma => (await pool.query('SELECT COUNT(*) AS n FROM HoaDon WHERE ma_khach_hang = ?', [ma]))[0][0].n;
const xemTruoc = (body, token) => post('/api/cong-khai/dat-hang/xem-truoc', body, token);
let tokenVc; let maKhachVc;

test('xem trước: cần đăng nhập, giỏ trống/mã sai định dạng bị chặn, không voucher thì không giảm, KHÔNG tạo đơn', async () => {
  const dk = await post('/api/cong-khai/dang-ky', { ten_khach_hang: 'TEST_CK_D', so_dien_thoai: SDT_VC, mat_khau: MK });
  tokenVc = dk.body.data.token; maKhachVc = dk.body.data.khach_hang.ma_khach_hang;
  const items = [{ ma_san_pham: sp, so_luong: 2 }];
  assert.equal((await xemTruoc({ items })).status, 401);
  assert.equal((await xemTruoc({ items }, tokenNv)).status, 401);
  assert.equal((await xemTruoc({ items: [] }, tokenVc)).status, 400);
  assert.equal((await xemTruoc({ items, ma_code: 'a' }, tokenVc)).status, 400, 'mã quá ngắn');
  const truoc = await demDon(maKhachVc); const ton0 = await tonNl();
  const khong = await xemTruoc({ items }, tokenVc);
  assert.equal(khong.status, 200);
  assert.equal(khong.body.data.tong_tien_hang, 40000);
  assert.equal(khong.body.data.uu_dai.voucher, null);
  assert.equal(khong.body.data.uu_dai.tong_phai_tra, 40000);
  const trong = await xemTruoc({ items, ma_code: '   ' }, tokenVc); // ô voucher để trống = không dùng
  assert.equal(trong.status, 200); assert.equal(trong.body.data.uu_dai.voucher, null);
  assert.equal(await demDon(maKhachVc), truoc, 'xem trước không tạo đơn');
  assert.equal(await tonNl(), ton0, 'xem trước không trừ kho');
});

test('xem trước với voucher: nhập thường/hoa đều được, đúng tiền giảm; lỗi voucher có mã rõ ràng', async () => {
  const items = [{ ma_san_pham: sp, so_luong: 2 }];
  const ok = await xemTruoc({ items, ma_code: 'test_ck_v10' }, tokenVc); // gõ chữ thường vẫn nhận
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.uu_dai.voucher.ma_code, 'TEST_CK_V10');
  assert.equal(ok.body.data.uu_dai.voucher.so_tien, 4000); // 10% của 40.000đ, dưới trần 5.000đ
  assert.equal(ok.body.data.uu_dai.tong_phai_tra, 36000);
  const loiKhong = await xemTruoc({ items, ma_code: 'TEST_CK_KHONGCO' }, tokenVc);
  assert.equal(loiKhong.status, 404);
  const het = await xemTruoc({ items, ma_code: 'TEST_CK_HETHAN' }, tokenVc);
  assert.equal(het.status, 409); assert.equal(het.body.loi, 'VOUCHER_HET_HAN');
  const it = await xemTruoc({ items: [{ ma_san_pham: sp, so_luong: 1 }], ma_code: 'TEST_CK_V10' }, tokenVc); // 20.000đ < đơn tối thiểu 30.000đ
  assert.equal(it.status, 409); assert.equal(it.body.loi, 'VOUCHER_CHUA_DU_DIEU_KIEN');
});

test('xem trước: voucher cộng dồn với khuyến mãi hóa đơn của dữ liệu mẫu (hóa đơn từ 500.000đ giảm 5%, tối đa 50.000đ)', async () => {
  const res = await xemTruoc({ items: [{ ma_san_pham: sp, so_luong: 25 }], ma_code: 'TEST_CK_V10' }, tokenVc); // 25 ly x 20.000đ = 500.000đ
  assert.equal(res.status, 200);
  assert.equal(res.body.data.uu_dai.khuyen_mai_hoa_don.so_tien, 25000);
  assert.equal(res.body.data.uu_dai.voucher.so_tien, 5000); // 10% của 475.000đ = 47.500đ -> chặn ở trần 5.000đ
  assert.equal(res.body.data.uu_dai.tong_phai_tra, 470000);
});

test('đặt hàng với voucher sai: lỗi, KHÔNG tạo đơn và KHÔNG trừ kho (cùng một transaction)', async () => {
  const truoc = await demDon(maKhachVc); const ton0 = await tonNl();
  for (const ma_code of ['TEST_CK_HETHAN', 'TEST_CK_KHONGCO']) {
    const res = await post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: sp, so_luong: 2 }], ma_code }, tokenVc);
    assert.ok([404, 409].includes(res.status), `${ma_code}: ${res.status}`);
  }
  assert.equal(await demDon(maKhachVc), truoc);
  assert.equal(await tonNl(), ton0);
});

test('đặt hàng với voucher: voucher được gắn vào đơn online, tiền giảm đúng, nhân viên thấy voucher trên đơn', async () => {
  const ton0 = await tonNl();
  const res = await post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: sp, so_luong: 2 }], ma_code: 'TEST_CK_V10' }, tokenVc);
  assert.equal(res.status, 201);
  assert.equal(res.body.data.tong_tien_hang, 40000);
  assert.equal(res.body.data.uu_dai.voucher.so_tien, 4000);
  assert.equal(res.body.data.uu_dai.tong_phai_tra, 36000);
  assert.equal(await tonNl(), ton0 - 40, 'đặt thành công thì trừ kho (2 ly x 20g)');
  const [[h]] = await pool.query('SELECT h.nguon, h.trang_thai, v.ma_code FROM HoaDon h JOIN Voucher v ON v.ma_voucher = h.ma_voucher WHERE h.ma_hoa_don = ?', [res.body.data.ma_hoa_don]);
  assert.deepEqual({ ...h }, { nguon: 'online', trang_thai: 'dang_pha_che', ma_code: 'TEST_CK_V10' });
  const nv = await request(app).get(`/api/hoa-don/${res.body.data.ma_hoa_don}`).set('Authorization', `Bearer ${tokenNv}`);
  assert.equal(nv.status, 200);
  assert.equal(nv.body.data.uu_dai.voucher.ma_code, 'TEST_CK_V10');
  assert.equal(nv.body.data.uu_dai.tong_phai_tra, 36000);
});

test('đặt hàng không có voucher: phản hồi như trước (không có uu_dai), đơn không gắn voucher', async () => {
  const res = await post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: sp, so_luong: 1 }], ma_code: '' }, tokenVc);
  assert.equal(res.status, 201);
  assert.ok(!('uu_dai' in res.body.data));
  const [[h]] = await pool.query('SELECT ma_voucher FROM HoaDon WHERE ma_hoa_don = ?', [res.body.data.ma_hoa_don]);
  assert.equal(h.ma_voucher, null);
});

test('voucher "mỗi khách 1 lần": chỉ giữ được trên 1 đơn chưa thanh toán; hủy đơn đó thì dùng lại được; khách khác không bị ảnh hưởng', async () => {
  const dat = (token, ma_code = 'TEST_CK_1LAN') => post('/api/cong-khai/dat-hang', { items: [{ ma_san_pham: sp, so_luong: 1 }], ma_code }, token);
  const don1 = await dat(tokenVc);
  assert.equal(don1.status, 201);
  const truoc = await demDon(maKhachVc); const ton0 = await tonNl();
  const don2 = await dat(tokenVc);
  assert.equal(don2.status, 409); assert.equal(don2.body.loi, 'VOUCHER_DANG_GIU_O_DON_KHAC');
  const xt = await xemTruoc({ items: [{ ma_san_pham: sp, so_luong: 1 }], ma_code: 'TEST_CK_1LAN' }, tokenVc);
  assert.equal(xt.status, 409); assert.equal(xt.body.loi, 'VOUCHER_DANG_GIU_O_DON_KHAC');
  assert.equal(await demDon(maKhachVc), truoc, 'đơn bị từ chối không được tạo');
  assert.equal(await tonNl(), ton0, 'đơn bị từ chối không trừ kho');
  assert.equal((await dat(tokenKhach)).status, 201, 'khách khác vẫn dùng được');
  await pool.query("UPDATE HoaDon SET trang_thai = 'huy' WHERE ma_hoa_don = ?", [don1.body.data.ma_hoa_don]);
  assert.equal((await dat(tokenVc)).status, 201, 'đơn giữ voucher đã hủy thì khách dùng lại được');
});

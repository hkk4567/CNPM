// cong-khai – nghiệp vụ cho web khách hàng. Xem menu: công khai. Thêm giỏ + đặt hàng: BẮT BUỘC đăng nhập (token khách).
// KHÔNG viết lại nghiệp vụ order: gọi hoa-don.service.taoOrder (vẫn trừ kho, tự áp khuyến mãi, cấp số thứ tự như order tại quầy).
// Order online có nguon = 'online', ở trạng thái "đang pha chế", do nhân viên đại diện "Khách tự đặt (online)" tạo;
// nhân viên thật nhận đơn bằng nút "Phục vụ" trên app mobile.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { jwt: cauHinhJwt } = require('../../config/env');
const pool = require('../../config/db');
const sanPhamService = require('../san-pham/san-pham.service');
const hoaDonService = require('../hoa-don/hoa-don.service');
const khachHangService = require('../khach-hang/khach-hang.service');
const { VONG_BAM } = require('../auth/auth.service');
const { loi } = require('../../utils/loi-nghiep-vu');
const { withTransaction } = require('../../utils/transaction');

const SDT_KENH_ONLINE = '0900000000'; // "nhân viên" đại diện cho kênh khách tự đặt (HoaDon.ma_nhan_vien bắt buộc có)
const ERR_TRUNG = 1062;
// So sánh giả khi không có tài khoản/chưa có mật khẩu: thời gian phản hồi không lộ SĐT nào đã đăng ký
const HASH_GIA = bcrypt.hashSync('khong-ton-tai', VONG_BAM);

// Chỉ trả phần cần cho khách xem: không lộ tồn kho, trạng thái nội bộ.
async function layMenu() {
  const ds = await sanPhamService.layMenu({});
  return ds.map(s => ({
    ma_san_pham: s.ma_san_pham,
    ma_danh_muc: s.ma_danh_muc,
    ten_san_pham: s.ten_san_pham,
    ten_danh_muc: s.ten_danh_muc,
    hinh_anh: s.hinh_anh || null,
    mo_ta: s.mo_ta || null,
    gia_ban: Number(s.gia_ban),
    gia_sau_giam: Number(s.gia_sau_giam),
    co_giam_gia: Number(s.gia_sau_giam) < Number(s.gia_ban),
    con_hang: s.du_nguyen_lieu,
  }));
}

// ---------- trang Sản phẩm: tìm nâng cao + lọc + sắp xếp + phân trang ----------
// Menu cửa hàng nhỏ (vài chục món) và giá sau khuyến mãi phải tính theo giờ hiện tại, nên lọc/sắp xếp trong bộ nhớ trên kết quả layMenu.
// Chuẩn hóa tìm kiếm giống backend/utils/tim-kiem: không phân biệt hoa/thường, dấu và đ/d.
const chuanHoa = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
const SO_SANH = {
  mac_dinh: null,
  ten_az: (a, b) => a.ten_san_pham.localeCompare(b.ten_san_pham, 'vi'),
  ten_za: (a, b) => b.ten_san_pham.localeCompare(a.ten_san_pham, 'vi'),
  gia_tang: (a, b) => a.gia_sau_giam - b.gia_sau_giam,
  gia_giam: (a, b) => b.gia_sau_giam - a.gia_sau_giam,
  giam_nhieu: (a, b) => (b.gia_ban - b.gia_sau_giam) - (a.gia_ban - a.gia_sau_giam),
};

// Từ khóa tách theo khoảng trắng: MỌI từ phải xuất hiện (ở tên, mô tả hoặc tên danh mục) -> "ca phe sua" khớp "Cà phê sữa".
function khopTuKhoa(sp, tuKhoa) {
  const tu = chuanHoa(tuKhoa).split(/\s+/).filter(Boolean);
  if (!tu.length) return true;
  const kho = chuanHoa(`${sp.ten_san_pham} ${sp.mo_ta || ''} ${sp.ten_danh_muc}`);
  return tu.every(t => kho.includes(t));
}

async function timSanPham(q) {
  const tatCa = await layMenu();
  const dem = new Map();
  for (const s of tatCa) dem.set(s.ma_danh_muc, { ma_danh_muc: s.ma_danh_muc, ten_danh_muc: s.ten_danh_muc, so_san_pham: (dem.get(s.ma_danh_muc)?.so_san_pham || 0) + 1 });
  const danhMuc = [...dem.values()].sort((a, b) => a.ten_danh_muc.localeCompare(b.ten_danh_muc, 'vi'));
  const gia = tatCa.map(s => s.gia_sau_giam);
  const khoangGia = { min: gia.length ? Math.min(...gia) : 0, max: gia.length ? Math.max(...gia) : 0 };

  const dmChon = q.ma_danh_muc?.length ? new Set(q.ma_danh_muc) : null;   // chọn nhiều loại: khớp BẤT KỲ loại nào đã chọn
  let ds = tatCa.filter(s => (!dmChon || dmChon.has(s.ma_danh_muc))
    && (q.gia_tu === undefined || s.gia_sau_giam >= q.gia_tu)
    && (q.gia_den === undefined || s.gia_sau_giam <= q.gia_den)
    && (!q.chi_con_hang || s.con_hang)
    && (!q.chi_giam_gia || s.co_giam_gia)
    && khopTuKhoa(s, q.tu_khoa));
  const sx = SO_SANH[q.sap_xep || 'mac_dinh'];
  if (sx) ds = [...ds].sort(sx);
  const moi = q.moi_trang || 12;
  const trang = q.trang || 1;
  return { rows: ds.slice((trang - 1) * moi, trang * moi), tong: ds.length, phan_trang: { trang, moi_trang: moi }, danh_muc: danhMuc, khoang_gia: khoangGia };
}

async function chiTietSanPham(ma) {
  const tatCa = await layMenu();
  const sp = tatCa.find(s => s.ma_san_pham === ma);
  if (!sp) throw loi.khongTimThay('Không tìm thấy sản phẩm hoặc sản phẩm đã ngừng bán');
  const lienQuan = tatCa.filter(s => s.ma_danh_muc === sp.ma_danh_muc && s.ma_san_pham !== ma)
    .sort((a, b) => Number(b.con_hang) - Number(a.con_hang)).slice(0, 4);
  return { ...sp, lien_quan: lienQuan };
}

// ---------- đơn hàng của khách ----------
// Chỉ trả phần khách cần xem (không lộ tên nhân viên, mã nội bộ). ghi_chu dòng đầu có nhãn "[Online] tên - SĐT | " do hệ thống thêm: bỏ nhãn, giữ ghi chú thật.
const boNhan = g => (g ? g.replace(/^\[Online\][^|]*(\|\s*)?/, '').trim() || null : null);
function trichDon(hd) {
  const u = hd.uu_dai;
  return {
    ma_hoa_don: hd.ma_hoa_don,
    so_thu_tu: hd.so_thu_tu,
    thoi_gian_tao: hd.thoi_gian_tao,
    trang_thai: hd.trang_thai,
    nguon: hd.nguon,
    phuong_thuc_thanh_toan: hd.phuong_thuc_thanh_toan,
    so_mon: hd.chi_tiet.reduce((t, c) => t + c.so_luong, 0),
    tong_tien_hang: Number(hd.tong_tien_hang),
    giam_san_pham: Number(hd.tong_giam_gia),
    giam_hoa_don: u ? Number(u.khuyen_mai_hoa_don?.so_tien || 0) : 0,
    giam_voucher: u ? Number(u.voucher?.so_tien || 0) : 0,
    voucher_ma: u?.voucher?.ma_code || null,
    khuyen_mai_hoa_don: u?.khuyen_mai_hoa_don?.ten || null,
    tong_phai_tra: u && u.tong_phai_tra != null ? Number(u.tong_phai_tra) : Number(hd.tong_tien_tam_tinh),
    chi_tiet: hd.chi_tiet.map(c => ({
      ma_san_pham: c.ma_san_pham, ten_san_pham: c.ten_san_pham, so_luong: c.so_luong,
      don_gia: Number(c.don_gia), giam_gia: Number(c.giam_gia), thanh_tien: Number(c.thanh_tien), ghi_chu: boNhan(c.ghi_chu),
    })),
  };
}
async function danhSachDon(khach, q, phanTrang) {
  const { rows, tong } = await hoaDonService.layDonCuaKhach(khach.ma_khach_hang, { trang_thai: q.trang_thai }, phanTrang);
  return { rows: rows.map(trichDon), tong };
}
async function chiTietDon(khach, ma) { return trichDon(await hoaDonService.layDonCuaKhachChiTiet(khach.ma_khach_hang, ma)); }

// ---------- tài khoản khách ----------
const trichKhach = k => ({ ma_khach_hang: k.ma_khach_hang, ten_khach_hang: k.ten_khach_hang, so_dien_thoai: k.so_dien_thoai, diem_tich_luy: k.diem_tich_luy });
// `loai: 'khach'` phân biệt với token nhân viên (cùng khóa ký); sub = mã KHÁCH.
// `pv` = dấu vân tay của băm mật khẩu hiện tại: đổi mật khẩu thì băm đổi, MỌI token cũ mất hiệu lực ngay (không đợi hết hạn).
const dauVan = hash => crypto.createHash('sha256').update(hash).digest('hex').slice(0, 16);
const kyToken = (ma, hash) => jwt.sign({ sub: String(ma), loai: 'khach', pv: dauVan(hash) }, cauHinhJwt.secret, { expiresIn: cauHinhJwt.expiresIn });
const loiDaDangKy = () => loi.xungDot('SDT_DA_DANG_KY', 'Số điện thoại này đã có tài khoản, vui lòng đăng nhập');

// Khách chưa có trong hệ thống: tạo mới. Khách đã được nhân viên tạo tại quầy (có SĐT, chưa có mật khẩu): đặt mật khẩu để dùng lại
// thẻ thành viên + điểm đã tích (da_co_the_thanh_vien = true). SĐT đã có mật khẩu: 409.
async function dangKy({ ten_khach_hang, so_dien_thoai, mat_khau }) {
  const hash = await bcrypt.hash(mat_khau, VONG_BAM); // băm trước, không giữ kết nối lâu
  const cu = await khachHangService.timKemMatKhau(so_dien_thoai);
  let ma; let daCoThe = false;
  if (!cu) {
    try { ma = await khachHangService.taoTaiKhoan({ ten_khach_hang, so_dien_thoai, mat_khau_hash: hash }); }
    catch (e) { throw e.errno === ERR_TRUNG ? loiDaDangKy() : e; }
  } else {
    if (cu.mat_khau_hash) throw loiDaDangKy();
    if ((await khachHangService.datMatKhauNeuChua(cu.ma_khach_hang, hash)) === 0) throw loiDaDangKy(); // có người vừa đăng ký trước
    ma = cu.ma_khach_hang; daCoThe = true;
  }
  const khach = await khachHangService.layKhachHang(ma);
  return { token: kyToken(ma, hash), khach_hang: trichKhach(khach), da_co_the_thanh_vien: daCoThe };
}

async function dangNhap({ so_dien_thoai, mat_khau }) {
  const k = await khachHangService.timKemMatKhau(so_dien_thoai);
  const dung = await bcrypt.compare(mat_khau, k?.mat_khau_hash ?? HASH_GIA);
  if (!k || !k.mat_khau_hash || !dung) throw loi.chuaDangNhap('SAI_THONG_TIN', 'Sai số điện thoại hoặc mật khẩu');
  return { token: kyToken(k.ma_khach_hang, k.mat_khau_hash), khach_hang: trichKhach(k) };
}

// Kiểm tra token khách VÀ tra lại CSDL (khách còn tồn tại)
async function xacThucKhach(token) {
  let payload;
  try {
    payload = jwt.verify(token, cauHinhJwt.secret, { algorithms: ['HS256'] });
  } catch (e) {
    throw e.name === 'TokenExpiredError'
      ? loi.chuaDangNhap('TOKEN_HET_HAN', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại')
      : loi.chuaDangNhap('TOKEN_KHONG_HOP_LE', 'Token không hợp lệ');
  }
  if (payload.loai !== 'khach') throw loi.chuaDangNhap('TOKEN_KHONG_HOP_LE', 'Token không hợp lệ');
  const k = await khachHangService.timTheoMaKemMatKhau(Number(payload.sub));
  if (!k || !k.mat_khau_hash) throw loi.chuaDangNhap('TOKEN_KHONG_HOP_LE', 'Tài khoản không còn hiệu lực');
  if (payload.pv !== dauVan(k.mat_khau_hash)) throw loi.chuaDangNhap('PHIEN_HET_HIEU_LUC', 'Mật khẩu đã được đổi, vui lòng đăng nhập lại');
  return trichKhach(k);
}

// Đổi mật khẩu của CHÍNH khách đang đăng nhập. Thứ tự: mật khẩu cũ đúng (401) -> mới khác cũ (400). Băm ngoài transaction (bcrypt chậm).
// Trả token MỚI (token cũ hết hiệu lực vì dấu vân tay đổi) để phiên hiện tại tiếp tục dùng được.
async function doiMatKhau(khach, { mat_khau_cu, mat_khau_moi }) {
  const hashMoi = await bcrypt.hash(mat_khau_moi, VONG_BAM);
  await withTransaction(async conn => {
    const k = await khachHangService.timTheoMaKemMatKhau(khach.ma_khach_hang, conn, true);
    if (!k || !k.mat_khau_hash) throw loi.chuaDangNhap('TOKEN_KHONG_HOP_LE', 'Tài khoản không còn hiệu lực');
    if (!(await bcrypt.compare(mat_khau_cu, k.mat_khau_hash))) throw loi.chuaDangNhap('SAI_MAT_KHAU_CU', 'Mật khẩu hiện tại không đúng');
    if (await bcrypt.compare(mat_khau_moi, k.mat_khau_hash)) throw loi.yeuCauSai('MAT_KHAU_MOI_TRUNG_CU', 'Mật khẩu mới phải khác mật khẩu hiện tại');
    await khachHangService.datMatKhau(k.ma_khach_hang, hashMoi, conn);
  });
  return { da_doi: true, token: kyToken(khach.ma_khach_hang, hashMoi) };
}

// ---------- đặt hàng ----------
async function maNhanVienKenhOnline() {
  const tim = async () => {
    const [r] = await pool.query("SELECT ma_nhan_vien FROM NhanVien WHERE so_dien_thoai = ? AND trang_thai = 'dang_lam' LIMIT 1", [SDT_KENH_ONLINE]);
    return r[0]?.ma_nhan_vien;
  };
  let ma = await tim();
  if (!ma) { // tạo ở lần đặt đầu tiên: CSDL cũ không cần nạp lại
    await pool.query(
      `INSERT INTO NhanVien (ho_ten, chuc_vu, so_dien_thoai, trang_thai)
       SELECT 'Khách tự đặt (online)', 'Kênh đặt hàng online', ?, 'dang_lam' FROM DUAL
       WHERE NOT EXISTS (SELECT 1 FROM NhanVien WHERE so_dien_thoai = ?)`, [SDT_KENH_ONLINE, SDT_KENH_ONLINE]);
    ma = await tim();
  }
  if (!ma) throw loi.xungDot('KENH_ONLINE_TAM_NGUNG', 'Hiện chưa nhận đặt hàng online, vui lòng đặt tại quầy.');
  return ma;
}

// Xem trước tiền (khuyến mãi + voucher) cho giỏ hàng; không tạo đơn, không trừ kho.
const xemTruoc = (khach, { items, ma_code }) => hoaDonService.xemTruocOrder({ ma_khach_hang: khach.ma_khach_hang, items, ma_code });

async function datHang(khach, { items, ma_code }) {
  const ma_nhan_vien = await maNhanVienKenhOnline();

  // Hóa đơn không có cột ghi chú: đưa "ai đặt" vào ghi chú của dòng đầu để nhân viên pha chế nhìn thấy.
  const nhan = `[Online] ${khach.ten_khach_hang} - ${khach.so_dien_thoai}`;
  const dsItems = items.map((i, idx) => idx === 0
    ? { ...i, ghi_chu: [nhan, i.ghi_chu].filter(Boolean).join(' | ').slice(0, 255) }
    : i);

  let hd;
  try {
    hd = await hoaDonService.taoOrder({ ma_nhan_vien }, { ma_khach_hang: khach.ma_khach_hang, items: dsItems, nguon: 'online', ma_code });
  } catch (e) {
    // Không để lộ số liệu kho cho khách
    if (e.ma === 'KHONG_DU_NGUYEN_LIEU') throw loi.xungDot('HET_HANG', 'Rất tiếc, có món vừa hết nguyên liệu. Bạn vui lòng bỏ bớt hoặc chọn món khác nhé.');
    throw e;
  }
  return {
    ma_hoa_don: hd.ma_hoa_don,
    so_thu_tu: hd.so_thu_tu,
    tong_tien_hang: hd.tong_tien_hang,
    tong_giam_gia: hd.tong_giam_gia,
    tong_tien_tam_tinh: hd.tong_tien_tam_tinh,
    // ưu đãi hóa đơn/voucher chỉ có khi khách nhập voucher; số cuối cùng chốt lúc nhân viên thanh toán
    ...(hd.uu_dai ? { uu_dai: hd.uu_dai } : {}),
  };
}

module.exports = { timSanPham, chiTietSanPham, danhSachDon, chiTietDon, layMenu, dangKy, dangNhap, xacThucKhach, doiMatKhau, xemTruoc, datHang };

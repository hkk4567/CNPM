// cong-khai – schema kiểm tra đầu vào (zod). Xem menu là công khai; đăng ký/đăng nhập để được thêm giỏ và đặt hàng.
const { z } = require('zod');
const { dong } = require('../hoa-don/hoa-don.schema');
const { matKhauMoi } = require('../auth/auth.schema');
const { maCode } = require('../uu-dai-hoa-don/uu-dai.schema');

const sdt = z.string({ error: 'Vui lòng nhập số điện thoại' }).trim()
  .regex(/^0\d{9}$/, 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0');

const dangKy = z.object({
  ten_khach_hang: z.string({ error: 'Vui lòng nhập tên của bạn' }).trim().min(1, 'Vui lòng nhập tên của bạn').max(60, 'Tên tối đa 60 ký tự'),
  so_dien_thoai: sdt,
  mat_khau: matKhauMoi('mat_khau'),
});

const dangNhap = z.object({
  so_dien_thoai: sdt,
  mat_khau: z.string({ error: 'Vui lòng nhập mật khẩu' }).min(1, 'Vui lòng nhập mật khẩu').max(72, 'Mật khẩu tối đa 72 ký tự'),
});

const doiMatKhau = z.object({
  mat_khau_cu: z.string({ error: 'Thiếu mat_khau_cu' }).min(1, 'Vui lòng nhập mật khẩu hiện tại').max(72, 'Mật khẩu tối đa 72 ký tự'),
  mat_khau_moi: matKhauMoi('mat_khau_moi'),
}).strict({ error: 'Chỉ nhận mat_khau_cu và mat_khau_moi' });

// Khách đã đăng nhập (token) nên KHÔNG gửi tên/SĐT nữa: lấy từ tài khoản.
const items = z.array(dong, { error: 'items phải là mảng các món' }).min(1, 'Giỏ hàng đang trống').max(20, 'Tối đa 20 món mỗi lần đặt');
// ma_code: voucher khách nhập (không bắt buộc). Ô nhập để trống (chuỗi rỗng) = không dùng voucher.
const maCodeTuyChon = z.preprocess(v => (typeof v === 'string' && v.trim() === '' ? undefined : v), maCode.optional());

const datHang = z.object({ items, ma_code: maCodeTuyChon });
const xemTruoc = z.object({ items, ma_code: maCodeTuyChon });

// ---------- trang Sản phẩm / Chi tiết / Đơn hàng ----------
const soDuong = (ten, toiDa) => z.coerce.number({ error: `${ten} phải là số` }).int(`${ten} phải là số nguyên`).min(0, `${ten} không được âm`).max(toiDa, `${ten} quá lớn`);
const co = z.enum(['1', '0', 'true', 'false'], { error: 'Giá trị phải là 1 hoặc 0' }).transform(v => v === '1' || v === 'true');
// Nhiều loại sản phẩm cùng lúc: ma_danh_muc=3 hoặc ma_danh_muc=1,3,4 (cũng nhận lặp tham số ?ma_danh_muc=1&ma_danh_muc=3). Kết quả là danh sách số nguyên dương không trùng.
const nhieuDanhMuc = z.preprocess(v => (Array.isArray(v) ? v.join(',') : v),
  z.string({ error: 'ma_danh_muc không hợp lệ' }).trim()
    .regex(/^\d+(\s*,\s*\d+)*$/, 'ma_danh_muc phải là số hoặc danh sách số cách nhau bằng dấu phẩy (vd 1,3,4)')
    .transform(t => [...new Set(t.split(',').map(x => Number(x.trim())))])
    .refine(a => a.every(n => n > 0), 'ma_danh_muc phải là số nguyên dương')
    .refine(a => a.length <= 30, 'Tối đa 30 danh mục mỗi lần lọc'));
const SAP_XEP = ['mac_dinh', 'ten_az', 'ten_za', 'gia_tang', 'gia_giam', 'giam_nhieu'];

const danhSachSanPham = z.object({
  tu_khoa: z.string().trim().max(100, 'tu_khoa tối đa 100 ký tự').optional(),
  ma_danh_muc: nhieuDanhMuc.optional(),
  gia_tu: soDuong('gia_tu', 100000000).optional(),
  gia_den: soDuong('gia_den', 100000000).optional(),
  chi_con_hang: co.optional(),
  chi_giam_gia: co.optional(),
  sap_xep: z.enum(SAP_XEP, { error: `sap_xep phải là một trong: ${SAP_XEP.join(', ')}` }).optional(),
  trang: z.coerce.number().int().min(1).optional(),
  moi_trang: z.coerce.number().int().min(1).max(48, 'moi_trang tối đa 48').optional(),
}).refine(o => o.gia_tu === undefined || o.gia_den === undefined || o.gia_tu <= o.gia_den, { error: 'gia_tu không được lớn hơn gia_den', path: ['gia_tu'] });

const maSanPham = z.object({ ma: z.coerce.number({ error: 'mã phải là số' }).int().positive() });
const danhSachDon = z.object({
  trang_thai: z.enum(['dang_pha_che', 'da_phuc_vu', 'da_thanh_toan', 'huy'], { error: 'trang_thai không hợp lệ' }).optional(),
  trang: z.coerce.number().int().min(1).optional(),
  moi_trang: z.coerce.number().int().min(1).max(30, 'moi_trang tối đa 30').optional(),
});

module.exports = { dangKy, dangNhap, doiMatKhau, datHang, xemTruoc, danhSachSanPham, maSanPham, danhSachDon };

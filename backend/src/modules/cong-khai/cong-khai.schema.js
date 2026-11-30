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

module.exports = { dangKy, dangNhap, doiMatKhau, datHang, xemTruoc };

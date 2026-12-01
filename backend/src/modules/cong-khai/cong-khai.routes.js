// cong-khai – routes (gắn dưới /api/cong-khai). Xem menu công khai; đăng ký/đăng nhập khách; đặt hàng yêu cầu đăng nhập khách.
const express = require('express');
const validate = require('../../middlewares/validate');
const xacThucKhach = require('../../middlewares/xac-thuc-khach');
const { taoGioiHan } = require('../../middlewares/gioi-han');
const controller = require('./cong-khai.controller');
const schema = require('./cong-khai.schema');

const router = express.Router();

// Giới hạn tần suất theo IP: chặn gửi đơn dồn dập và dò mật khẩu. Số lần đăng nhập/đăng ký/đổi mật khẩu chỉnh được bằng
// biến môi trường CONG_KHAI_TOI_DA_DANG_NHAP (mặc định 20 lần / 10 phút) và số đơn đặt bằng CONG_KHAI_TOI_DA_DAT_HANG (mặc định 8 / 10 phút);
// test đặt cao để không tự chặn mình.
const MUOI_PHUT = 10 * 60 * 1000;
const gioiHanDatHang = taoGioiHan(Number(process.env.CONG_KHAI_TOI_DA_DAT_HANG) || 8, MUOI_PHUT, 'Bạn đặt hơi nhiều lần liên tiếp, vui lòng thử lại sau ít phút.');
const gioiHanDangNhap = taoGioiHan(Number(process.env.CONG_KHAI_TOI_DA_DANG_NHAP) || 20, MUOI_PHUT, 'Bạn thử đăng nhập/đăng ký/đổi mật khẩu quá nhiều lần, vui lòng thử lại sau ít phút.');

router.get('/menu', controller.menu);                                                                           // công khai: ai cũng xem được
router.get('/san-pham', validate({ query: schema.danhSachSanPham }), controller.danhSachSanPham);              // công khai: tìm nâng cao + lọc danh mục + phân trang
router.get('/san-pham/:ma', validate({ params: schema.maSanPham }), controller.chiTietSanPham);                  // công khai: chi tiết + món cùng danh mục
router.get('/don-hang', xacThucKhach, validate({ query: schema.danhSachDon }), controller.danhSachDon);          // đơn của khách đang đăng nhập
router.get('/don-hang/:ma', xacThucKhach, validate({ params: schema.maSanPham }), controller.chiTietDon);        // một đơn của chính khách (đơn người khác = 404)
router.post('/dang-ky', gioiHanDangNhap, validate({ body: schema.dangKy }), controller.dangKy);
router.post('/dang-nhap', gioiHanDangNhap, validate({ body: schema.dangNhap }), controller.dangNhap);
router.get('/toi', xacThucKhach, controller.toi);
router.post('/doi-mat-khau', xacThucKhach, gioiHanDangNhap, validate({ body: schema.doiMatKhau }), controller.doiMatKhau);                                                              // thông tin khách đang đăng nhập
const gioiHanXemTruoc = taoGioiHan(60, MUOI_PHUT, 'Bạn thao tác hơi nhanh, vui lòng thử lại sau ít phút.');
router.post('/dat-hang/xem-truoc', xacThucKhach, gioiHanXemTruoc, validate({ body: schema.xemTruoc }), controller.xemTruoc); // tính tiền + kiểm tra voucher, KHÔNG tạo đơn
router.post('/dat-hang', xacThucKhach, gioiHanDatHang, validate({ body: schema.datHang }), controller.datHang); // phải đăng nhập

module.exports = router;

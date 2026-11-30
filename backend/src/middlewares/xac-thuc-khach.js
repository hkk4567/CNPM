// Kiểm tra Authorization: Bearer <token KHÁCH>; gắn req.khach_hang = { ma_khach_hang, ten_khach_hang, so_dien_thoai, diem_tich_luy }.
// Token nhân viên không dùng được ở đây (và ngược lại: auth.service.xacThucToken từ chối token khách).
const congKhaiService = require('../modules/cong-khai/cong-khai.service');
const { loi } = require('../utils/loi-nghiep-vu');

async function xacThucKhach(req, res, next) {
  const [kieu, token] = (req.headers.authorization || '').split(' ');
  if (kieu !== 'Bearer' || !token) throw loi.chuaDangNhap('CHUA_DANG_NHAP', 'Bạn cần đăng nhập để thực hiện thao tác này');
  req.khach_hang = await congKhaiService.xacThucKhach(token);
  next();
}

module.exports = xacThucKhach;

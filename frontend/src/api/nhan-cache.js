// BẢNG NHÃN CACHE: mỗi mục cache mang nhãn nói nó chứa dữ liệu gì; mỗi hàm GHI khai báo ghi xong thì dữ liệu nào bị cũ.
// Muốn biết "sửa X thì màn nào phải làm mới" chỉ cần xem KHI_GHI. Thêm hàm ghi mới thì phải bọc bằng ghi(...) ở file api tương ứng.
import { sauKhiGhi } from './cache.js';

export const NHAN = {
  NGUYEN_LIEU: 'nguyen-lieu', TON_KHO: 'ton-kho', MENU: 'menu', NCC: 'ncc', PHIEU_NHAP: 'phieu-nhap',
  DANH_MUC: 'danh-muc', SAN_PHAM: 'san-pham', KHUYEN_MAI: 'khuyen-mai', KHACH_HANG: 'khach-hang',
  CONG_THUC: 'cong-thuc',   // mọi công thức, tải một lần (api/san-pham.api.js nguonCongThuc)
  NHAN_VIEN: 'nhan-vien', CA: 'ca', LICH_TUAN: 'lich-tuan',
  HOA_DON: 'hoa-don',   // hóa đơn do POS / app mobile tạo, web chỉ xem -> KHÔNG có hàm ghi nào ở web làm cũ nhãn này; chỉ hết hạn theo TTL
};
const N = NHAN;

export const KHI_GHI = {
  nguyenLieu: [N.NGUYEN_LIEU, N.TON_KHO, N.MENU, N.CONG_THUC],     // menu: so_ly_toi_da tính từ tồn + công thức; công thức hiển thị tên/đơn vị nguyên liệu
  ncc: [N.NCC, N.PHIEU_NHAP],                                      // phiếu nhập hiển thị tên nhà cung cấp
  phieuNhap: [N.PHIEU_NHAP, N.NGUYEN_LIEU, N.TON_KHO, N.MENU],     // nhập hàng cộng tồn kho (không đổi tên/đơn vị nên không làm cũ CONG_THUC)
  danhMuc: [N.DANH_MUC, N.SAN_PHAM, N.MENU],
  sanPham: [N.SAN_PHAM, N.DANH_MUC, N.MENU, N.KHUYEN_MAI],         // danh mục đếm số sản phẩm; khuyến mãi đếm số sản phẩm áp dụng
  congThuc: [N.CONG_THUC, N.MENU],                                 // chính nó + so_ly_toi_da trong menu
  nhanVien: [N.NHAN_VIEN, N.LICH_TUAN],
  ca: [N.CA, N.LICH_TUAN],
  phanCong: [N.CA, N.LICH_TUAN],                                   // danh sách ca kèm so_phan_cong
  khuyenMai: [N.KHUYEN_MAI, N.MENU],                               // menu kèm khuyen_mai[] của từng sản phẩm
  uuDai: [N.KHUYEN_MAI],                                           // khuyến mãi hóa đơn / voucher: chỉ danh sách của chúng (không ảnh hưởng menu)
  khachHang: [N.KHACH_HANG],
};

// Dùng: http.post(...).then(ghi(KHI_GHI.nguyenLieu)). Ghi lỗi (ném lỗi) thì không vô hiệu hóa gì vì dữ liệu không đổi.
export const ghi = nhan => kq => { sauKhiGhi(nhan); return kq; };

// Nhóm dữ liệu của BACKEND (backend/src/utils/phien-ban.js, bộ đếm theo số lần ghi) -> nhãn cache bị làm cũ khi nhóm đó có lần ghi mới.
// Dùng cho thay đổi do NGƯỜI KHÁC gây ra (app mobile tạo/thanh toán hóa đơn, máy khác sửa dữ liệu) vì web không tự biết (api/dong-bo.js).
// Cố ý RỘNG hơn KHI_GHI (nhóm gộp mọi hàm ghi của module): thà tải lại thừa còn hơn hiện dữ liệu cũ. tests/dong-bo.test.mjs kiểm: mọi nhóm của
// backend đều có ở đây, và mọi nhãn trong NHAN đều thuộc ít nhất một nhóm (không nhãn nào chỉ còn dựa vào TTL).
const gop = (...ds) => [...new Set(ds.flat())];
export const NHOM_MAY_CHU = {
  'hoa-don': [N.HOA_DON, N.TON_KHO, N.NGUYEN_LIEU, N.MENU, N.KHACH_HANG],   // thanh toán trừ tồn kho, cộng điểm; order đổi số ly tối đa trong menu
  'kho': gop(KHI_GHI.nguyenLieu, KHI_GHI.ncc, KHI_GHI.phieuNhap, KHI_GHI.congThuc),   // PUT /kho/cong-thuc/:ma nằm ở module kho nên bump nhóm 'kho'
  'san-pham': gop(KHI_GHI.sanPham, KHI_GHI.danhMuc),
  'nhan-su': gop(KHI_GHI.nhanVien, KHI_GHI.ca, KHI_GHI.phanCong),
  'khuyen-mai': KHI_GHI.khuyenMai,
  'khach-hang': KHI_GHI.khachHang,
};

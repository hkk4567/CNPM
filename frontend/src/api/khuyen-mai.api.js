// Gọi API module khuyen-mai (KM-01..KM-07). Ngày giờ gửi lên ở dạng ISO có múi giờ (toISOString) để không lệch giờ.
import { http } from './http.js';
import { NHAN, KHI_GHI, ghi } from './nhan-cache.js';
import { nguon } from './nguon.js';
import { TTL } from './cache.js';

export const dsKhuyenMai = loc => http.danhSach('/khuyen-mai', loc);   // KM-06; loc: trang_thai, ma_san_pham, trang, moi_trang
export const chiTietKhuyenMai = ma => http.get(`/khuyen-mai/${ma}`);   // kèm san_pham[]
export const taoKhuyenMai = d => http.post('/khuyen-mai', d).then(ghi(KHI_GHI.khuyenMai)); // KM-01 (d.ma_san_pham[] tùy chọn)
export const suaKhuyenMai = (ma, d) => http.patch(`/khuyen-mai/${ma}`, d).then(ghi(KHI_GHI.khuyenMai)); // KM-02
export const xoaKhuyenMai = ma => http.xoa(`/khuyen-mai/${ma}`).then(ghi(KHI_GHI.khuyenMai)); // KM-03
export const themSanPhamKm = (ma, ma_san_pham) => http.post(`/khuyen-mai/${ma}/san-pham`, { ma_san_pham }).then(ghi(KHI_GHI.khuyenMai)); // KM-04
export const goSanPhamKm = (ma, maSanPham) => http.xoa(`/khuyen-mai/${ma}/san-pham/${maSanPham}`).then(ghi(KHI_GHI.khuyenMai)); // KM-05
export const baoCaoKhuyenMai = (ma, loc) => http.get(`/khuyen-mai/${ma}/bao-cao`, loc);                      // KM-07

// Danh sách (theo trạng thái, sản phẩm, trang) và chi tiết (kèm sản phẩm áp dụng). Mọi hàm ghi KM đều làm cũ nhãn KHUYEN_MAI.
// Lọc theo sản phẩm do SQL JOIN ở máy chủ nên không lọc cục bộ được -> cache từng trang.
export const nguonKhuyenMai = tham => nguon('/khuyen-mai', tham, dsKhuyenMai, { nhan: [NHAN.KHUYEN_MAI], khongGiaHan: true });   // trạng thái (đang chạy / sắp diễn ra / hết hạn) tính theo giờ hiện tại
export const nguonChiTietKhuyenMai = ma => nguon(`/khuyen-mai/${ma}`, {}, () => chiTietKhuyenMai(ma), { nhan: [NHAN.KHUYEN_MAI], khongGiaHan: true });
// Hiệu quả của một khuyến mãi (KM-07): truy vấn tổng hợp theo khoảng ngày trên hóa đơn đã thanh toán, cùng chính sách với trang Báo cáo:
// cache 1 phút, chấp nhận số liệu cũ tới 1 phút vì hóa đơn do POS / app mobile tạo mà web không biết. Sửa khuyến mãi từ web làm cũ ngay.
export const nguonHieuQuaKhuyenMai = (ma, tham) => nguon(`/khuyen-mai/${ma}/bao-cao`, tham, p => baoCaoKhuyenMai(ma, p), { ttl: TTL.VUA, nhan: [NHAN.HOA_DON, NHAN.KHUYEN_MAI] });

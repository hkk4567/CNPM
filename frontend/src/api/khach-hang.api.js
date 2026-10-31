// Gọi API module khach-hang (KH-01..KH-05).
import { http } from './http.js';
import { NHAN, KHI_GHI, ghi } from './nhan-cache.js';
import { nguon } from './nguon.js';

export const timKhach = tu_khoa => http.get('/khach-hang', { tu_khoa });                 // KH-03: tối đa 20 kết quả
export const taoKhach = d => http.post('/khach-hang', d).then(ghi(KHI_GHI.khachHang));   // KH-01: { ten_khach_hang, so_dien_thoai }
export const suaKhach = (ma, d) => http.patch(`/khach-hang/${ma}`, d).then(ghi(KHI_GHI.khachHang)); // KH-02: điểm không sửa được
export const lichSuMua = (ma, loc) => http.danhSach(`/khach-hang/${ma}/lich-su`, loc);    // KH-04; kèm khach_hang, tong_chi_tieu
export const topKhach = loc => http.get('/khach-hang/top', loc);                          // KH-05; loc: tu_ngay, den_ngay, top

// Tra cứu / lịch sử / top khách. Sửa hoặc thêm khách làm cũ nhãn KHACH_HANG. Chi tiêu và số đơn tính từ hóa đơn (do POS / app tạo, web không biết)
// nên mang thêm nhãn HOA_DON và chỉ cập nhật theo TTL (1 phút).
export const nguonTimKhach = tu_khoa => nguon('/khach-hang', { tu_khoa }, p => timKhach(p.tu_khoa), { nhan: [NHAN.KHACH_HANG] });
export const nguonTopKhach = tham => nguon('/khach-hang/top', tham, topKhach, { nhan: [NHAN.KHACH_HANG, NHAN.HOA_DON] });
export const nguonLichSuMua = (ma, tham) => nguon(`/khach-hang/${ma}/lich-su`, tham, p => lichSuMua(ma, p), { nhan: [NHAN.KHACH_HANG, NHAN.HOA_DON] });

// Gọi API module hoa-don cho màn quản lý: POS-10 danh sách (mọi ngày), POS-11 chi tiết.
import { http } from './http.js';
import { TTL } from './cache.js';
import { NHAN } from './nhan-cache.js';
import { nguon } from './nguon.js';

// loc: ngay (YYYY-MM-DD), trang_thai, ma_nhan_vien, ket_hop ('or' = khớp bất kỳ tiêu chí; trống = AND), trang, moi_trang (tối đa 200). Kèm tong_so_ban_ghi.
export const dsHoaDon = loc => http.danhSach('/hoa-don', loc);
export const chiTietHoaDon = ma => http.get(`/hoa-don/${ma}`);

// Hóa đơn do POS / app mobile tạo nên web không biết khi nào đổi -> chỉ dựa vào TTL.
// Hôm nay còn đang có order mới: TTL ngắn (15 giây). Ngày đã qua gần như không đổi: 1 phút (làm mới nền khi hết hạn).
export const nguonDsHoaDon = (tham, laHomNay) => nguon('/hoa-don', tham, dsHoaDon, { ttl: laHomNay ? TTL.NGAN : TTL.VUA, nhan: [NHAN.HOA_DON] });
export const nguonChiTietHoaDon = ma => nguon(`/hoa-don/${ma}`, {}, () => chiTietHoaDon(ma), { ttl: TTL.NGAN, nhan: [NHAN.HOA_DON] });

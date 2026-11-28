// Gọi API ưu đãi cấp hóa đơn: khuyến mãi hóa đơn (tự áp theo điều kiện) và voucher (nhân viên nhập mã). Chỉ admin + quản lý.
// Cùng nhãn cache KHUYEN_MAI với khuyến mãi theo sản phẩm; mọi hàm ghi làm cũ nhãn đó (KHI_GHI.uuDai).
import { http } from './http.js';
import { NHAN, KHI_GHI, ghi } from './nhan-cache.js';
import { nguon } from './nguon.js';

export const DUONG_DAN = { 'theo-hoa-don': '/khuyen-mai-hoa-don', voucher: '/voucher' };

export const dsUuDai = (loai, loc) => http.danhSach(DUONG_DAN[loai], loc);                       // loc: trang_thai, trang, moi_trang
export const taoUuDai = (loai, d) => http.post(DUONG_DAN[loai], d).then(ghi(KHI_GHI.uuDai));
export const suaUuDai = (loai, ma, d) => http.patch(`${DUONG_DAN[loai]}/${ma}`, d).then(ghi(KHI_GHI.uuDai));
export const xoaUuDai = (loai, ma) => http.xoa(`${DUONG_DAN[loai]}/${ma}`).then(ghi(KHI_GHI.uuDai));

// Trạng thái (đang chạy / sắp diễn ra / hết hạn) tính theo giờ hiện tại ở máy chủ -> không giữ cache quá hạn.
export const nguonUuDai = (loai, tham) => nguon(DUONG_DAN[loai], tham, p => dsUuDai(loai, p), { nhan: [NHAN.KHUYEN_MAI], khongGiaHan: true });

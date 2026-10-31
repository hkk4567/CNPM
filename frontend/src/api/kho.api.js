// Gọi API module kho: nguyên liệu (KHO-01), nhà cung cấp (KHO-02), phiếu nhập (KHO-04, KHO-05), tồn kho (KHO-06).
// Công thức (KHO-03) dùng trong san-pham.api.js vì sửa ngay trong màn Sản phẩm.
import { http } from './http.js';
import { TTL } from './cache.js';
import { NHAN, KHI_GHI, ghi } from './nhan-cache.js';
import { nguon, nguonBang } from './nguon.js';

// KHO-06: không phân trang. loc: { chi_sap_het: 'true', tu_khoa }
export const dsTonKho = loc => http.get('/kho/ton-kho', loc);
// Toàn kho (backend không phân trang). Bảng, ô tìm kiếm, cờ "chỉ sắp hết" và cảnh báo đều lọc cục bộ từ MỘT mục cache này. TTL ngắn vì tồn đổi theo từng order (kể cả từ thiết bị khác).
export const nguonTonKho = nguon('/kho/ton-kho', {}, dsTonKho, { ttl: TTL.NGAN, nhan: [NHAN.TON_KHO] });

// KHO-01
export const dsNguyenLieu = loc => http.danhSach('/kho/nguyen-lieu', loc);
export const taoNguyenLieu = d => http.post('/kho/nguyen-lieu', d).then(ghi(KHI_GHI.nguyenLieu));
export const suaNguyenLieu = (ma, d) => http.patch(`/kho/nguyen-lieu/${ma}`, d).then(ghi(KHI_GHI.nguyenLieu));
export const xoaNguyenLieu = ma => http.xoa(`/kho/nguyen-lieu/${ma}`).then(ghi(KHI_GHI.nguyenLieu));
// TOÀN BẢNG nguyên liệu (tìm kiếm/phân trang cục bộ ở tab Nguyên liệu; cũng là nguồn của các ô chọn ở màn Sản phẩm và form Lập phiếu nhập).
// Bảng quá lớn thì dùng nguonNguyenLieuMayChu (tìm ở máy chủ, cache theo từng trang + từ khóa).
export const nguonNguyenLieuBang = nguonBang('/kho/nguyen-lieu', {}, dsNguyenLieu, { nhan: [NHAN.NGUYEN_LIEU] });
export const nguonNguyenLieuMayChu = tham => nguon('/kho/nguyen-lieu', tham, dsNguyenLieu, { nhan: [NHAN.NGUYEN_LIEU] });

// KHO-02
export const dsNcc = loc => http.danhSach('/kho/nha-cung-cap', loc);
export const taoNcc = d => http.post('/kho/nha-cung-cap', d).then(ghi(KHI_GHI.ncc));
export const suaNcc = (ma, d) => http.patch(`/kho/nha-cung-cap/${ma}`, d).then(ghi(KHI_GHI.ncc));
export const xoaNcc = ma => http.xoa(`/kho/nha-cung-cap/${ma}`).then(ghi(KHI_GHI.ncc));
// TOÀN BẢNG nhà cung cấp: tab Nhà cung cấp (tìm cục bộ), form Lập phiếu nhập và bộ lọc Lịch sử nhập dùng chung. Bảng quá lớn -> nguonNccMayChu.
export const nguonNccBang = nguonBang('/kho/nha-cung-cap', {}, dsNcc, { nhan: [NHAN.NCC] });
export const nguonNccMayChu = tham => nguon('/kho/nha-cung-cap', tham, dsNcc, { nhan: [NHAN.NCC] });

// KHO-04, KHO-05. Lịch sử trả thêm tong_tien_nhap (tính trên toàn bộ kết quả lọc)
export const taoPhieuNhap = d => http.post('/kho/phieu-nhap', d).then(ghi(KHI_GHI.phieuNhap));
export const dsPhieuNhap = loc => http.danhSach('/kho/phieu-nhap', loc);
export const chiTietPhieuNhap = ma => http.get(`/kho/phieu-nhap/${ma}`);

// Lịch sử nhập: danh sách theo (khoảng ngày, nhà cung cấp, trang) và chi tiết từng phiếu. Cache theo khóa từng trang như Bước 1-2.
// Nhập hàng (taoPhieuNhap) hoặc sửa nhà cung cấp làm cũ nhãn PHIEU_NHAP (xem KHI_GHI). Phiếu nhập đã lập không sửa được -> chi tiết giữ lâu.
export const nguonPhieuNhap = tham => nguon('/kho/phieu-nhap', tham, dsPhieuNhap, { nhan: [NHAN.PHIEU_NHAP] });
export const nguonChiTietPhieuNhap = ma => nguon(`/kho/phieu-nhap/${ma}`, {}, () => chiTietPhieuNhap(ma), { ttl: TTL.DAI, nhan: [NHAN.PHIEU_NHAP] });

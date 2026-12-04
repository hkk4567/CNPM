// Gọi API module bao-cao (BC-01..BC-06, chỉ đọc, chỉ admin/quản lý). Tham số chung: tu_ngay, den_ngay (YYYY-MM-DD, gồm cả hai đầu), tính theo NGÀY THANH TOÁN.
import { http, taiFile } from './http.js';
import { TTL } from './cache.js';
import { NHAN } from './nhan-cache.js';
import { nguon } from './nguon.js';

export const doanhThu = loc => http.get('/bao-cao/doanh-thu', loc);                        // BC-01; loc.nhom: ngay | tuan | thang -> [{ ky, so_don, doanh_thu }]
export const sanPhamBanChay = loc => http.get('/bao-cao/san-pham-ban-chay', loc);          // BC-02; loc.top (1–100), loc.xep_theo ('so_luong' mặc định | 'doanh_thu' = xếp theo tổng thu) -> [{ ma_san_pham, ten_san_pham, so_luong, doanh_thu }]
export const theoDanhMuc = loc => http.get('/bao-cao/doanh-thu-theo-danh-muc', loc);       // BC-03 -> [{ ma_danh_muc, ten_danh_muc, doanh_thu, ty_le }]
export const theoPhuongThuc = loc => http.get('/bao-cao/phuong-thuc-thanh-toan', loc);     // BC-04 -> [{ phuong_thuc, so_don, tong_tien }]
export const chiPhiVsDoanhThu = loc => http.get('/bao-cao/chi-phi-vs-doanh-thu', loc);     // BC-05 (kỳ chỉ có một phía vẫn có mặt) -> [{ ky, doanh_thu, chi_phi_nhap, chenh_lech }]
export const theoNhanVien = loc => http.get('/bao-cao/doanh-thu-theo-nhan-vien', loc);     // BC-06 -> [{ ma_nhan_vien, ho_ten, so_don, doanh_thu }]

// Xuất Excel cả 7 báo cáo (một sheet mỗi tab) theo bộ lọc đang áp. Không qua cache: luôn là số liệu mới nhất.
export const xuatExcel = loc => taiFile('/bao-cao/xuat-excel', loc);
// Xuất PDF (để in): cùng bộ lọc, cùng dữ liệu và cùng bảng số liệu với Excel nên hai file khớp từng con số.
export const xuatPdf = loc => taiFile('/bao-cao/xuat-pdf', loc);

// ---- Cache báo cáo ----
// Báo cáo là truy vấn tổng hợp (SUM/GROUP BY trên nhiều bảng) nặng nhất, và cùng khoảng ngày thường được xem lại khi đổi tab / quay lại.
// Cache theo (loại báo cáo + khoảng ngày + nhóm/top), TTL 1 phút. CHẤP NHẬN ĐỘ TRỄ: hóa đơn do POS / app mobile tạo mà web không biết,
// nên số liệu của khoảng ngày có hôm nay có thể cũ tới 1 phút (hết hạn thì vẫn hiện số cũ ngay rồi tự làm mới nền).
// Ghi từ web làm cũ ngay: nhập hàng (chi phí), sửa sản phẩm / danh mục / nhân viên (tên hiển thị trong báo cáo).
const NHAN_BAO_CAO = [NHAN.HOA_DON, NHAN.PHIEU_NHAP, NHAN.SAN_PHAM, NHAN.DANH_MUC, NHAN.NHAN_VIEN, NHAN.KHACH_HANG];
export const nguonBaoCao = (ten, tham, goi) => nguon(`/bao-cao/${ten}`, tham, goi, { ttl: TTL.VUA, nhan: NHAN_BAO_CAO });
export const nguonDoanhThu = loc => nguonBaoCao('doanh-thu', { tu_ngay: loc.tu_ngay, den_ngay: loc.den_ngay, nhom: loc.nhom }, doanhThu);
// BC-02b: top sản phẩm theo tháng / quý / năm. xem: 'thang' | 'quy' (kèm nam) | 'nam' (mọi năm có dữ liệu); xep_theo: 'doanh_thu' | 'so_luong'.
// Trả { xem, nam, cot: ['2026-Q1', ...], du_lieu: [{ ma_san_pham, ten_san_pham, theo_ky: [{ so_luong, doanh_thu }], tong: { so_luong, doanh_thu } }] }
// xem = 'nam' nhận thêm tu_nam / den_nam (khoảng năm, gồm cả hai đầu; bỏ trống = không giới hạn đầu đó -> mọi năm có dữ liệu); Tháng/Quý không gửi hai tham số này.
export const nguonSanPhamTheoKy = ({ xem, nam, top, xep_theo, tu_nam, den_nam }) => nguonBaoCao('san-pham-theo-ky', { xem, nam: xem === 'nam' ? undefined : nam, top, xep_theo, tu_nam: xem === 'nam' ? tu_nam : undefined, den_nam: xem === 'nam' ? den_nam : undefined }, tham => http.get('/bao-cao/san-pham-theo-ky', tham));
export const nguonBanChay = (loc, top) => nguonBaoCao('san-pham-ban-chay', { tu_ngay: loc.tu_ngay, den_ngay: loc.den_ngay, top }, sanPhamBanChay);
export const nguonChiPhiVsDoanhThu = loc => nguonBaoCao('chi-phi-vs-doanh-thu', { tu_ngay: loc.tu_ngay, den_ngay: loc.den_ngay, nhom: loc.nhom }, chiPhiVsDoanhThu);

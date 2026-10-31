// Gọi API module nhan-su (NS-01..NS-07). Danh sách nhân viên: http.danhSach trả { data, tong_so_ban_ghi, trang, moi_trang }.
import { http } from './http.js';
import { TTL } from './cache.js';
import { NHAN, KHI_GHI, ghi } from './nhan-cache.js';
import { nguon, nguonBang } from './nguon.js';

export const dsNhanVien = loc => http.danhSach('/nhan-su', loc);               // loc: tu_khoa, trang_thai, quyen_truy_cap, trang, moi_trang
export const taoNhanVien = d => http.post('/nhan-su', d).then(ghi(KHI_GHI.nhanVien));                       // NS-01 (chỉ admin): tạo nhân viên + tài khoản
export const suaNhanVien = (ma, d) => http.patch(`/nhan-su/${ma}`, d).then(ghi(KHI_GHI.nhanVien));          // NS-02: ho_ten, chuc_vu, so_dien_thoai; admin thêm quyen_truy_cap, mat_khau
export const xoaNhanVien = ma => http.xoa(`/nhan-su/${ma}`).then(ghi(KHI_GHI.nhanVien));                    // NS-03 (chỉ admin): { da_xoa } (false = đã cho nghỉ việc)

export const dsCa = () => http.get('/nhan-su/ca-lam-viec');                     // NS-04 (kèm so_phan_cong)
// Mọi nơi hiển thị danh sách ca dùng CHUNG nguồn này (LichTuan, CaLamViecTab) nên chỉ tải 1 lần trong TTL.
export const nguonCa = nguon('/nhan-su/ca-lam-viec', {}, dsCa, { nhan: [NHAN.CA] });
// TOÀN BẢNG nhân viên (kèm tài khoản): màn Nhân viên, màn Tài khoản (tìm/lọc/phân trang cục bộ), bộ lọc Hóa đơn và Lịch tuần (lọc "đang làm" cục bộ).
// Bảng quá lớn -> nguonNhanVienMayChu.
export const nguonNhanVienBang = nguonBang('/nhan-su', {}, dsNhanVien, { nhan: [NHAN.NHAN_VIEN] });
export const nguonNhanVienMayChu = tham => nguon('/nhan-su', tham, dsNhanVien, { nhan: [NHAN.NHAN_VIEN] });
export const taoCa = d => http.post('/nhan-su/ca-lam-viec', d).then(ghi(KHI_GHI.ca));
export const suaCa = (ma, d) => http.patch(`/nhan-su/ca-lam-viec/${ma}`, d).then(ghi(KHI_GHI.ca));
export const xoaCa = ma => http.xoa(`/nhan-su/ca-lam-viec/${ma}`).then(ghi(KHI_GHI.ca));

export const xepLich = d => http.post('/nhan-su/phan-cong', d).then(ghi(KHI_GHI.phanCong)); // NS-05: { ma_nhan_vien, ma_ca, ngay_lam: 'YYYY-MM-DD' | [..] }
export const goPhanCong = ({ ma_nhan_vien, ma_ca, ngay_lam }) =>               // NS-06
  http.xoa(`/nhan-su/phan-cong?${new URLSearchParams({ ma_nhan_vien, ma_ca, ngay_lam })}`).then(ghi(KHI_GHI.phanCong));
export const lichTuan = loc => http.danhSach('/nhan-su/lich-tuan', loc);       // NS-07: loc.tu_ngay (thứ Hai), ma_nhan_vien; trả thêm tu_ngay, den_ngay

// Lịch tuần theo (thứ Hai của tuần, nhân viên). Ghi phân công / ca / nhân viên đều làm cũ nhãn LICH_TUAN (xem KHI_GHI).
export const nguonLichTuan = tham => nguon('/nhan-su/lich-tuan', tham, lichTuan, { nhan: [NHAN.LICH_TUAN] });

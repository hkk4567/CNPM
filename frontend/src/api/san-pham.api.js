// Gọi API module san-pham (SP-01..SP-05, menu) và công thức (kho: KHO-03)
import { http, taiFile } from './http.js';
import { TTL } from './cache.js';
import { NHAN, KHI_GHI, ghi } from './nhan-cache.js';
import { nguon, nguonBang } from './nguon.js';

// SP-01 danh mục
export const dsDanhMuc = () => http.get('/danh-muc');
export const taoDanhMuc = ten_danh_muc => http.post('/danh-muc', { ten_danh_muc }).then(ghi(KHI_GHI.danhMuc));
export const suaDanhMuc = (ma, ten_danh_muc) => http.put(`/danh-muc/${ma}`, { ten_danh_muc }).then(ghi(KHI_GHI.danhMuc));
export const xoaDanhMuc = ma => http.xoa(`/danh-muc/${ma}`).then(ghi(KHI_GHI.danhMuc));
export const nguonDanhMuc = nguon('/danh-muc', {}, dsDanhMuc, { ttl: TTL.DAI, nhan: [NHAN.DANH_MUC] }); // ít đổi nên TTL dài

// SP-05 danh sách (admin/quản lý) – có phân trang; bộ lọc: ma_danh_muc, tu_khoa, trang_thai, trang, moi_trang
export const dsSanPham = loc => http.danhSach('/san-pham', loc);
// POS-01 menu: chỉ sản phẩm đang bán, kèm khuyen_mai[] và so_ly_toi_da (null = chưa có công thức)
export const menu = () => http.get('/san-pham/menu');
// Menu có so_ly_toi_da phụ thuộc tồn kho (đổi theo từng order, kể cả từ thiết bị khác) nên TTL ngắn.
export const nguonMenu = nguon('/san-pham/menu', {}, menu, { ttl: TTL.NGAN, nhan: [NHAN.MENU], khongGiaHan: true });   // khuyến mãi kèm theo có hiệu lực theo giờ -> không gia hạn
// TOÀN BẢNG sản phẩm: màn Sản phẩm (tìm + lọc danh mục/trạng thái + phân trang cục bộ) và ô chọn ở màn Khuyến mãi. Bảng quá lớn -> nguonSanPhamMayChu.
export const nguonSanPhamBang = nguonBang('/san-pham', {}, dsSanPham, { nhan: [NHAN.SAN_PHAM] });
export const nguonSanPhamMayChu = tham => nguon('/san-pham', tham, dsSanPham, { nhan: [NHAN.SAN_PHAM] });
export const taoSanPham = d => http.post('/san-pham', d).then(ghi(KHI_GHI.sanPham));              // SP-02
export const suaSanPham = (ma, d) => http.patch(`/san-pham/${ma}`, d).then(ghi(KHI_GHI.sanPham)); // SP-03
export const xoaSanPham = ma => http.xoa(`/san-pham/${ma}`).then(ghi(KHI_GHI.sanPham));          // SP-04

// SP-07 nhập từ Excel: file .xlsx gửi nguyên làm body. xemTruoc = chỉ kiểm tra (không ghi gì); nhap = ghi thật (tất cả hoặc không gì cả).
// trung: sản phẩm trùng (cùng danh mục + tên) 'bo_qua' | 'cap_nhat'. Trả { da_nhap, so_dong, se_them, se_cap_nhat, bo_qua, so_loi, danh_muc_moi[], chi_tiet[] }.
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const dongGoiFile = file => new Blob([file], { type: XLSX });   // trình duyệt có thể để trống file.type -> ép đúng kiểu để backend nhận
export const xemTruocNhapExcel = (file, trung) => http.guiFile('/san-pham/nhap-excel', dongGoiFile(file), { che_do: 'kiem_tra', trung });
export const nhapSanPhamExcel = (file, trung) => http.guiFile('/san-pham/nhap-excel', dongGoiFile(file), { che_do: 'nhap', trung }).then(ghi(KHI_GHI.sanPham));
export const taiMauNhapExcel = () => taiFile('/san-pham/mau-nhap-excel');

// SP-06 ảnh: file JPG/PNG/WEBP tối đa 2MB (backend kiểm lại bằng byte đầu file)
export const datAnhSanPham = (ma, file) => http.taiLen(`/san-pham/${ma}/anh`, file).then(ghi(KHI_GHI.sanPham));
export const xoaAnhSanPham = ma => http.xoa(`/san-pham/${ma}/anh`).then(ghi(KHI_GHI.sanPham));

// Công thức (route nằm ở module kho)
export const xemCongThuc = ma => http.get(`/kho/cong-thuc/${ma}`);
// Mọi công thức trong MỘT request (KHO-03 bản "tất cả"): { da_du, cong_thuc: [{ ma_san_pham, nguyen_lieu: [...] }] }.
export const tatCaCongThuc = () => http.get('/kho/cong-thuc');
// Một mục cache duy nhất, TTL dài; mở công thức của bao nhiêu sản phẩm cũng chỉ tra cục bộ. Trả { daDu, theoSp: { [maSanPham]: nguyen_lieu[] } }.
// daDu = false (bảng công thức quá lớn, backend không trả) -> giao diện quay về xemCongThuc(ma) từng sản phẩm.
export const nguonCongThuc = nguon('/kho/cong-thuc', {}, async () => {
  const r = await tatCaCongThuc();
  return { daDu: r.da_du, theoSp: Object.fromEntries(r.cong_thuc.map(c => [c.ma_san_pham, c.nguyen_lieu])) };
}, { ttl: TTL.DAI, nhan: [NHAN.CONG_THUC] });
export const datCongThuc = (ma, nguyen_lieu) => http.put(`/kho/cong-thuc/${ma}`, { nguyen_lieu }).then(ghi(KHI_GHI.congThuc));

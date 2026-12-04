// bao-cao – schema query (BC-01..BC-06). Mọi báo cáo lọc theo khoảng ngày (tu_ngay/den_ngay, gồm cả hai đầu, đều tùy chọn).
const { z } = require('zod');
const { truongKhoangNgay, khoangHopLe, thongBaoKhoang } = require('../../utils/loc-ngay');

const so = ten => ({ error: `${ten} phải là số` });
const nhomEnum = z.enum(['ngay', 'tuan', 'thang', 'quy', 'nam'], { error: 'nhom phải là ngay, tuan, thang, quy hoặc nam' });
const top = z.coerce.number(so('top')).int(so('top')).min(1, 'top tối thiểu là 1').max(100, 'top tối đa 100');

const khoangNgay = z.object(truongKhoangNgay).refine(khoangHopLe, thongBaoKhoang);
const theoNhom = z.object({ ...truongKhoangNgay, nhom: nhomEnum.optional() }).refine(khoangHopLe, thongBaoKhoang); // BC-01, BC-05
const xepTheo = z.enum(['so_luong', 'doanh_thu'], { error: 'xep_theo phải là so_luong hoặc doanh_thu' });
const theoTop = z.object({ ...truongKhoangNgay, top: top.optional(), xep_theo: xepTheo.optional() }).refine(khoangHopLe, thongBaoKhoang);        // BC-02

// BC-02b: top sản phẩm theo kỳ. xem: thang | quy (cần nam, mặc định năm hiện tại) | nam (mọi năm có dữ liệu, bỏ qua nam). xep_theo mặc định doanh_thu.
const xemKy = z.enum(['thang', 'quy', 'nam'], { error: 'xem phải là thang, quy hoặc nam' });
const namLoc = z.coerce.number(so('nam')).int(so('nam')).min(2000, 'nam tối thiểu là 2000').max(2100, 'nam tối đa 2100');
// tu_nam / den_nam: khoảng năm cho xem = nam (cả hai tùy chọn, gồm cả hai đầu); tu_nam không được sau den_nam. Tháng/Quý bỏ qua hai tham số này.
const sanPhamTheoKy = z.object({ xem: xemKy.optional(), nam: namLoc.optional(), top: top.optional(), xep_theo: xepTheo.optional(), tu_nam: namLoc.optional(), den_nam: namLoc.optional() })
  .refine(q => q.tu_nam === undefined || q.den_nam === undefined || q.tu_nam <= q.den_nam, { error: 'tu_nam không được sau den_nam' });

// Xuất Excel: một file gồm cả 7 báo cáo nên nhận đủ nhom (BC-01, BC-05) và top (BC-02, khách hàng)
const xuatExcel = z.object({ ...truongKhoangNgay, nhom: nhomEnum.optional(), top: top.optional() }).refine(khoangHopLe, thongBaoKhoang);

module.exports = { khoangNgay, theoNhom, theoTop, xuatExcel, sanPhamTheoKy };

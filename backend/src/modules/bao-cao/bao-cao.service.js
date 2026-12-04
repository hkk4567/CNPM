// bao-cao – nghiệp vụ báo cáo (chỉ đọc). Tiền tính tròn 2 chữ số thập phân để tránh sai số số thực khi cộng/trừ.
const repo = require('./bao-cao.repository');
const khachHang = require('../khach-hang/khach-hang.service');
const { dungWorkbook } = require('./bao-cao.excel');
const { dungPdf } = require('./bao-cao.pdf');

const lamTron2 = x => Math.round((x + Number.EPSILON) * 100) / 100;

const doanhThuTheoThoiGian = ({ nhom = 'ngay', ...loc }) => repo.doanhThuTheoKy(loc, nhom);
const sanPhamBanChay = ({ top = 10, xep_theo = 'so_luong', ...loc }) => repo.sanPhamBanChay(loc, top, xep_theo);
async function doanhThuTheoDanhMuc(loc) {
  const rows = await repo.doanhThuTheoDanhMuc(loc);
  const tong = rows.reduce((t, r) => t + r.doanh_thu, 0);
  return rows.map(r => ({ ...r, ty_le: tong > 0 ? lamTron2((r.doanh_thu / tong) * 100) : 0 })); // ty_le: phần trăm trên tổng doanh thu theo danh mục
}
const theoPhuongThuc = loc => repo.theoPhuongThuc(loc);
const theoNhanVien = loc => repo.theoNhanVien(loc);

// BC-02b: top sản phẩm theo kỳ. Cột (kỳ) luôn đủ: 12 tháng / 4 quý của năm `nam`, hoặc các năm liên tiếp (năm không bán = 0):
// xem='nam' không kèm khoảng -> từ năm có bán đầu tiên đến năm có bán cuối; có tu_nam / den_nam -> đúng khoảng đã chọn (đầu nào thiếu thì lấy theo dữ liệu).
const cotKy = (xem, nam, rows, tuNam, denNam) => {
  if (xem === 'thang') return Array.from({ length: 12 }, (_, m) => `${nam}-${String(m + 1).padStart(2, '0')}`);
  if (xem === 'quy') return [1, 2, 3, 4].map(q => `${nam}-Q${q}`);
  const nams = rows.map(r => Number(r.ky));
  if (!nams.length && tuNam === undefined && denNam === undefined) return [String(nam)];
  const dau = tuNam ?? (nams.length ? Math.min(...nams) : denNam);
  const cuoi = denNam ?? (nams.length ? Math.max(...nams) : tuNam);
  return Array.from({ length: cuoi - dau + 1 }, (_, i) => String(dau + i));
};
// Hàm thuần (test không cần CSDL): gom dòng (sản phẩm × kỳ) thành top N. Xếp theo tổng của xep_theo giảm dần, đồng hạng theo số còn lại rồi mã sản phẩm.
function gopTheoKy(rows, { xem, nam, top, xep_theo, tu_nam, den_nam }) {
  const cot = cotKy(xem, nam, rows, tu_nam, den_nam);
  const viTri = new Map(cot.map((k, i) => [k, i]));
  const sp = new Map();
  for (const r of rows) {
    const i = viTri.get(r.ky);
    if (i === undefined) continue;
    if (!sp.has(r.ma_san_pham)) sp.set(r.ma_san_pham, { ma_san_pham: r.ma_san_pham, ten_san_pham: r.ten_san_pham, theo_ky: cot.map(() => ({ so_luong: 0, doanh_thu: 0 })), tong: { so_luong: 0, doanh_thu: 0 } });
    const o = sp.get(r.ma_san_pham);
    o.theo_ky[i].so_luong += r.so_luong; o.theo_ky[i].doanh_thu = lamTron2(o.theo_ky[i].doanh_thu + r.doanh_thu);
    o.tong.so_luong += r.so_luong; o.tong.doanh_thu = lamTron2(o.tong.doanh_thu + r.doanh_thu);
  }
  const chinh = xep_theo === 'so_luong' ? 'so_luong' : 'doanh_thu'; const phu = chinh === 'so_luong' ? 'doanh_thu' : 'so_luong';
  const du_lieu = [...sp.values()].sort((a, b) => b.tong[chinh] - a.tong[chinh] || b.tong[phu] - a.tong[phu] || a.ma_san_pham - b.ma_san_pham).slice(0, top);
  return { xem, nam: xem === 'nam' ? null : nam, cot, du_lieu };
}
// tu_nam / den_nam chỉ có nghĩa khi xem = 'nam' (Tháng/Quý đã có `nam`); bỏ trống cả hai = mọi năm có dữ liệu như trước.
async function sanPhamTheoKy({ xem = 'quy', nam = new Date().getFullYear(), top = 10, xep_theo = 'doanh_thu', tu_nam, den_nam }) {
  if (xem !== 'nam') { tu_nam = undefined; den_nam = undefined; }
  const loc = xem === 'nam'
    ? { tu_ngay: tu_nam !== undefined ? `${String(tu_nam).padStart(4, '0')}-01-01` : undefined, den_ngay: den_nam !== undefined ? `${String(den_nam).padStart(4, '0')}-12-31` : undefined }
    : { tu_ngay: `${nam}-01-01`, den_ngay: `${nam}-12-31` };
  return gopTheoKy(await repo.sanPhamTheoKy(loc, xem), { xem, nam, top, xep_theo, tu_nam, den_nam });
}

// BC-05: gộp doanh thu và chi phí nhập theo kỳ; kỳ chỉ có một phía vẫn xuất hiện (phía kia = 0). chenh_lech = doanh_thu - chi_phi_nhap.
async function chiPhiVsDoanhThu({ nhom = 'ngay', ...loc }) {
  const [dt, cp] = await Promise.all([repo.doanhThuTheoKy(loc, nhom), repo.chiPhiNhapTheoKy(loc, nhom)]);
  const map = new Map();
  for (const r of dt) map.set(r.ky, { ky: r.ky, doanh_thu: r.doanh_thu, chi_phi_nhap: 0 });
  for (const r of cp) map.set(r.ky, { ky: r.ky, doanh_thu: map.get(r.ky)?.doanh_thu ?? 0, chi_phi_nhap: r.chi_phi_nhap });
  return [...map.values()].sort((a, b) => (a.ky < b.ky ? -1 : a.ky > b.ky ? 1 : 0))
    .map(r => ({ ...r, chenh_lech: lamTron2(r.doanh_thu - r.chi_phi_nhap) }));
}

// Gom cả 7 báo cáo (cùng khoảng ngày, cùng nhóm, cùng top). Excel và PDF đều lấy từ ĐÂY nên cùng truy vấn, cùng số liệu.
async function gomDuLieuXuat({ nhom = 'ngay', top = 10, ...khoang }) {
  const [doanhThu, banChay, danhMuc, phuongThuc, chiPhi, nhanVien, kh] = await Promise.all([
    doanhThuTheoThoiGian({ ...khoang, nhom }), sanPhamBanChay({ ...khoang, top }), doanhThuTheoDanhMuc(khoang), theoPhuongThuc(khoang),
    chiPhiVsDoanhThu({ ...khoang, nhom }), theoNhanVien(khoang), khachHang.topKhach({ ...khoang, top }),
  ]);
  return { du_lieu: { doanhThu, banChay, danhMuc, phuongThuc, chiPhi, nhanVien, khachHang: kh }, loc: { ...khoang, nhom, top } };
}

// Xuất Excel: dựng workbook; trả Buffer .xlsx.
async function xuatExcel(q) {
  const { du_lieu, loc } = await gomDuLieuXuat(q);
  return Buffer.from(await dungWorkbook(du_lieu, loc).xlsx.writeBuffer());
}

// Xuất PDF: cùng dữ liệu và cùng bảng số liệu với Excel; trả Buffer .pdf.
async function xuatPdf(q) {
  const { du_lieu, loc } = await gomDuLieuXuat(q);
  return dungPdf(du_lieu, loc);
}

module.exports = { gopTheoKy, sanPhamTheoKy, xuatExcel, xuatPdf, gomDuLieuXuat, doanhThuTheoThoiGian, sanPhamBanChay, doanhThuTheoDanhMuc, theoPhuongThuc, chiPhiVsDoanhThu, theoNhanVien };

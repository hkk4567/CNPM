// bao-cao – controller: mọi báo cáo trả { ok, data: [...] }.
const service = require('./bao-cao.service');
const { ok } = require('../../utils/phan-hoi');

const bao = ham => async (req, res) => ok(res, await ham(req.du_lieu.query));
exports.doanhThu = bao(service.doanhThuTheoThoiGian);          // BC-01
exports.banChay = bao(service.sanPhamBanChay);                 // BC-02
exports.sanPhamTheoKy = bao(service.sanPhamTheoKy);             // BC-02b
exports.theoDanhMuc = bao(service.doanhThuTheoDanhMuc);        // BC-03
exports.theoPhuongThuc = bao(service.theoPhuongThuc);          // BC-04
exports.chiPhiVsDoanhThu = bao(service.chiPhiVsDoanhThu);      // BC-05
exports.theoNhanVien = bao(service.theoNhanVien);              // BC-06

// Xuất Excel: trả file nhị phân (không phải { ok, data }). Tên file chỉ dùng ký tự ASCII.
exports.xuatPdf = async (req, res) => {
  const q = req.du_lieu.query;
  const buf = await service.xuatPdf(q);
  const ten = `bao-cao_${q.tu_ngay || 'dau'}_${q.den_ngay || 'nay'}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${ten}"`);
  res.setHeader('Content-Length', buf.length);
  res.end(buf);
};
exports.xuatExcel = async (req, res) => {
  const q = req.du_lieu.query;
  const buf = await service.xuatExcel(q);
  const ten = `bao-cao_${q.tu_ngay || 'dau'}_${q.den_ngay || 'nay'}.xlsx`;
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${ten}"`);
  res.setHeader('Content-Length', buf.length);
  res.end(buf);
};

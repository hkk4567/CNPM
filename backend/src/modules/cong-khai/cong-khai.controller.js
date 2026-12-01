// cong-khai – controller.
const service = require('./cong-khai.service');
const { ok, danhSach } = require('../../utils/phan-hoi');
const { layPhanTrang } = require('../../utils/phan-trang');

exports.menu = async (req, res) => ok(res, await service.layMenu());
exports.dangKy = async (req, res) => ok(res, await service.dangKy(req.du_lieu.body), 201);
exports.dangNhap = async (req, res) => ok(res, await service.dangNhap(req.du_lieu.body));
exports.doiMatKhau = async (req, res) => ok(res, await service.doiMatKhau(req.khach_hang, req.du_lieu.body));
exports.toi = async (req, res) => ok(res, req.khach_hang);
exports.xemTruoc = async (req, res) => ok(res, await service.xemTruoc(req.khach_hang, req.du_lieu.body));
exports.datHang = async (req, res) => ok(res, await service.datHang(req.khach_hang, req.du_lieu.body), 201);

exports.danhSachSanPham = async (req, res) => {
  const kq = await service.timSanPham(req.du_lieu.query);
  danhSach(res, kq.rows, kq.tong, kq.phan_trang, { danh_muc: kq.danh_muc, khoang_gia: kq.khoang_gia });
};
exports.chiTietSanPham = async (req, res) => ok(res, await service.chiTietSanPham(req.du_lieu.params.ma));
exports.danhSachDon = async (req, res) => {
  const pt = layPhanTrang(req.du_lieu.query, 10, 30);
  const kq = await service.danhSachDon(req.khach_hang, req.du_lieu.query, pt);
  danhSach(res, kq.rows, kq.tong, pt);
};
exports.chiTietDon = async (req, res) => ok(res, await service.chiTietDon(req.khach_hang, req.du_lieu.params.ma));

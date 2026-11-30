// cong-khai – controller.
const service = require('./cong-khai.service');
const { ok } = require('../../utils/phan-hoi');

exports.menu = async (req, res) => ok(res, await service.layMenu());
exports.dangKy = async (req, res) => ok(res, await service.dangKy(req.du_lieu.body), 201);
exports.dangNhap = async (req, res) => ok(res, await service.dangNhap(req.du_lieu.body));
exports.doiMatKhau = async (req, res) => ok(res, await service.doiMatKhau(req.khach_hang, req.du_lieu.body));
exports.toi = async (req, res) => ok(res, req.khach_hang);
exports.xemTruoc = async (req, res) => ok(res, await service.xemTruoc(req.khach_hang, req.du_lieu.body));
exports.datHang = async (req, res) => ok(res, await service.datHang(req.khach_hang, req.du_lieu.body), 201);

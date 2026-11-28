// uu-dai-hoa-don – controller: nhận req, gọi service, trả phản hồi. Cùng hình dạng cho khuyến mãi hóa đơn và voucher.
const service = require('./uu-dai.service');
const { ok, danhSach } = require('../../utils/phan-hoi');
const { layPhanTrang } = require('../../utils/phan-trang');

const taoController = dv => ({
  tao: async (req, res) => ok(res, await dv.tao(req.du_lieu.body), 201),
  sua: async (req, res) => ok(res, await dv.sua(req.du_lieu.params.ma, req.du_lieu.body)),
  xoa: async (req, res) => ok(res, await dv.xoa(req.du_lieu.params.ma)),
  chiTiet: async (req, res) => ok(res, await dv.chiTiet(req.du_lieu.params.ma)),
  danhSach: async (req, res) => {
    const pt = layPhanTrang(req.du_lieu.query);
    const { rows, tong } = await dv.danhSach(req.du_lieu.query, pt);
    danhSach(res, rows, tong, pt);
  },
});

module.exports = { khuyenMaiHoaDon: taoController(service.khuyenMaiHoaDon), voucher: taoController(service.voucher) };

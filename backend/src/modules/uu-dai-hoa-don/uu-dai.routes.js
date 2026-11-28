// uu-dai-hoa-don – routes. Gắn dưới /api/khuyen-mai-hoa-don và /api/voucher. Chỉ admin + quản lý (nhân viên 403);
// nhân viên chỉ NHẬP voucher cho order qua POST /api/hoa-don/:ma/voucher (module hoa-don).
const express = require('express');
const validate = require('../../middlewares/validate');
const xacThuc = require('../../middlewares/xac-thuc');
const { choPhep, QUYEN } = require('../../middlewares/phan-quyen');
const controller = require('./uu-dai.controller');
const schema = require('./uu-dai.schema');

function taoRouter(c, { tao, sua }) {
  const router = express.Router();
  router.use(xacThuc, choPhep(QUYEN.ADMIN, QUYEN.QUAN_LY));
  router.post('/', validate({ body: tao }), c.tao);
  router.get('/', validate({ query: schema.danhSachQuery }), c.danhSach);
  router.get('/:ma', validate({ params: schema.ma }), c.chiTiet);
  router.patch('/:ma', validate({ params: schema.ma, body: sua }), c.sua);
  router.delete('/:ma', validate({ params: schema.ma }), c.xoa);
  return router;
}

module.exports = {
  khuyenMaiHoaDon: taoRouter(controller.khuyenMaiHoaDon, { tao: schema.taoKhuyenMaiHoaDon, sua: schema.suaKhuyenMaiHoaDon }),
  voucher: taoRouter(controller.voucher, { tao: schema.taoVoucher, sua: schema.suaVoucher }),
};

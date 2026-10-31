// he-thong – controller: nhận req, gọi service, trả phản hồi.
const service = require('./he-thong.service');
const { ok } = require('../../utils/phan-hoi');
const phienBan = require('../../utils/phien-ban');

// HT-01: frontend gọi để biết trang/tab nào đang không khả dụng. Kèm `phien_ban` ({ may_chu, nhom: { <nhom>: <số lần ghi> } }): lấy từ bộ nhớ,
// không tốn truy vấn CSDL; frontend so với lần trước để biết nhóm dữ liệu nào đã đổi (kể cả do app mobile) và làm cũ cache đúng chỗ.
async function trangAn(req, res) {
  res.set('Cache-Control', 'no-store');
  ok(res, { trang_an: service.layTrangAn(), phien_ban: phienBan.doc() });
}

module.exports = { trangAn };

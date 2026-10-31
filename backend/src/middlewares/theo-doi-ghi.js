// Gắn dưới /api trước các routes. Với mỗi yêu cầu GHI (không phải GET/HEAD/OPTIONS) thuộc một nhóm dữ liệu: ngay trước khi phản hồi được gửi đi,
// nếu mã trạng thái < 400 thì tăng bộ đếm của nhóm (utils/phien-ban.js) và đưa giá trị mới vào header X-Phien-Ban: "<may_chu>;<nhom>;<so>".
// Vì sao ở writeHead chứ không ở sự kiện 'finish': header chỉ đặt được trước khi gửi; và lúc này giao dịch của handler đã commit xong
// (handler chỉ trả phản hồi sau khi service hoàn tất), nên khi web thấy bộ đếm tăng thì dữ liệu mới đã đọc được.
// Header cho CHÍNH client vừa ghi biết "lần tăng này là của tôi" (số mới = số cũ + 1) để không tải lại lần thứ hai (xem frontend/src/api/dong-bo.js).
const phienBan = require('../utils/phien-ban');

const KHONG_GHI = new Set(['GET', 'HEAD', 'OPTIONS']);

function theoDoiGhi(req, res, next) {
  if (KHONG_GHI.has(req.method)) return next();
  const nhom = phienBan.nhomTuDuongDan(req.path);
  if (!nhom) return next();
  const writeHeadGoc = res.writeHead;
  res.writeHead = function (...args) {
    res.writeHead = writeHeadGoc;                 // chỉ làm một lần dù writeHead bị gọi lại
    if (res.statusCode < 400 && !res.headersSent) {
      const n = phienBan.tang(nhom);
      res.setHeader('X-Phien-Ban', `${phienBan.doc().may_chu};${nhom};${n}`);
    }
    return writeHeadGoc.apply(this, args);
  };
  next();
}

module.exports = theoDoiGhi;

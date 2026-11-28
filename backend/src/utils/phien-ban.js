// "Phiên bản dữ liệu" trong bộ nhớ của tiến trình backend: mỗi nhóm dữ liệu có một bộ đếm tăng 1 sau MỖI lần ghi thành công (POST/PATCH/PUT/DELETE
// trả 2xx), kể cả khi ghi đến từ app mobile (app gọi cùng backend này). Web hỏi bộ đếm (kèm trong HT-01 /he-thong/trang-an, KHÔNG tốn truy vấn CSDL
// riêng) để biết dữ liệu nào đã đổi và chỉ tải lại phần đó, thay vì phải đoán bằng thời gian hết hạn.
//
// GIỚI HẠN (cố ý đơn giản): chỉ đúng khi backend chạy MỘT tiến trình (XAMPP + `node src/server.js`). Chạy nhiều tiến trình (cluster/pm2) hoặc sửa thẳng
// CSDL bằng tay thì bộ đếm không thấy -> web vẫn có TTL làm lưới an toàn. Khởi động lại backend đổi `may_chu` nên web coi mọi nhóm là đã đổi.
const crypto = require('crypto');

// Nhóm = phần đầu của đường dẫn dưới /api. Khi thêm module ghi dữ liệu mới: thêm vào đây VÀ vào NHOM_MAY_CHU của frontend/src/api/nhan-cache.js.
const TIEN_TO = {
  '/hoa-don': 'hoa-don',
  '/kho': 'kho',
  '/san-pham': 'san-pham',
  '/danh-muc': 'san-pham',
  '/nhan-su': 'nhan-su',
  '/khuyen-mai': 'khuyen-mai',
  '/khuyen-mai-hoa-don': 'khuyen-mai',   // ưu đãi cấp hóa đơn dùng chung nhóm với khuyến mãi theo sản phẩm
  '/voucher': 'khuyen-mai',
  '/khach-hang': 'khach-hang',
};
const NHOM = [...new Set(Object.values(TIEN_TO))];

const taoMayChu = () => crypto.randomBytes(6).toString('hex');
let mayChu = taoMayChu();
const dem = Object.fromEntries(NHOM.map(n => [n, 0]));

// Đường dẫn tương đối dưới /api (vd "/kho/nguyen-lieu/3") -> tên nhóm, hoặc null nếu không thuộc nhóm nào (auth, bao-cao, he-thong...).
function nhomTuDuongDan(duongDan) {
  const m = /^\/[^/?#]+/.exec(duongDan || '');
  return m ? TIEN_TO[m[0]] ?? null : null;
}

function tang(nhom) {
  if (!(nhom in dem)) throw new Error(`Nhóm dữ liệu không có: ${nhom}`);
  return ++dem[nhom];
}

const doc = () => ({ may_chu: mayChu, nhom: { ...dem } });

// Chỉ dùng trong test.
function datLai() { mayChu = taoMayChu(); for (const n of NHOM) dem[n] = 0; }

module.exports = { NHOM, TIEN_TO, nhomTuDuongDan, tang, doc, datLai };

// uu-dai-hoa-don – truy vấn CSDL cho KhuyenMaiHoaDon và Voucher. Hai bảng gần như giống nhau nên dùng chung hàm, khác nhau ở cấu hình `cfg`.
const pool = require('../../config/db');
const { mauLike, khongD } = require('../../utils/tim-kiem');   // tìm không phân biệt dấu VÀ đ/d

const KHUYEN_MAI = { bang: 'KhuyenMaiHoaDon', khoa: 'ma_km_hoa_don', ten: 'ten_khuyen_mai', cot: ['ten_khuyen_mai', 'loai_giam', 'gia_tri_giam', 'don_toi_thieu', 'giam_toi_da', 'ngay_bat_dau', 'ngay_ket_thuc'] };
const VOUCHER = { bang: 'Voucher', khoa: 'ma_voucher', ten: 'ten_voucher', cot: ['ma_code', 'ten_voucher', 'loai_giam', 'gia_tri_giam', 'don_toi_thieu', 'giam_toi_da', 'ngay_bat_dau', 'ngay_ket_thuc', 'so_luot_toi_da', 'moi_khach_toi_da', 'chu_ky_ngay'] };

// so_luot_dung / tong_da_giam chỉ tính hóa đơn ĐÃ THANH TOÁN (đọc từ bản lưu HoaDonDaThanhToan)
const cotXem = cfg => {
  const cotGiam = cfg === VOUCHER ? 'giam_gia_voucher' : 'giam_gia_hoa_don';
  return `t.${cfg.khoa} AS ma, ${cfg.cot.map(c => `t.${c}`).join(', ')},
  CASE WHEN NOW() < t.ngay_bat_dau THEN 'sap_dien_ra' WHEN NOW() > t.ngay_ket_thuc THEN 'het_han' ELSE 'dang_chay' END AS trang_thai,
  (SELECT COUNT(*) FROM HoaDonDaThanhToan p WHERE p.${cfg.khoa} = t.${cfg.khoa}) AS so_luot_dung,
  (SELECT COALESCE(SUM(p.${cotGiam}), 0) FROM HoaDonDaThanhToan p WHERE p.${cfg.khoa} = t.${cfg.khoa}) AS tong_da_giam`;
};

async function tao(cfg, d, conn = pool) {
  const [r] = await conn.query(`INSERT INTO ${cfg.bang} (${cfg.cot.join(', ')}) VALUES (${cfg.cot.map(() => '?').join(', ')})`, cfg.cot.map(c => d[c] ?? null));
  return r.insertId;
}

// Khóa dòng đến hết transaction (sửa/xóa cùng lúc chạy nối tiếp)
async function khoa(cfg, ma, conn) {
  const [rows] = await conn.query(`SELECT ${cfg.khoa} AS ma, ${cfg.cot.join(', ')} FROM ${cfg.bang} WHERE ${cfg.khoa} = ? FOR UPDATE`, [ma]);
  return rows[0] || null;
}

async function sua(cfg, ma, d, conn) {
  const cot = cfg.cot.filter(c => d[c] !== undefined && c !== 'ma_code');
  await conn.query(`UPDATE ${cfg.bang} SET ${cot.map(c => `${c} = ?`).join(', ')} WHERE ${cfg.khoa} = ?`, [...cot.map(c => d[c]), ma]);
}

async function xoa(cfg, ma, conn) { await conn.query(`DELETE FROM ${cfg.bang} WHERE ${cfg.khoa} = ?`, [ma]); }

// Đã được dùng = có hóa đơn (kể cả order đang mở/đã hủy với voucher) hoặc bản lưu thanh toán tham chiếu tới
async function daDuocDung(cfg, ma, conn) {
  const [rows] = await conn.query(cfg === VOUCHER
    ? 'SELECT 1 FROM HoaDon WHERE ma_voucher = ? UNION SELECT 1 FROM HoaDonDaThanhToan WHERE ma_voucher = ? LIMIT 1'
    : 'SELECT 1 FROM HoaDonDaThanhToan WHERE ma_km_hoa_don = ? LIMIT 1', cfg === VOUCHER ? [ma, ma] : [ma]);
  return rows.length > 0;
}

async function tim(cfg, ma, conn = pool) {
  const [rows] = await conn.query(`SELECT ${cotXem(cfg)} FROM ${cfg.bang} t WHERE t.${cfg.khoa} = ?`, [ma]);
  return rows[0] || null;
}

const DIEU_KIEN_TRANG_THAI = {
  sap_dien_ra: 't.ngay_bat_dau > NOW()',
  dang_chay: 't.ngay_bat_dau <= NOW() AND t.ngay_ket_thuc >= NOW()',
  het_han: 't.ngay_ket_thuc < NOW()',
};
const TOAN_TU = { gt: '>', lt: '<', gte: '>=', lte: '<=', eq: '=' }; // danh sách trắng: chỉ các ký tự này được nối vào câu SQL
const SO_LUOT_SQL = cfg => `(SELECT COUNT(*) FROM HoaDonDaThanhToan p WHERE p.${cfg.khoa} = t.${cfg.khoa})`;

// Tìm nâng cao: mọi điều kiện kết hợp bằng VÀ. Tên cột/toán tử lấy từ danh sách trắng, giá trị người dùng luôn đi qua tham số.
function dieuKienLoc(cfg, f) {
  const dk = []; const tham = [];
  if (f.trang_thai) dk.push(DIEU_KIEN_TRANG_THAI[f.trang_thai]);
  if (f.q) {
    const cot = cfg === VOUCHER ? [`t.ma_code`, `t.ten_voucher`] : [`t.ten_khuyen_mai`];
    dk.push(`(${cot.map(c => `${khongD(c)} LIKE ?`).join(' OR ')})`); cot.forEach(() => tham.push(mauLike(f.q)));
  }
  if (f.loai_giam) { dk.push('t.loai_giam = ?'); tham.push(f.loai_giam); }
  if (f.gia_tri_giam_toan_tu) { dk.push(`t.gia_tri_giam ${TOAN_TU[f.gia_tri_giam_toan_tu]} ?`); tham.push(f.gia_tri_giam); }
  if (f.don_toi_thieu_toan_tu) { dk.push(`t.don_toi_thieu ${TOAN_TU[f.don_toi_thieu_toan_tu]} ?`); tham.push(f.don_toi_thieu); }
  if (f.so_luot_dung_toan_tu) { dk.push(`${SO_LUOT_SQL(cfg)} ${TOAN_TU[f.so_luot_dung_toan_tu]} ?`); tham.push(f.so_luot_dung); }
  // giao với [hieu_luc_tu 00:00, hieu_luc_den hết ngày]: bắt đầu trước hết ngày "đến" và kết thúc sau 00:00 ngày "từ"
  if (f.hieu_luc_tu) { dk.push('t.ngay_ket_thuc >= ?'); tham.push(`${f.hieu_luc_tu} 00:00:00`); }
  if (f.hieu_luc_den) { dk.push('t.ngay_bat_dau < DATE_ADD(?, INTERVAL 1 DAY)'); tham.push(f.hieu_luc_den); }
  if (cfg === VOUCHER && f.gioi_han) {
    dk.push({ khach: 't.moi_khach_toi_da IS NOT NULL', tong: 't.so_luot_toi_da IS NOT NULL', khong: 't.moi_khach_toi_da IS NULL AND t.so_luot_toi_da IS NULL' }[f.gioi_han]);
  }
  return { where: dk.length ? `WHERE ${dk.join(' AND ')}` : '', tham };
}

async function danhSach(cfg, filter, { limit, offset }, conn = pool) {
  const { where, tham } = dieuKienLoc(cfg, filter);
  const [rows] = await conn.query(`SELECT ${cotXem(cfg)} FROM ${cfg.bang} t ${where} ORDER BY t.ngay_ket_thuc DESC, t.${cfg.khoa} DESC LIMIT ? OFFSET ?`, [...tham, limit, offset]);
  const [[{ tong }]] = await conn.query(`SELECT COUNT(*) AS tong FROM ${cfg.bang} t ${where}`, tham);
  return { rows, tong };
}

// Khuyến mãi hóa đơn đang hiệu lực lúc này (đủ điều kiện đơn tối thiểu sẽ lọc ở service)
async function khuyenMaiDangHieuLuc(conn = pool) {
  const [rows] = await conn.query(
    `SELECT ma_km_hoa_don AS ma, ten_khuyen_mai AS ten, loai_giam, gia_tri_giam, don_toi_thieu, giam_toi_da
     FROM KhuyenMaiHoaDon WHERE ngay_bat_dau <= NOW() AND ngay_ket_thuc >= NOW() ORDER BY ma_km_hoa_don`);
  return rows;
}

async function timVoucherTheoCode(maCode, conn = pool) {
  const [rows] = await conn.query(
    `SELECT ma_voucher AS ma, ma_code, ten_voucher AS ten, loai_giam, gia_tri_giam, don_toi_thieu, giam_toi_da, ngay_bat_dau, ngay_ket_thuc, so_luot_toi_da, moi_khach_toi_da, chu_ky_ngay,
            (ngay_bat_dau <= NOW() AND ngay_ket_thuc >= NOW()) AS dang_hieu_luc, (NOW() < ngay_bat_dau) AS chua_bat_dau
     FROM Voucher WHERE ma_code = ?`, [maCode]);
  return rows[0] || null;
}

async function timVoucherTheoMa(ma, conn = pool, khoa = false) {
  const [rows] = await conn.query(
    `SELECT ma_voucher AS ma, ma_code, ten_voucher AS ten, loai_giam, gia_tri_giam, don_toi_thieu, giam_toi_da, ngay_bat_dau, ngay_ket_thuc, so_luot_toi_da, moi_khach_toi_da, chu_ky_ngay,
            (ngay_bat_dau <= NOW() AND ngay_ket_thuc >= NOW()) AS dang_hieu_luc, (NOW() < ngay_bat_dau) AS chua_bat_dau
     FROM Voucher WHERE ma_voucher = ?${khoa ? ' FOR UPDATE' : ''}`, [ma]);
  return rows[0] || null;
}

// Số lượt voucher đã dùng (chỉ hóa đơn ĐÃ THANH TOÁN): tong = mọi khách; khach = của maKhach trong khoảng tính (chu_ky_ngay ngày gần nhất,
// hoặc từ ngay_bat_dau của voucher nếu chu_ky_ngay NULL). Order đang mở chưa giữ chỗ; thanh toán khóa dòng Voucher rồi đếm lại bằng khóa-đọc (khoa = true, LOCK IN SHARE MODE) để thấy cả thanh toán vừa commit mà snapshot REPEATABLE READ của giao dịch này chưa thấy.
async function demLuotDung(v, maKhach, conn = pool, khoa = false) {
  const [[r]] = await conn.query(
    `SELECT COUNT(*) AS tong,
            COALESCE(SUM(p.ma_khach_hang <=> ? AND ? IS NOT NULL AND p.thoi_gian_thanh_toan >= IF(? IS NULL, ?, NOW() - INTERVAL ? DAY)), 0) AS khach
     FROM HoaDonDaThanhToan p WHERE p.ma_voucher = ?${khoa ? ' LOCK IN SHARE MODE' : ''}`,
    [maKhach, maKhach, v.chu_ky_ngay, v.ngay_bat_dau, v.chu_ky_ngay ?? 0, v.ma]);
  return { tong: Number(r.tong), khach: Number(r.khach) };
}

module.exports = { demLuotDung, KHUYEN_MAI, VOUCHER, tao, khoa, sua, xoa, daDuocDung, tim, danhSach, khuyenMaiDangHieuLuc, timVoucherTheoCode, timVoucherTheoMa };

// hoa-don – truy vấn CSDL (HoaDon, ChiTietHoaDon). Hàm nhận `conn` (mặc định pool) để dùng trong transaction.
const pool = require('../../config/db');
const { dieuKienNgay } = require('../../utils/loc-ngay');

async function homNay(conn = pool) {
  const [rows] = await conn.query("SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS d");
  return rows[0].d;
}

// Số thứ tự kế tiếp trong NGÀY (reset mỗi ngày). Phải gọi trong transaction đang giữ khóa 'so_thu_tu_hoa_don'.
async function soThuTuTiepTheo(conn) {
  const [rows] = await conn.query(
    `SELECT COALESCE(MAX(so_thu_tu), 0) + 1 AS n FROM HoaDon
     WHERE thoi_gian_tao >= CURDATE() AND thoi_gian_tao < CURDATE() + INTERVAL 1 DAY`);
  return Number(rows[0].n);
}

async function taoHoaDon({ ma_khach_hang, ma_nhan_vien, so_thu_tu, nguon = 'quay' }, conn = pool) {
  const [r] = await conn.query(
    'INSERT INTO HoaDon (ma_khach_hang, ma_nhan_vien, so_thu_tu, nguon) VALUES (?, ?, ?, ?)',
    [ma_khach_hang ?? null, ma_nhan_vien, so_thu_tu, nguon]);
  return r.insertId;
}

// Ghi từng dòng một và trả mã chi tiết theo đúng thứ tự (cần để gắn khuyến mãi từng dòng; không dựa vào việc mã tự tăng liên tiếp)
async function themChiTiet(maHoaDon, dongs, conn = pool) {
  const ids = [];
  for (const d of dongs) {
    const [r] = await conn.query(
      'INSERT INTO ChiTietHoaDon (ma_hoa_don, ma_san_pham, so_luong, don_gia, giam_gia, ghi_chu) VALUES (?, ?, ?, ?, ?, ?)',
      [maHoaDon, d.ma_san_pham, d.so_luong, d.don_gia, d.giam_gia ?? 0, d.ghi_chu || null]);
    ids.push(r.insertId);
  }
  return ids;
}

// rows = [[ma_chi_tiet, ma_khuyen_mai, muc_giam_moi_ly], ...]
async function themKhuyenMaiDong(rows, conn = pool) {
  if (!rows.length) return;
  await conn.query('INSERT INTO ChiTietHoaDonKhuyenMai (ma_chi_tiet, ma_khuyen_mai, muc_giam_moi_ly) VALUES ?', [rows]);
}

// Tổng mức giảm MỖI LY của một dòng theo các mã đã chụp; null nếu dòng không có mã nào (dùng để tính lại giam_gia khi đổi số lượng)
async function tongGiamMoiLy(maChiTiet, conn = pool) {
  const [rows] = await conn.query('SELECT SUM(muc_giam_moi_ly) AS tong, COUNT(*) AS n FROM ChiTietHoaDonKhuyenMai WHERE ma_chi_tiet = ?', [maChiTiet]);
  return Number(rows[0].n) === 0 ? null : Number(rows[0].tong);
}

async function layHoaDon(ma, conn = pool) {
  const [hd] = await conn.query(
    `SELECT hd.ma_hoa_don, hd.so_thu_tu, hd.thoi_gian_tao, hd.trang_thai, hd.phuong_thuc_thanh_toan, hd.tong_tien,
            hd.ma_khach_hang, kh.ten_khach_hang, kh.so_dien_thoai AS so_dien_thoai_khach, hd.ma_nhan_vien, nv.ho_ten AS ten_nhan_vien,
            hd.nguon, hd.ma_nhan_vien_phuc_vu, pv.ho_ten AS ten_nhan_vien_phuc_vu, hd.thoi_gian_phuc_vu,
            hd.ma_voucher, vc.ma_code AS ma_code_voucher, vc.ten_voucher,
            p.giam_gia_hoa_don AS da_chot_giam_hoa_don, p.giam_gia_voucher AS da_chot_giam_voucher, p.ma_km_hoa_don, km.ten_khuyen_mai AS ten_km_hoa_don
     FROM HoaDon hd
     JOIN NhanVien nv ON nv.ma_nhan_vien = hd.ma_nhan_vien
     LEFT JOIN NhanVien pv ON pv.ma_nhan_vien = hd.ma_nhan_vien_phuc_vu
     LEFT JOIN KhachHang kh ON kh.ma_khach_hang = hd.ma_khach_hang
     LEFT JOIN Voucher vc ON vc.ma_voucher = hd.ma_voucher
     LEFT JOIN HoaDonDaThanhToan p ON p.ma_hoa_don = hd.ma_hoa_don
     LEFT JOIN KhuyenMaiHoaDon km ON km.ma_km_hoa_don = p.ma_km_hoa_don
     WHERE hd.ma_hoa_don = ?`, [ma]);
  if (!hd[0]) return null;
  const [chiTiet] = await conn.query(
    `SELECT c.ma_chi_tiet, c.ma_san_pham, sp.ten_san_pham, c.so_luong, c.don_gia, c.giam_gia, c.ghi_chu,
            c.so_luong * c.don_gia - c.giam_gia AS thanh_tien
     FROM ChiTietHoaDon c JOIN SanPham sp ON sp.ma_san_pham = c.ma_san_pham
     WHERE c.ma_hoa_don = ? ORDER BY c.ma_chi_tiet`, [ma]);
  // Khuyến mãi đã áp từng dòng (snapshot) + mức giảm mỗi ly
  const theoDong = new Map(chiTiet.map(c => [c.ma_chi_tiet, []]));
  if (chiTiet.length) {
    const [kms] = await conn.query(
      `SELECT x.ma_chi_tiet, x.ma_khuyen_mai, km.ten_khuyen_mai, x.muc_giam_moi_ly
       FROM ChiTietHoaDonKhuyenMai x JOIN KhuyenMai km ON km.ma_khuyen_mai = x.ma_khuyen_mai
       WHERE x.ma_chi_tiet IN (?) ORDER BY x.ma_chi_tiet, x.ma_khuyen_mai`, [chiTiet.map(c => c.ma_chi_tiet)]);
    for (const k of kms) theoDong.get(k.ma_chi_tiet).push({ ma_khuyen_mai: k.ma_khuyen_mai, ten_khuyen_mai: k.ten_khuyen_mai, muc_giam_moi_ly: k.muc_giam_moi_ly });
  }
  return { ...hd[0], chi_tiet: chiTiet.map(c => ({ ...c, khuyen_mai: theoDong.get(c.ma_chi_tiet) })) };
}

// POS-10. tong_tien: hóa đơn đã thanh toán lấy số đã chốt; còn lại là tạm tính từ các dòng.
// Có tu_ngay/den_ngay (khoảng ngày, web quản lý): sắp MỚI NHẤT TRƯỚC và trả thêm tong_hop (tính trên TOÀN BỘ kết quả lọc, không chỉ trang hiện tại).
// Không có: giữ nguyên hành vi cũ (một ngày, mặc định hôm nay, sắp so_thu_tu tăng dần) cho app điện thoại.
const TOAN_TU = { gt: '>', lt: '<', gte: '>=', lte: '<=' }; // danh sách trắng: chỉ các ký tự này được nối vào câu SQL

// ket_hop: 'and' (mặc định) = hóa đơn phải khớp MỌI tiêu chí; 'or' = khớp BẤT KỲ tiêu chí nào trong (trạng thái, nhân viên, tổng tiền).
// Khoảng ngày/ngày luôn là phạm vi bắt buộc (AND) ở cả hai chế độ; chỉ các tiêu chí tìm kiếm mới đổi theo ket_hop.
async function danhSach({ ngay, tu_ngay, den_ngay, trang_thai, ma_nhan_vien, toan_tu, so_tien, ket_hop }, { limit, offset }, conn = pool) {
  const dk = [];
  const tham = [];
  const theoKhoang = Boolean(tu_ngay || den_ngay);
  if (theoKhoang) {
    const k = dieuKienNgay('hd.thoi_gian_tao', { tu_ngay, den_ngay });
    dk.push(...k.dk); tham.push(...k.tham);
  } else if (ngay) {
    dk.push('hd.thoi_gian_tao >= ? AND hd.thoi_gian_tao < ? + INTERVAL 1 DAY');
    tham.push(ngay, ngay);
  } else {
    dk.push('hd.thoi_gian_tao >= CURDATE() AND hd.thoi_gian_tao < CURDATE() + INTERVAL 1 DAY');
  }
  const tieuChi = []; const thamTieuChi = [];
  if (trang_thai) { tieuChi.push('hd.trang_thai = ?'); thamTieuChi.push(trang_thai); }
  if (ma_nhan_vien) { tieuChi.push('hd.ma_nhan_vien = ?'); thamTieuChi.push(ma_nhan_vien); }
  if (toan_tu) { tieuChi.push(`hd.tong_tien ${TOAN_TU[toan_tu]} ?`); thamTieuChi.push(so_tien); } // tìm nâng cao theo tổng tiền
  if (tieuChi.length) {
    // 'or' chỉ có nghĩa khi có từ 2 tiêu chí; luôn bọc ngoặc để OR không "nuốt" điều kiện ngày
    dk.push(ket_hop === 'or' ? `(${tieuChi.join(' OR ')})` : tieuChi.join(' AND '));
    tham.push(...thamTieuChi);
  }
  const where = `WHERE ${dk.join(' AND ')}`;

  const [rows] = await conn.query(
    `SELECT hd.ma_hoa_don, hd.so_thu_tu, hd.thoi_gian_tao, hd.trang_thai, hd.phuong_thuc_thanh_toan,
            hd.ma_khach_hang, kh.ten_khach_hang, hd.ma_nhan_vien, nv.ho_ten AS ten_nhan_vien,
            hd.nguon, hd.ma_nhan_vien_phuc_vu,
            COALESCE(t.so_mon, 0) AS so_mon,
            IF(hd.trang_thai = 'da_thanh_toan', hd.tong_tien, COALESCE(t.tam_tinh, 0)) AS tong_tien
     FROM HoaDon hd
     JOIN NhanVien nv ON nv.ma_nhan_vien = hd.ma_nhan_vien
     LEFT JOIN KhachHang kh ON kh.ma_khach_hang = hd.ma_khach_hang
     LEFT JOIN (
       SELECT ma_hoa_don, SUM(so_luong) AS so_mon, SUM(so_luong * don_gia - giam_gia) AS tam_tinh
       FROM ChiTietHoaDon GROUP BY ma_hoa_don
     ) t ON t.ma_hoa_don = hd.ma_hoa_don
     ${where}
     ORDER BY ${theoKhoang ? 'hd.thoi_gian_tao DESC, hd.ma_hoa_don DESC' : 'hd.so_thu_tu, hd.ma_hoa_don'} LIMIT ? OFFSET ?`, [...tham, limit, offset]);
  const [dem] = await conn.query(`SELECT COUNT(*) AS n FROM HoaDon hd ${where}`, tham);
  let tong_hop;
  if (theoKhoang) {
    const [[t]] = await conn.query(
      `SELECT COALESCE(SUM(hd.trang_thai = 'da_thanh_toan'), 0) AS so_da_thanh_toan,
              COALESCE(SUM(IF(hd.trang_thai = 'da_thanh_toan', hd.tong_tien, 0)), 0) AS doanh_thu,
              COALESCE(SUM(hd.trang_thai IN ('dang_pha_che', 'da_phuc_vu')), 0) AS dang_xu_ly,
              COALESCE(SUM(hd.trang_thai = 'huy'), 0) AS da_huy
       FROM HoaDon hd ${where}`, tham);
    tong_hop = { so_hoa_don: dem[0].n, so_da_thanh_toan: Number(t.so_da_thanh_toan), doanh_thu: Number(t.doanh_thu), dang_xu_ly: Number(t.dang_xu_ly), da_huy: Number(t.da_huy) };
  }
  return { rows, tong: dem[0].n, tong_hop };
}

// ---------- Chỉnh sửa order (POS-03/04/05/07/09) ----------
// Khóa dòng hóa đơn đến hết transaction: các thao tác sửa/thanh toán trên CÙNG hóa đơn chạy nối tiếp nhau.
async function khoaHoaDon(ma, conn) {
  const [rows] = await conn.query('SELECT ma_hoa_don, trang_thai, ma_voucher, ma_khach_hang, nguon, ma_nhan_vien_phuc_vu FROM HoaDon WHERE ma_hoa_don = ? FOR UPDATE', [ma]);
  return rows[0] || null;
}

async function layDongCuaHoaDon(ma, conn = pool) {
  const [rows] = await conn.query(
    'SELECT ma_chi_tiet, ma_san_pham, so_luong, don_gia, giam_gia FROM ChiTietHoaDon WHERE ma_hoa_don = ? ORDER BY ma_chi_tiet', [ma]);
  return rows;
}

async function timDong(maChiTiet, maHoaDon, conn = pool) {
  const [rows] = await conn.query(
    'SELECT ma_chi_tiet, ma_san_pham, so_luong, don_gia, giam_gia FROM ChiTietHoaDon WHERE ma_chi_tiet = ? AND ma_hoa_don = ?', [maChiTiet, maHoaDon]);
  return rows[0] || null;
}

const COT_SUA_DONG = ['so_luong', 'giam_gia', 'ghi_chu'];
async function suaDong(maChiTiet, truong, conn = pool) {
  const cot = COT_SUA_DONG.filter(c => truong[c] !== undefined);
  await conn.query(`UPDATE ChiTietHoaDon SET ${cot.map(c => `${c} = ?`).join(', ')} WHERE ma_chi_tiet = ?`, [...cot.map(c => truong[c]), maChiTiet]);
}

async function xoaDong(maChiTiet, conn = pool) {
  await conn.query('DELETE FROM ChiTietHoaDon WHERE ma_chi_tiet = ?', [maChiTiet]);
}

// POS-06: gán (hoặc đổi) khách của hóa đơn
async function ganKhach(ma, maKhach, conn = pool) {
  await conn.query('UPDATE HoaDon SET ma_khach_hang = ? WHERE ma_hoa_don = ?', [maKhach, ma]);
}

// Quay về đang pha chế (gọi thêm ly): order TẠI QUẦY xóa dấu "đã phục vụ" để lần phục vụ sau ghi lại đúng người/giờ.
// Order ONLINE thì GIỮ NGUYÊN nhân viên đã nhận (và giờ nhận): thêm món không làm đổi nhân viên, cũng không bắt nhận đơn lại.
async function doiTrangThai(ma, trangThai, conn = pool) {
  const xoaDau = trangThai === 'dang_pha_che'
    ? ", ma_nhan_vien_phuc_vu = IF(nguon = 'online', ma_nhan_vien_phuc_vu, NULL), thoi_gian_phuc_vu = IF(nguon = 'online', thoi_gian_phuc_vu, NULL)" : '';
  await conn.query(`UPDATE HoaDon SET trang_thai = ?${xoaDau} WHERE ma_hoa_don = ?`, [trangThai, ma]);
}

// Order ONLINE: người phục vụ được GẮN vào đơn (HoaDon.ma_nhan_vien đổi từ tài khoản ảo "Khách tự đặt (online)" sang nhân viên thật),
// nên hóa đơn/báo cáo doanh thu theo nhân viên (BC-06) tính cho người này. Order tại quầy giữ nguyên người tạo.
// "Phục vụ": chỉ đổi khi order còn đang pha chế (điều kiện nằm TRONG câu UPDATE: hai người bấm cùng lúc thì chỉ một người thành công).
// Trả số dòng đổi được (1 = thành công, 0 = đã có người phục vụ/đã đóng).
// Order online ĐÃ có người nhận (vừa thêm món nên quay về đang pha chế): bấm phục vụ lại chỉ đổi trạng thái, người nhận và giờ nhận giữ nguyên.
// Thứ tự cột trong SET quan trọng: MySQL gán từ trái sang phải nên các cột cần đọc giá trị CŨ của ma_nhan_vien_phuc_vu phải đứng trước nó.
async function danhDauPhucVu(ma, maNhanVien, conn = pool) {
  const [r] = await conn.query(
    `UPDATE HoaDon SET trang_thai = 'da_phuc_vu',
            ma_nhan_vien = IF(nguon = 'online' AND ma_nhan_vien_phuc_vu IS NULL AND ? IS NOT NULL, ?, ma_nhan_vien),
            thoi_gian_phuc_vu = IF(ma_nhan_vien_phuc_vu IS NULL, NOW(), thoi_gian_phuc_vu),
            ma_nhan_vien_phuc_vu = COALESCE(ma_nhan_vien_phuc_vu, ?)
     WHERE ma_hoa_don = ? AND trang_thai = 'dang_pha_che'`, [maNhanVien, maNhanVien, maNhanVien, ma]);
  return r.affectedRows;
}

// Order khách đặt online: mọi đơn ĐANG CHỜ (không giới hạn ngày, đơn cũ không bị bỏ sót) + đơn đã phục vụ HÔM NAY; cũ nhất trước.
// Đơn của MỘT khách (trang "Đơn hàng của tôi"): mới nhất trước. Chỉ trả mã + tổng số; chi tiết lấy bằng layHoaDon.
async function dsMaTheoKhach(maKhach, { trang_thai } = {}, { limit, offset }, conn = pool) {
  const dk = ['ma_khach_hang = ?'];
  const tham = [maKhach];
  if (trang_thai) { dk.push('trang_thai = ?'); tham.push(trang_thai); }
  const where = dk.join(' AND ');
  const [rows] = await conn.query(
    `SELECT ma_hoa_don FROM HoaDon WHERE ${where} ORDER BY thoi_gian_tao DESC, ma_hoa_don DESC LIMIT ? OFFSET ?`, [...tham, limit, offset]);
  const [dem] = await conn.query(`SELECT COUNT(*) AS n FROM HoaDon WHERE ${where}`, tham);
  return { ma: rows.map(r => r.ma_hoa_don), tong: dem[0].n };
}

async function dsMaOrderOnline(conn = pool) {
  const [rows] = await conn.query(
    `SELECT ma_hoa_don FROM HoaDon
     WHERE nguon = 'online' AND (trang_thai = 'dang_pha_che' OR (trang_thai = 'da_phuc_vu' AND thoi_gian_phuc_vu >= CURDATE()))
     ORDER BY FIELD(trang_thai, 'dang_pha_che', 'da_phuc_vu'), thoi_gian_tao, ma_hoa_don LIMIT 100`);
  return rows.map(r => r.ma_hoa_don);
}

// POS-08: chốt thanh toán. 
// uuDai = { giamHoaDon, giamVoucher, maKmHoaDon, maVoucher }: phần giảm cấp hóa đơn đã tính ở service (chụp vào HoaDonDaThanhToan)
async function chotThanhToan(ma, phuongThuc, tongTien, diemCong = 0, uuDai = {}, conn) {
  const [r] = await conn.query(
    `UPDATE HoaDon 
     SET trang_thai = 'da_thanh_toan', 
         phuong_thuc_thanh_toan = ?, 
         tong_tien = ?
     WHERE ma_hoa_don = ? AND trang_thai <> 'da_thanh_toan'`,
    [phuongThuc, tongTien, ma]
  );

  if (r.affectedRows > 0) {
    // Đọc KHÔNG khóa (SELECT thường) rồi INSERT ... VALUES. Không dùng INSERT ... SELECT vì nó đặt khóa chia sẻ (next-key) lên
    // các dòng/khoảng trống của HoaDon và ChiTietHoaDon -> deadlock khi có giao dịch khác chèn dòng vào hóa đơn lân cận.
    // An toàn vì hóa đơn này đã bị khóa ghi (khoaOrderDangMo) nên các dòng của nó không đổi được trong lúc ta ghi snapshot.
    const [[h]] = await conn.query(
      `SELECT h.ma_hoa_don, h.ma_khach_hang, h.ma_nhan_vien, h.so_thu_tu, h.thoi_gian_tao, h.tong_tien,
              (SELECT SUM(so_luong * don_gia) FROM ChiTietHoaDon WHERE ma_hoa_don = h.ma_hoa_don) AS tien_hang,
              (SELECT SUM(giam_gia) FROM ChiTietHoaDon WHERE ma_hoa_don = h.ma_hoa_don) AS giam
       FROM HoaDon h WHERE h.ma_hoa_don = ?`, [ma]);
    await conn.query(
      `INSERT INTO HoaDonDaThanhToan (
          ma_hoa_don, ma_khach_hang, ma_nhan_vien, so_thu_tu,
          thoi_gian_tao, phuong_thuc_thanh_toan, tong_tien_hang,
          tong_giam_gia, giam_gia_hoa_don, giam_gia_voucher, ma_km_hoa_don, ma_voucher, tong_tien, diem_cong
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [h.ma_hoa_don, h.ma_khach_hang, h.ma_nhan_vien, h.so_thu_tu, h.thoi_gian_tao, phuongThuc,
        h.tien_hang === null ? h.tong_tien : h.tien_hang, h.giam === null ? 0 : h.giam,
        uuDai.giamHoaDon ?? 0, uuDai.giamVoucher ?? 0, uuDai.maKmHoaDon ?? null, uuDai.maVoucher ?? null, h.tong_tien, diemCong]);
  }

  return r.affectedRows;
}

// POS-11: hóa đơn tạo trong ngày hôm nay (theo giờ CSDL)?
async function laHoaDonHomNay(ma, conn = pool) {
  const [rows] = await conn.query(
    `SELECT 1 AS co FROM HoaDon WHERE ma_hoa_don = ? AND thoi_gian_tao >= CURDATE() AND thoi_gian_tao < CURDATE() + INTERVAL 1 DAY`, [ma]);
  return rows.length > 0;
}

// Voucher của order đang mở (null = bỏ voucher)
// Số order CHƯA thanh toán/hủy của khách đang giữ voucher này (voucher chỉ tính lượt dùng khi thanh toán, nên cần đếm riêng để
// voucher "mỗi khách N lần" không bị giữ trên nhiều order cùng lúc).
async function demDonMoGiuVoucher(maKhach, maVoucher, conn = pool) {
  const [[r]] = await conn.query(
    "SELECT COUNT(*) AS n FROM HoaDon WHERE ma_khach_hang = ? AND ma_voucher = ? AND trang_thai IN ('dang_pha_che', 'da_phuc_vu')", [maKhach, maVoucher]);
  return Number(r.n);
}

async function datVoucher(ma, maVoucher, conn = pool) {
  await conn.query('UPDATE HoaDon SET ma_voucher = ? WHERE ma_hoa_don = ?', [maVoucher, ma]);
}

// Lúc thanh toán: ghi phần giảm cấp hóa đơn đã phân bổ vào từng dòng. phan = [[ma_chi_tiet, so_tien], ...]
async function datGiamGiaHoaDon(phan, conn) {
  for (const [maChiTiet, soTien] of phan) await conn.query('UPDATE ChiTietHoaDon SET giam_gia_hd = ? WHERE ma_chi_tiet = ?', [soTien, maChiTiet]);
}

module.exports = {
  datVoucher, demDonMoGiuVoucher, datGiamGiaHoaDon,
  chotThanhToan, laHoaDonHomNay,
  homNay, soThuTuTiepTheo, taoHoaDon, themChiTiet, layHoaDon, danhSach,
  themKhuyenMaiDong, tongGiamMoiLy, khoaHoaDon, layDongCuaHoaDon, timDong, suaDong, xoaDong, doiTrangThai, ganKhach, danhDauPhucVu, dsMaOrderOnline, dsMaTheoKhach,
};

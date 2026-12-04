// hoa-don – nghiệp vụ. POS-02: tạo order; POS-10: danh sách; POS-03/04/05: sửa dòng; POS-07: đổi trạng thái; POS-09: hủy.
// POS-08: thanh toán (chốt tiền + cộng điểm); POS-11: xem/in hóa đơn.
// Module khác chỉ gọi qua service: san-pham, khach-hang, kho.
//
// QUY TẮC KHO (người dùng chốt):
//  - Gọi món (tạo order / thêm món / tăng số lượng): TRỪ KHO NGAY, chỉ phần ly mới thêm. Thiếu nguyên liệu: 409, không trừ gì.
//  - Bỏ ly (xóa dòng / giảm số lượng / hủy order): ly CHƯA làm thì TRẢ nguyên liệu; ly ĐÃ làm thì nguyên liệu vẫn bị trừ.
//    Nhân viên chọn số ly đã làm bằng `da_lam` (mặc định 0 = chưa làm). Order đã phục vụ coi như làm xong hết: không trả gì.
//  - Thanh toán KHÔNG đụng kho (đã trừ từ lúc gọi). Không có nhật ký kho: chỉ cập nhật số tồn.
const repo = require('./hoa-don.repository');
const sanPhamService = require('../san-pham/san-pham.service');
const khachHangService = require('../khach-hang/khach-hang.service');
const khoService = require('../kho/kho.service');
const khuyenMaiService = require('../khuyen-mai/khuyen-mai.service');
const uuDaiService = require('../uu-dai-hoa-don/uu-dai.service');
const { loi } = require('../../utils/loi-nghiep-vu');
const { withTransaction } = require('../../utils/transaction');

const lamTronTien = n => Math.round(n * 100) / 100;
const KHOA_SO_THU_TU = 'so_thu_tu_hoa_don';

const DIEM_MOI_VND = 10000; // cứ 10.000đ của tổng tiền = 1 điểm (làm tròn xuống)

// tong_tien_tam_tinh luôn tính từ các dòng; tong_tien chỉ có giá trị (số đã chốt) sau khi thanh toán, trước đó là null.
function dinhDang(hoaDon) {
  const { tong_tien: daChot, ...phan } = hoaDon;
  const tongHang = hoaDon.chi_tiet.reduce((s, c) => s + c.so_luong * c.don_gia, 0);
  const tongGiam = hoaDon.chi_tiet.reduce((s, c) => s + c.giam_gia, 0);
  return {
    ...phan,
    tong_tien_hang: lamTronTien(tongHang),
    tong_giam_gia: lamTronTien(tongGiam),
    tong_tien_tam_tinh: lamTronTien(tongHang - tongGiam),
    tong_tien: hoaDon.trang_thai === 'da_thanh_toan' ? daChot : null,
  };
}

// Thêm `uu_dai` vào hóa đơn: đã thanh toán lấy số đã chụp; đang mở thì TÍNH XEM TRƯỚC với ưu đãi hiện hành (voucher không còn hợp lệ -> canh_bao_voucher);
// đã hủy: null. tong_phai_tra = số khách phải trả (khớp với tong_tien khi thanh toán).
async function boSungUuDai(hd, conn) {
  if (hd.trang_thai === 'huy') return { ...hd, uu_dai: null };
  const tienSauSp = hd.tong_tien_tam_tinh;
  if (hd.trang_thai === 'da_thanh_toan') {
    const gHd = Number(hd.da_chot_giam_hoa_don ?? 0); const gVc = Number(hd.da_chot_giam_voucher ?? 0);
    return { ...hd, uu_dai: {
      tien_sau_giam_san_pham: tienSauSp,
      khuyen_mai_hoa_don: hd.ma_km_hoa_don ? { ma: hd.ma_km_hoa_don, ten: hd.ten_km_hoa_don, so_tien: gHd } : null,
      voucher: hd.ma_voucher ? { ma: hd.ma_voucher, ma_code: hd.ma_code_voucher, ten: hd.ten_voucher, so_tien: gVc } : null,
      tong_giam: gHd + gVc, tong_phai_tra: Number(hd.tong_tien), canh_bao_voucher: null } };
  }
  const t = await uuDaiService.tinhChoHoaDon(tienSauSp, hd.ma_voucher, { conn: conn ?? undefined, batLoi: false, maKhach: hd.ma_khach_hang ?? null });
  return { ...hd, uu_dai: { tien_sau_giam_san_pham: tienSauSp, ...t } };
}

// Sản phẩm của order: tồn tại và còn bán. Trả Map(ma_san_pham -> sản phẩm, có giá hiện tại) để chụp giá vào dòng hóa đơn.
async function layVaKiemTraSanPham(items) {
  const dsMa = [...new Set(items.map(i => i.ma_san_pham))];
  const dsSanPham = await sanPhamService.layNhieuSanPham(dsMa);
  const theoMa = new Map(dsSanPham.map(s => [s.ma_san_pham, s]));
  const khongCo = dsMa.filter(m => !theoMa.has(m));
  if (khongCo.length) throw loi.khongTimThay(`Không tìm thấy sản phẩm: ${khongCo.join(', ')}`);
  const ngungBan = dsSanPham.filter(s => s.trang_thai !== 'con_ban');
  if (ngungBan.length) {
    throw loi.yeuCauSai('SAN_PHAM_NGUNG_BAN', `Sản phẩm đã ngừng bán: ${ngungBan.map(s => s.ten_san_pham).join(', ')}`,
      ngungBan.map(s => ({ ma_san_pham: s.ma_san_pham, ten_san_pham: s.ten_san_pham })));
  }
  return theoMa;
}

// Voucher cho order của KHÁCH ĐẶT ONLINE: dùng đúng luật voucher của POS (hạn, đơn tối thiểu, tổng lượt, lượt theo khách), cộng thêm:
// voucher "mỗi khách N lần" chỉ được giữ trên số order chưa thanh toán bằng số lượt khách còn lại. Lý do: lượt chỉ tính lúc THANH TOÁN,
// không có luật này thì khách đặt 5 order cùng giữ voucher 1 lần, thấy giảm giá cả 5 nhưng chỉ order thanh toán đầu tiên được giảm.
async function kiemTraVoucherOnline(maCode, tienSauSp, maKhach, conn) {
  const v = await uuDaiService.kiemTraVoucherTheoCode(maCode, tienSauSp, maKhach, conn);
  if (v.moi_khach_toi_da != null) {
    const dung = await uuDaiService.luotDungCuaKhach(v, maKhach, conn);
    const dangGiu = await repo.demDonMoGiuVoucher(maKhach, v.ma, conn);
    if (dung.khach + dangGiu >= Number(v.moi_khach_toi_da)) {
      throw loi.xungDot('VOUCHER_DANG_GIU_O_DON_KHAC', `Bạn đang có đơn chưa thanh toán đã dùng voucher ${v.ma_code}. Hãy thanh toán hoặc hủy đơn đó trước`);
    }
  }
  return v;
}

// Xem trước tiền cho giỏ hàng của khách (KHÔNG tạo order, KHÔNG trừ kho): giá sau khuyến mãi sản phẩm, khuyến mãi hóa đơn, voucher.
// Voucher sai/không đủ điều kiện -> ném lỗi có mã rõ ràng để giao diện báo cho khách. Cùng công thức với tạo order thật.
async function xemTruocOrder({ ma_khach_hang, items, ma_code = null }) {
  const theoMa = await layVaKiemTraSanPham(items);
  const gia = await khuyenMaiService.tinhKhuyenMai([...theoMa.values()].map(s => ({ ma_san_pham: s.ma_san_pham, gia_ban: s.gia_ban })), {});
  const dong = items.map(i => {
    const tong = lamTronTien(i.so_luong * Number(theoMa.get(i.ma_san_pham).gia_ban));
    return { tong, giam: lamTronTien(i.so_luong * gia.get(i.ma_san_pham).tong_giam_moi_ly) };
  });
  const tienHang = lamTronTien(dong.reduce((s, d) => s + d.tong, 0));
  const giamSp = lamTronTien(dong.reduce((s, d) => s + d.giam, 0));
  const tienSauSp = lamTronTien(tienHang - giamSp);
  const v = ma_code ? await kiemTraVoucherOnline(ma_code, tienSauSp, ma_khach_hang) : null;
  const uuDai = await uuDaiService.tinhChoHoaDon(tienSauSp, v ? v.ma : null, { batLoi: false, maKhach: ma_khach_hang });
  return { tong_tien_hang: tienHang, tong_giam_san_pham: giamSp, tien_sau_giam_san_pham: tienSauSp, uu_dai: uuDai };
}

// ma_code (tùy chọn, chỉ kênh online dùng): voucher được kiểm tra và gắn vào order TRONG CÙNG transaction với việc tạo order + trừ kho,
// nên voucher sai thì KHÔNG có order nào được tạo và kho không bị trừ. Lượt dùng vẫn chỉ tính khi thanh toán (luật chung của voucher).
async function taoOrder(nguoiDung, { ma_khach_hang = null, items, nguon = 'quay', ma_code = null }) {
  // 1. Sản phẩm: tồn tại và còn bán (đọc giá lúc này để chụp lại vào dòng hóa đơn)
  const theoMa = await layVaKiemTraSanPham(items);

  // 2. Khách thành viên (nếu có)
  if (ma_khach_hang !== null) await khachHangService.layKhachHang(ma_khach_hang);
  if (ma_code && ma_khach_hang === null) throw loi.yeuCauSai('VOUCHER_CAN_KHACH', 'Cần đăng nhập để dùng voucher');

  // 3. Ghi hóa đơn + TRỪ KHO trong một transaction (hỏng bước nào thì hủy hết). Khóa nối tiếp để so_thu_tu
  //    (reset mỗi ngày) không bị trùng khi nhiều order tạo cùng lúc. Khuyến mãi tự áp ở ghiDongCoKhuyenMai (7b).
  const ketQua = await withTransaction(async conn => {
    const so_thu_tu = await repo.soThuTuTiepTheo(conn);
    const ma = await repo.taoHoaDon({ ma_khach_hang, ma_nhan_vien: nguoiDung.ma_nhan_vien, so_thu_tu, nguon }, conn);
    await ghiDongCoKhuyenMai(ma, items.map(i => ({
      ma_san_pham: i.ma_san_pham,
      so_luong: i.so_luong,
      don_gia: theoMa.get(i.ma_san_pham).gia_ban,
      ghi_chu: i.ghi_chu,
    })), conn);
    if (ma_code) {
      const tienSauSp = lamTronTien((await repo.layDongCuaHoaDon(ma, conn)).reduce((s, d) => s + d.so_luong * d.don_gia - d.giam_gia, 0));
      const v = await kiemTraVoucherOnline(ma_code, tienSauSp, ma_khach_hang, conn);
      await repo.datVoucher(ma, v.ma, conn);
    }
    const { canh_bao_kho } = await khoService.truKho(sangDongNhuCau(items), conn);
    const hoaDon = await repo.layHoaDon(ma, conn);
    return { hoaDon: ma_code ? await boSungUuDai(dinhDang(hoaDon), conn) : hoaDon, canh_bao_kho };
  }, { khoa: KHOA_SO_THU_TU });
  return { ...(ma_code ? ketQua.hoaDon : dinhDang(ketQua.hoaDon)), canh_bao_kho: ketQua.canh_bao_kho };
}

async function layDanhSach(nguoiDung, query, phanTrang) {
  // Nhân viên chỉ xem order của hôm nay; quản lý/admin xem được ngày khác
  if (nguoiDung.quyen_truy_cap === 'nhan_vien' && query.ngay && query.ngay !== (await repo.homNay())) {
    throw loi.khongDuQuyen('Nhân viên chỉ được xem order của hôm nay');
  }
  // Khoảng ngày: nhân viên chỉ được xin đúng hôm nay (tu_ngay = den_ngay = hôm nay), cùng quy tắc với ngay
  if (nguoiDung.quyen_truy_cap === 'nhan_vien' && (query.tu_ngay || query.den_ngay)) {
    const hom = await repo.homNay();
    if (query.tu_ngay !== hom || query.den_ngay !== hom) throw loi.khongDuQuyen('Nhân viên chỉ được xem order của hôm nay');
  }
  return repo.danhSach(query, phanTrang);
}

// ---------- Chỉnh sửa order ----------
const CHUYEN_HOP_LE = { dang_pha_che: ['da_phuc_vu', 'huy'], da_phuc_vu: ['huy'] };
const NHAN_DA_DONG = { da_thanh_toan: 'đã thanh toán', huy: 'đã hủy' };

// Mọi thao tác sửa chạy trong transaction, KHÓA dòng hóa đơn trước, rồi mới kiểm tra trạng thái:
// nhờ vậy sửa và thanh toán cùng lúc trên một hóa đơn không thể xen kẽ nhau.
// Order ONLINE đã có người nhận ("Phục vụ đơn này") thì CHỈ người đó được thêm/sửa/xóa món, gắn khách, voucher, thanh toán, hủy.
// Áp dụng cho mọi quyền (kể cả quản lý/admin). Người khác nhận 409 ORDER_DO_NGUOI_KHAC_PHU_TRACH kèm tên người phụ trách. Order quầy: không giới hạn.
async function kiemTraNguoiPhuTrach(hd, maNhanVien, conn) {
  if (hd.nguon !== 'online' || !hd.ma_nhan_vien_phuc_vu || hd.ma_nhan_vien_phuc_vu === maNhanVien) return;
  const [r] = await conn.query('SELECT ho_ten FROM NhanVien WHERE ma_nhan_vien = ?', [hd.ma_nhan_vien_phuc_vu]);
  const ten = r[0]?.ho_ten || 'nhân viên khác';
  throw loi.xungDot('ORDER_DO_NGUOI_KHAC_PHU_TRACH', `Order online này do ${ten} phụ trách, chỉ ${ten} được xử lý`);
}

async function khoaOrderDangMo(ma, conn, nguoiDung) {
  const hd = await repo.khoaHoaDon(ma, conn);
  if (!hd) throw loi.khongTimThay('Không tìm thấy hóa đơn');
  if (NHAN_DA_DONG[hd.trang_thai]) {
    throw loi.xungDot('HOA_DON_DA_DONG', `Hóa đơn ${NHAN_DA_DONG[hd.trang_thai]}, không thay đổi được`);
  }
  // Có truyền người thao tác (mọi thao tác sửa/thanh toán/hủy từ API): order online đã có người nhận thì CHỈ người đó được xử lý.
  if (nguoiDung) await kiemTraNguoiPhuTrach(hd, nguoiDung.ma_nhan_vien, conn);
  return hd;
}

// thucHien có thể trả { canh_bao_kho } (khi vừa trừ kho); khi đó phản hồi kèm canh_bao_kho.
function trongOrder(ma, thucHien, nguoiDung) {
  return withTransaction(async conn => {
    const hd = await khoaOrderDangMo(ma, conn, nguoiDung);
    const kq = await thucHien(conn, hd);
    const hoaDon = dinhDang(await repo.layHoaDon(ma, conn));
    return kq && kq.canh_bao_kho ? { ...hoaDon, canh_bao_kho: kq.canh_bao_kho } : hoaDon;
  });
}

// 7b: ghi các dòng mới + TỰ ÁP khuyến mãi đang hiệu lực (cộng dồn trên giá gốc = don_gia đã chụp, tính trên từng ly).
// dongs = [{ ma_san_pham, so_luong, don_gia, ghi_chu }]. giam_gia của dòng = so_luong x tổng mức giảm mỗi ly; từng mã được chụp vào
// ChiTietHoaDonKhuyenMai. Phải gọi trong transaction (khóa chia sẻ các khuyến mãi dùng đến khi COMMIT).
async function ghiDongCoKhuyenMai(ma, dongs, conn) {
  const gia = await khuyenMaiService.tinhKhuyenMai(dongs.map(d => ({ ma_san_pham: d.ma_san_pham, gia_ban: d.don_gia })), { conn, khoa: true });
  const ids = await repo.themChiTiet(ma, dongs.map(d => ({ ...d, giam_gia: lamTronTien(d.so_luong * gia.get(d.ma_san_pham).tong_giam_moi_ly) })), conn);
  const hang = [];
  dongs.forEach((d, i) => gia.get(d.ma_san_pham).khuyen_mai.forEach(k => hang.push([ids[i], k.ma_khuyen_mai, k.muc_giam_moi_ly])));
  await repo.themKhuyenMaiDong(hang, conn);
}

const sangDongNhuCau = dongs => dongs.map(d => ({ ma_san_pham: d.ma_san_pham, so_luong: d.so_luong }));

// Gọi thêm ly khi order đã phục vụ: có món mới cần làm nên quay lại "đang pha chế" (nhờ vậy lúc hủy, nhân viên được chọn ly nào đã làm)
async function veDangPhaCheNeuDaPhucVu(ma, hd, conn) {
  if (hd.trang_thai === 'da_phuc_vu') await repo.doiTrangThai(ma, 'dang_pha_che', conn);
}

// Bỏ ly: dongBo = [{ ma_san_pham, so_luong_bo, so_luong_da_lam }]. Chỉ ly CHƯA làm được trả lại kho.
// Order đã phục vụ coi như làm xong hết: không trả gì.
async function xuLyKhoKhiBo(trangThai, dongBo, conn) {
  if (trangThai === 'da_phuc_vu') return;
  const tra = dongBo
    .map(d => ({ ma_san_pham: d.ma_san_pham, so_luong: d.so_luong_bo - d.so_luong_da_lam }))
    .filter(d => d.so_luong > 0);
  if (tra.length) await khoService.traKho(tra, conn);
}

// da_lam của POS-07/09: [{ ma_chi_tiet, so_luong }] -> Map(ma_chi_tiet -> số ly đã làm); kiểm tra thuộc hóa đơn, không lặp, không vượt số ly đã gọi
function chuanHoaDaLam(daLam, dongs) {
  const theoDong = new Map(dongs.map(d => [d.ma_chi_tiet, d]));
  const kq = new Map();
  for (const m of daLam || []) {
    const dong = theoDong.get(m.ma_chi_tiet);
    if (!dong) throw loi.duLieuSai(`ma_chi_tiet ${m.ma_chi_tiet} không thuộc hóa đơn này`);
    if (kq.has(m.ma_chi_tiet)) throw loi.duLieuSai(`ma_chi_tiet ${m.ma_chi_tiet} bị lặp trong da_lam`);
    if (m.so_luong > dong.so_luong) throw loi.duLieuSai(`da_lam của dòng ${m.ma_chi_tiet} (${m.so_luong}) lớn hơn số ly đã gọi (${dong.so_luong})`);
    kq.set(m.ma_chi_tiet, m.so_luong);
  }
  return kq;
}

// POS-03: luôn thêm DÒNG MỚI (cùng sản phẩm, ghi chú khác là hai dòng). Trừ kho ngay phần ly mới thêm.
function themDong(ma, { ma_san_pham, so_luong, ghi_chu }, nguoiDung) {
  return trongOrder(ma, async (conn, hd) => {
    const [sp] = await sanPhamService.layNhieuSanPham([ma_san_pham], conn);
    if (!sp) throw loi.khongTimThay(`Không tìm thấy sản phẩm: ${ma_san_pham}`);
    if (sp.trang_thai !== 'con_ban') {
      throw loi.yeuCauSai('SAN_PHAM_NGUNG_BAN', `Sản phẩm đã ngừng bán: ${sp.ten_san_pham}`, [{ ma_san_pham: sp.ma_san_pham, ten_san_pham: sp.ten_san_pham }]);
    }
    const { canh_bao_kho } = await khoService.truKho([{ ma_san_pham, so_luong }], conn);
    await ghiDongCoKhuyenMai(ma, [{ ma_san_pham, so_luong, don_gia: sp.gia_ban, ghi_chu }], conn);
    await veDangPhaCheNeuDaPhucVu(ma, hd, conn);
    return { canh_bao_kho };
  }, nguoiDung);
}

// POS-04: đổi số lượng giữ nguyên mức giảm trên mỗi ly ĐÃ CHỤP của dòng (giam_gia = số ly mới x tổng mức giảm mỗi ly; không tính lại theo khuyến mãi hiện tại).
//  - TĂNG: trừ kho phần chênh (thiếu thì 409, không đổi gì).
//  - GIẢM: trả lại kho phần ly bị bỏ trừ `da_lam` (số ly trong phần bị bỏ đã làm xong; mặc định 0).
function suaDong(ma, maChiTiet, { so_luong, ghi_chu, da_lam }, nguoiDung) {
  return trongOrder(ma, async (conn, hd) => {
    const dong = await repo.timDong(maChiTiet, ma, conn);
    if (!dong) throw loi.khongTimThay('Không tìm thấy dòng món trong hóa đơn');
    const doiSoLuong = so_luong !== undefined && so_luong !== dong.so_luong;
    const giamSoLuong = doiSoLuong && so_luong < dong.so_luong;
    if (da_lam !== undefined && !giamSoLuong) throw loi.duLieuSai('da_lam chỉ dùng khi giảm số lượng');

    const capNhat = {};
    if (ghi_chu !== undefined) capNhat.ghi_chu = ghi_chu || null;
    let ketQua;
    if (doiSoLuong) {
      capNhat.so_luong = so_luong;
      const moiLy = await repo.tongGiamMoiLy(maChiTiet, conn);
      capNhat.giam_gia = lamTronTien((moiLy ?? dong.giam_gia / dong.so_luong) * so_luong); // moiLy null: dòng cũ chưa có snapshot theo mã
      if (!giamSoLuong) {
        ketQua = await khoService.truKho([{ ma_san_pham: dong.ma_san_pham, so_luong: so_luong - dong.so_luong }], conn);
        await veDangPhaCheNeuDaPhucVu(ma, hd, conn);
      } else {
        const bo = dong.so_luong - so_luong;
        const daLam = da_lam ?? 0;
        if (daLam > bo) throw loi.duLieuSai(`da_lam (${daLam}) không được lớn hơn số ly bị bỏ (${bo})`);
        await xuLyKhoKhiBo(hd.trang_thai, [{ ma_san_pham: dong.ma_san_pham, so_luong_bo: bo, so_luong_da_lam: daLam }], conn);
      }
    }
    if (Object.keys(capNhat).length) await repo.suaDong(maChiTiet, capNhat, conn);
    return ketQua;
  }, nguoiDung);
}

// POS-05: xóa cả dòng; da_lam = số ly của dòng đã làm xong (mặc định 0). Không xóa dòng cuối cùng (phải hủy order).
function xoaDong(ma, maChiTiet, { da_lam } = {}, nguoiDung) {
  return trongOrder(ma, async (conn, hd) => {
    const tatCa = await repo.layDongCuaHoaDon(ma, conn);
    const dong = tatCa.find(d => d.ma_chi_tiet === maChiTiet);
    if (!dong) throw loi.khongTimThay('Không tìm thấy dòng món trong hóa đơn');
    if (tatCa.length === 1) {
      throw loi.xungDot('KHONG_XOA_DONG_CUOI', 'Order chỉ còn một dòng; hãy hủy order thay vì xóa dòng cuối');
    }
    const daLam = da_lam ?? 0;
    if (daLam > dong.so_luong) throw loi.duLieuSai(`da_lam (${daLam}) không được lớn hơn số ly của dòng (${dong.so_luong})`);
    await xuLyKhoKhiBo(hd.trang_thai, [{ ma_san_pham: dong.ma_san_pham, so_luong_bo: dong.so_luong, so_luong_da_lam: daLam }], conn);
    await repo.xoaDong(maChiTiet, conn);
  }, nguoiDung);
}

// POS-07: dang_pha_che -> da_phuc_vu; dang_pha_che/da_phuc_vu -> huy. Thanh toán dùng POS-08. Hóa đơn đã đóng không đổi được.
// Hủy: ly chưa làm được trả lại kho; `da_lam` = [{ ma_chi_tiet, so_luong }] cho biết số ly mỗi dòng đã làm (dòng không nêu = chưa làm).
function doiTrangThai(ma, trangThaiMoi, daLam, nguoiDung) {
  return trongOrder(ma, async (conn, hd) => {
    if (daLam !== undefined && trangThaiMoi !== 'huy') throw loi.duLieuSai('da_lam chỉ dùng khi hủy order');
    if (trangThaiMoi === 'da_thanh_toan') {
      throw loi.xungDot('CHUYEN_TRANG_THAI_KHONG_HOP_LE', 'Chuyển sang đã thanh toán bằng chức năng thanh toán, không dùng đổi trạng thái');
    }
    if (!(CHUYEN_HOP_LE[hd.trang_thai] || []).includes(trangThaiMoi)) {
      throw loi.xungDot('CHUYEN_TRANG_THAI_KHONG_HOP_LE', `Không thể chuyển từ ${hd.trang_thai} sang ${trangThaiMoi}`);
    }
    if (trangThaiMoi === 'huy') {
      const dongs = await repo.layDongCuaHoaDon(ma, conn);
      const daLamTheoDong = chuanHoaDaLam(daLam, dongs);
      await xuLyKhoKhiBo(hd.trang_thai, dongs.map(d => ({
        ma_san_pham: d.ma_san_pham, so_luong_bo: d.so_luong, so_luong_da_lam: daLamTheoDong.get(d.ma_chi_tiet) ?? 0,
      })), conn);
    }
    if (trangThaiMoi === 'da_phuc_vu') await repo.danhDauPhucVu(ma, nguoiDung?.ma_nhan_vien ?? null, conn);   // ghi lại AI phục vụ, LÚC NÀO
    else await repo.doiTrangThai(ma, trangThaiMoi, conn);
  }, nguoiDung);
}

// POS-09: hủy order = chuyển sang huy (cùng luật kho như trên).
const huy = (ma, daLam, nguoiDung) => doiTrangThai(ma, 'huy', daLam, nguoiDung);

// POS-08: thanh toán, TẤT CẢ trong một transaction (một bước lỗi thì hủy hết, không để tiền/điểm lệch nhau).
// KHÔNG đụng kho: nguyên liệu đã được trừ từ lúc gọi món. Thứ tự khóa: HoaDon -> KhachHang (khóa khách TRƯỚC khi ghi snapshot).
//  1. khóa hóa đơn, kiểm tra còn mở (đã thanh toán/đã hủy: 409)  2. chốt tổng tiền từ các dòng
//  3. ghi trạng thái da_thanh_toan  4. cộng điểm cho khách thành viên
function thanhToan(ma, { phuong_thuc_thanh_toan }, nguoiDung) {
  return withTransaction(async conn => {
    const hdKhoa = await khoaOrderDangMo(ma, conn, nguoiDung);
    // Order khách đặt online mà CHƯA có nhân viên nhận (ma_nhan_vien_phuc_vu rỗng) không được thanh toán: nhân viên phải vào Order online bấm "Phục vụ đơn này" trước,
    // để đơn được gắn đúng người phục vụ (báo cáo doanh thu theo nhân viên dựa vào đó).
    if (hdKhoa.nguon === 'online' && !hdKhoa.ma_nhan_vien_phuc_vu) {
      throw loi.xungDot('ORDER_ONLINE_CHUA_NHAN', 'Đơn khách đặt online chưa có nhân viên nhận. Vào Order online, bấm "Phục vụ đơn này" rồi mới thanh toán');
    }

    const dongs = await repo.layDongCuaHoaDon(ma, conn);
    const thanhTienDong = dongs.map(d => lamTronTien(d.so_luong * d.don_gia - d.giam_gia));
    const tienSauSp = lamTronTien(thanhTienDong.reduce((s, t) => s + t, 0));
    if (tienSauSp < 0) throw loi.xungDot('TONG_TIEN_KHONG_HOP_LE', 'Tổng tiền hóa đơn bị âm (mức giảm lớn hơn tiền hàng)');

    // Ưu đãi cấp hóa đơn: KM hóa đơn tự động + voucher đã nhập (hết hạn/chưa đủ điều kiện -> 409, nhân viên bỏ voucher rồi thanh toán lại).
    // Phần giảm được phân bổ theo tỷ lệ vào từng dòng (giam_gia_hd) để báo cáo theo sản phẩm/danh mục vẫn khớp doanh thu.
    const uuDai = await uuDaiService.tinhChoHoaDon(tienSauSp, hdKhoa.ma_voucher, { conn, batLoi: true, maKhach: hdKhoa.ma_khach_hang ?? null });
    const tong = lamTronTien(tienSauSp - uuDai.tong_giam);
    const phanBo = uuDaiService.phanBoGiam(thanhTienDong, uuDai.tong_giam);
    await repo.datGiamGiaHoaDon(dongs.map((d, i) => [d.ma_chi_tiet, phanBo[i]]), conn);

    // Lấy thông tin hóa đơn sớm để kiểm tra khách hàng và tính số điểm cộng
    let hoaDon = await repo.layHoaDon(ma, conn);
    const coKhach = hoaDon.ma_khach_hang !== null;
    const diemCong = coKhach ? Math.floor(tong / DIEM_MOI_VND) : 0;
    // Khóa khách TRƯỚC khi ghi snapshot (thứ tự khóa: HoaDon -> KhachHang) để hai thanh toán cùng khách không deadlock
    if (coKhach) await khachHangService.khoaKhach(hoaDon.ma_khach_hang, conn);

    // Truyền thêm diemCong vào tham số thứ 4 của chotThanhToan (trước tham số conn)
    if ((await repo.chotThanhToan(ma, phuong_thuc_thanh_toan, tong, diemCong, {
      giamHoaDon: uuDai.khuyen_mai_hoa_don?.so_tien ?? 0, giamVoucher: uuDai.voucher?.so_tien ?? 0,
      maKmHoaDon: uuDai.khuyen_mai_hoa_don?.ma ?? null, maVoucher: uuDai.voucher?.ma ?? null,
    }, conn)) !== 1) {
      throw loi.xungDot('HOA_DON_DA_DONG', 'Hóa đơn đã thanh toán, không thay đổi được');
    }

    // Lấy lại hóa đơn một lần nữa để lấy trạng thái mới nhất ('da_thanh_toan') trả về cho client
    hoaDon = await repo.layHoaDon(ma, conn);

    // Cộng điểm cho khách hàng sau khi bảng HoaDonDaThanhToan đã được ghi thành công
    const diemHienTai = coKhach ? await khachHangService.congDiem(hoaDon.ma_khach_hang, diemCong, conn) : null;

    return { hoa_don: await boSungUuDai(dinhDang(hoaDon), conn), diem_cong: diemCong, diem_hien_tai: diemHienTai };
  });
}

// POS-06: gắn khách thành viên vào order đang mở theo SĐT (đổi khách khi còn mở được). Đã thanh toán/hủy: 409.
// Điểm chỉ được cộng lúc thanh toán cho khách đang gắn trên hóa đơn tại thời điểm đó.
async function ganKhach(ma, { so_dien_thoai }, nguoiDung) {
  return withTransaction(async conn => {
    await khoaOrderDangMo(ma, conn, nguoiDung);
    const kh = await khachHangService.layKhachTheoSdt(so_dien_thoai, conn);
    await repo.ganKhach(ma, kh.ma_khach_hang, conn);
    return { ma_khach_hang: kh.ma_khach_hang, ten_khach_hang: kh.ten_khach_hang, diem_tich_luy: kh.diem_tich_luy };
  });
}

// POS-11: xem/in hóa đơn. Nhân viên chỉ xem hóa đơn của hôm nay (cùng quy tắc với danh sách POS-10).
async function layHoaDonChiTiet(nguoiDung, ma) {
  const hoaDon = await repo.layHoaDon(ma);
  if (!hoaDon) throw loi.khongTimThay('Không tìm thấy hóa đơn');
  if (nguoiDung.quyen_truy_cap === 'nhan_vien' && !(await repo.laHoaDonHomNay(ma))) {
    throw loi.khongDuQuyen('Nhân viên chỉ được xem hóa đơn của hôm nay');
  }
  return boSungUuDai(dinhDang(hoaDon));
}

// Web khách: đơn của CHÍNH khách đó (mới nhất trước), đủ dòng món + ưu đãi. Trả { rows, tong }.
async function layDonCuaKhach(maKhach, bo_loc, phanTrang) {
  const { ma, tong } = await repo.dsMaTheoKhach(maKhach, bo_loc, phanTrang);
  const rows = [];
  for (const m of ma) { const hd = await repo.layHoaDon(m); if (hd) rows.push(await boSungUuDai(dinhDang(hd))); }
  return { rows, tong };
}
// Một đơn của khách; đơn của người khác hoặc không có đều báo 404 như nhau (không lộ đơn người khác có tồn tại hay không).
async function layDonCuaKhachChiTiet(maKhach, ma) {
  const hd = await repo.layHoaDon(ma);
  if (!hd || hd.ma_khach_hang !== maKhach) throw loi.khongTimThay('Không tìm thấy đơn hàng');
  return boSungUuDai(dinhDang(hd));
}

// Danh sách order khách đặt online cho màn hình nhân viên: kèm món, khách, voucher/ưu đãi. Cần quyền đăng nhập (A/Q/N).
async function layOrderOnline() {
  const dsMa = await repo.dsMaOrderOnline();
  const hd = await Promise.all(dsMa.map(async ma => boSungUuDai(dinhDang(await repo.layHoaDon(ma)))));
  return hd.filter(Boolean);
}

// Order online đã có nhân viên NHẬN thì nhân viên khác không nhận được nữa (kể cả lúc đơn quay về "đang pha chế" vì thêm món): 409 ORDER_DA_PHUC_VU kèm tên người nhận.
async function kiemTraNguoiNhan(hd, maNhanVien, conn) {
  if (hd.nguon !== 'online' || !hd.ma_nhan_vien_phuc_vu || hd.ma_nhan_vien_phuc_vu === maNhanVien) return;
  const [r] = await conn.query('SELECT ho_ten FROM NhanVien WHERE ma_nhan_vien = ?', [hd.ma_nhan_vien_phuc_vu]);
  throw loi.xungDot('ORDER_DA_PHUC_VU', `Order này đã được ${r[0]?.ho_ten || 'nhân viên khác'} nhận, nhân viên khác không nhận được nữa`);
}

// Nút "Phục vụ đơn này": CHỈ order online đang pha chế. Hai nhân viên bấm cùng lúc: người sau nhận 409 ORDER_DA_PHUC_VU kèm tên người đã phục vụ.
function phucVuOrderOnline(nguoiDung, ma) {
  return withTransaction(async conn => {
    const hd = await khoaOrderDangMo(ma, conn);
    if (hd.nguon !== 'online') throw loi.xungDot('KHONG_PHAI_ORDER_ONLINE', 'Đây không phải order khách đặt online');
    if (hd.trang_thai === 'da_phuc_vu') {
      const [r] = hd.ma_nhan_vien_phuc_vu ? await conn.query('SELECT ho_ten FROM NhanVien WHERE ma_nhan_vien = ?', [hd.ma_nhan_vien_phuc_vu]) : [[]];
      throw loi.xungDot('ORDER_DA_PHUC_VU', `Order này đã được ${r[0]?.ho_ten || 'nhân viên khác'} phục vụ rồi`);
    }
    await kiemTraNguoiNhan(hd, nguoiDung.ma_nhan_vien, conn);
    if ((await repo.danhDauPhucVu(ma, nguoiDung.ma_nhan_vien, conn)) !== 1) throw loi.xungDot('ORDER_DA_PHUC_VU', 'Order này đã được xử lý');
    return boSungUuDai(dinhDang(await repo.layHoaDon(ma, conn)), conn);
  });
}

// Gắn voucher cho order đang mở (nhân viên nhập mã). Hợp lệ theo tiền hàng sau giảm sản phẩm hiện tại; lúc thanh toán kiểm tra lại.
function nhapVoucher(ma, { ma_code }, nguoiDung) {
  return withTransaction(async conn => {
    const hd = await khoaOrderDangMo(ma, conn, nguoiDung);
    const tienSauSp = lamTronTien((await repo.layDongCuaHoaDon(ma, conn)).reduce((s, d) => s + d.so_luong * d.don_gia - d.giam_gia, 0));
    const v = await uuDaiService.kiemTraVoucherTheoCode(ma_code, tienSauSp, hd.ma_khach_hang ?? null, conn);
    await repo.datVoucher(ma, v.ma, conn);
    return boSungUuDai(dinhDang(await repo.layHoaDon(ma, conn)), conn);
  });
}

function boVoucher(ma, nguoiDung) {
  return withTransaction(async conn => {
    await khoaOrderDangMo(ma, conn, nguoiDung);
    await repo.datVoucher(ma, null, conn);
    return boSungUuDai(dinhDang(await repo.layHoaDon(ma, conn)), conn);
  });
}

module.exports = { layDonCuaKhach, layDonCuaKhachChiTiet, layOrderOnline, phucVuOrderOnline, nhapVoucher, boVoucher, xemTruocOrder, taoOrder, layDanhSach, themDong, suaDong, xoaDong, doiTrangThai, huy, thanhToan, ganKhach, layHoaDonChiTiet };

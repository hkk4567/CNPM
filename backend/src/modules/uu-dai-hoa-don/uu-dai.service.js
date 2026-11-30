// uu-dai-hoa-don – nghiệp vụ: quản lý khuyến mãi hóa đơn + voucher (quản lý/admin) và TÍNH ưu đãi cho một hóa đơn (dùng bởi hoa-don).
//
// QUY TẮC TÍNH (người dùng chốt: KM sản phẩm + 1 KM hóa đơn + 1 voucher, cộng dồn):
//  1. tienSauSp = tiền hàng đã trừ giảm theo SẢN PHẨM (ChiTietHoaDon.giam_gia).
//  2. Khuyến mãi hóa đơn TỰ ĐỘNG: trong các KM đang hiệu lực và tienSauSp >= don_toi_thieu, chọn KM giảm NHIỀU NHẤT (bằng nhau: mã nhỏ hơn).
//  3. Voucher (nhân viên nhập mã): điều kiện don_toi_thieu xét trên tienSauSp; mức giảm tính trên SỐ CÒN LẠI sau bước 2.
//  4. Mỗi mức giảm làm tròn XUỐNG đồng, bị chặn bởi giam_toi_da và bởi số còn lại => tổng thanh toán không bao giờ âm.
//  Sửa/xóa không ảnh hưởng hóa đơn cũ: số tiền giảm được chụp vào HoaDonDaThanhToan lúc thanh toán.
const repo = require('./uu-dai.repository');
const { loi } = require('../../utils/loi-nghiep-vu');
const { withTransaction } = require('../../utils/transaction');
const { loiCheo } = require('./uu-dai.schema');

const loiKhongCo = ten => loi.khongTimThay(`Không tìm thấy ${ten}`);

// ---------- tính toán thuần (không đụng CSDL, có test riêng) ----------
// u: { loai_giam, gia_tri_giam, giam_toi_da }; so: số tiền làm cơ sở. Trả số đồng (nguyên) được giảm.
function soTienGiam(u, so) {
  let g = u.loai_giam === 'phan_tram' ? (so * Number(u.gia_tri_giam)) / 100 : Number(u.gia_tri_giam);
  g = Math.floor(g + 1e-9);
  if (u.giam_toi_da !== null && u.giam_toi_da !== undefined) g = Math.min(g, Math.floor(Number(u.giam_toi_da)));
  return Math.max(0, Math.min(g, Math.floor(so)));
}

// Lý do voucher không dùng được cho tienSauSp, hoặc null nếu dùng được. voucher: bản ghi có dang_hieu_luc/chua_bat_dau.
// dung (tùy chọn): { co_khach, tong, khach } = order có gắn khách không + số lượt đã dùng (xem repo.demLuotDung); bỏ qua thì không kiểm tra giới hạn lượt.
function lyDoVoucherKhongDung(voucher, tienSauSp, dung) {
  if (!voucher.dang_hieu_luc) return voucher.chua_bat_dau ? { ma: 'VOUCHER_CHUA_BAT_DAU', thong_bao: `Voucher ${voucher.ma_code} chưa đến ngày áp dụng` } : { ma: 'VOUCHER_HET_HAN', thong_bao: `Voucher ${voucher.ma_code} đã hết hạn` };
  if (tienSauSp < Number(voucher.don_toi_thieu)) {
    return { ma: 'VOUCHER_CHUA_DU_DIEU_KIEN', thong_bao: `Voucher ${voucher.ma_code} chỉ áp dụng cho đơn từ ${Number(voucher.don_toi_thieu).toLocaleString('vi-VN')}đ (hiện ${Math.floor(tienSauSp).toLocaleString('vi-VN')}đ)` };
  }
  if (dung) {
    if (voucher.so_luot_toi_da != null && dung.tong >= Number(voucher.so_luot_toi_da)) {
      return { ma: 'VOUCHER_HET_LUOT', thong_bao: `Voucher ${voucher.ma_code} đã hết lượt sử dụng (${voucher.so_luot_toi_da}/${voucher.so_luot_toi_da})` };
    }
    if (voucher.moi_khach_toi_da != null) {
      if (!dung.co_khach) return { ma: 'VOUCHER_CAN_KHACH', thong_bao: `Voucher ${voucher.ma_code} giới hạn lượt theo khách, hãy gắn khách thành viên cho order trước` };
      if (dung.khach >= Number(voucher.moi_khach_toi_da)) {
        const khoang = voucher.chu_ky_ngay != null ? `trong ${voucher.chu_ky_ngay} ngày gần nhất` : 'trong thời gian áp dụng của voucher';
        return { ma: 'VOUCHER_KHACH_DA_DUNG', thong_bao: `Khách này đã dùng voucher ${voucher.ma_code} ${dung.khach} lần ${khoang} (tối đa ${voucher.moi_khach_toi_da} lần)` };
      }
    }
  }
  return null;
}

// Gom dữ liệu để kiểm tra giới hạn lượt của một voucher đối với khách của order (maKhach có thể null).
const luotDung = async (v, maKhach, conn, khoa = false) => {
  if (v.so_luot_toi_da == null && v.moi_khach_toi_da == null) return { co_khach: maKhach != null, tong: 0, khach: 0 };
  return { co_khach: maKhach != null, ...(await repo.demLuotDung(v, maKhach, conn, khoa)) };
};

// khuyenMaiDangChay: danh sách KM hóa đơn đang hiệu lực; voucher: bản ghi đã kiểm tra hợp lệ hoặc null.
function tinhUuDai(tienSauSp, khuyenMaiDangChay, voucher) {
  let km = null;
  for (const k of khuyenMaiDangChay) {
    if (tienSauSp < Number(k.don_toi_thieu)) continue;
    const g = soTienGiam(k, tienSauSp);
    if (g > 0 && (!km || g > km.so_tien)) km = { ma: k.ma, ten: k.ten, so_tien: g };
  }
  const conLai = tienSauSp - (km ? km.so_tien : 0);
  const vc = voucher ? { ma: voucher.ma, ma_code: voucher.ma_code, ten: voucher.ten, so_tien: soTienGiam(voucher, conLai) } : null;
  const tongGiam = (km ? km.so_tien : 0) + (vc ? vc.so_tien : 0);
  return { khuyen_mai_hoa_don: km, voucher: vc, tong_giam: tongGiam, tong_phai_tra: tienSauSp - tongGiam };
}

// Chia tongGiam cho các dòng theo tỷ lệ thành tiền (sau giảm sản phẩm), làm tròn xuống; phần dư dồn vào dòng có thành tiền lớn nhất.
// thanhTien: mảng số >= 0. Trả mảng cùng độ dài, tổng đúng bằng tongGiam (tongGiam <= tổng thanhTien).
function phanBoGiam(thanhTien, tongGiam) {
  const tong = thanhTien.reduce((s, t) => s + t, 0);
  if (tongGiam <= 0 || tong <= 0) return thanhTien.map(() => 0);
  const phan = thanhTien.map(t => Math.floor((tongGiam * t) / tong));
  let du = tongGiam - phan.reduce((s, p) => s + p, 0);
  const thuTu = thanhTien.map((t, i) => i).sort((a, b) => thanhTien[b] - thanhTien[a] || a - b);
  for (let k = 0; du > 0; k = (k + 1) % thuTu.length) { // dư luôn < số dòng; trần theo từng dòng để không vượt thành tiền
    const i = thuTu[k];
    if (phan[i] < thanhTien[i]) { phan[i] += 1; du -= 1; }
  }
  return phan;
}

// ---------- dùng bởi hoa-don ----------
// Xem trước (đơn đang mở) hoặc chốt (lúc thanh toán). voucher: dòng Voucher theo ma_voucher của hóa đơn (hoặc null).
// batLoi = true (thanh toán): voucher không còn hợp lệ -> 409 để nhân viên bỏ voucher; false (xem trước): bỏ qua voucher đó và báo canh_bao.
async function tinhChoHoaDon(tienSauSp, maVoucher, { conn, batLoi, maKhach = null }) {
  const khuyenMai = await repo.khuyenMaiDangHieuLuc(conn);
  let voucher = null; let canhBao = null;
  if (maVoucher) {
    const v = await repo.timVoucherTheoMa(maVoucher, conn, batLoi); // thanh toán: khóa dòng Voucher để hai thanh toán cùng voucher chạy nối tiếp
    const lyDo = v ? lyDoVoucherKhongDung(v, tienSauSp, await luotDung(v, maKhach, conn, batLoi)) : { ma: 'VOUCHER_KHONG_TON_TAI', thong_bao: 'Voucher không còn tồn tại' };
    if (lyDo && batLoi) throw loi.xungDot(lyDo.ma, `${lyDo.thong_bao}. Hãy bỏ voucher rồi thanh toán lại`);
    if (lyDo) canhBao = lyDo; else voucher = v;
  }
  return { ...tinhUuDai(tienSauSp, khuyenMai, voucher), canh_bao_voucher: canhBao };
}

// POS: nhân viên nhập mã. Trả voucher hợp lệ cho tienSauSp hiện tại, hoặc ném lỗi có mã rõ ràng (404/409).
async function kiemTraVoucherTheoCode(maCode, tienSauSp, maKhach, conn) {
  const v = await repo.timVoucherTheoCode(maCode, conn);
  if (!v) throw loi.khongTimThay(`Voucher ${maCode} không tồn tại`);
  const lyDo = lyDoVoucherKhongDung(v, tienSauSp, await luotDung(v, maKhach, conn));
  if (lyDo) throw loi.xungDot(lyDo.ma, lyDo.thong_bao);
  return v;
}

// ---------- quản lý (CRUD) ----------
const dinhDangBanGhi = r => ({ ...r, gia_tri_giam: Number(r.gia_tri_giam), don_toi_thieu: Number(r.don_toi_thieu), giam_toi_da: r.giam_toi_da === null ? null : Number(r.giam_toi_da), ...(r.so_luot_toi_da !== undefined ? { so_luot_toi_da: r.so_luot_toi_da, moi_khach_toi_da: r.moi_khach_toi_da, chu_ky_ngay: r.chu_ky_ngay } : {}), so_luot_dung: Number(r.so_luot_dung), tong_da_giam: Number(r.tong_da_giam) });

function taoQuanLy(cfg, tenHienThi) {
  const loiDaDung = () => loi.xungDot('UU_DAI_DA_DUOC_DUNG', `${tenHienThi} đã được dùng trong hóa đơn nên không xóa được; hãy đặt ngay_ket_thuc về thời điểm hiện tại để ngừng áp dụng (PATCH ngay_ket_thuc)`);
  const kiemTraDayDu = d => { const e = loiCheo(d); if (e) throw loi.duLieuSai(e.thong_bao, [{ truong: e.path, thong_bao: e.thong_bao }]); };
  const xem = async (ma, conn) => { const r = await repo.tim(cfg, ma, conn); if (!r) throw loiKhongCo(tenHienThi.toLowerCase()); return dinhDangBanGhi(r); };
  return {
    tao: d => withTransaction(async conn => {
      let ma;
      try { ma = await repo.tao(cfg, d, conn); } catch (e) {
        if (e.errno === 1062) throw loi.xungDot('MA_CODE_DA_TON_TAI', `ma_code ${d.ma_code} đã tồn tại`);
        throw e;
      }
      return xem(ma, conn);
    }),
    sua: (ma, d) => withTransaction(async conn => {
      const cu = await repo.khoa(cfg, ma, conn);
      if (!cu) throw loiKhongCo(tenHienThi.toLowerCase());
      kiemTraDayDu({ ...cu, ...d });
      await repo.sua(cfg, ma, d, conn);
      return xem(ma, conn);
    }),
    xoa: async ma => {
      try {
        return await withTransaction(async conn => {
          if (!(await repo.khoa(cfg, ma, conn))) throw loiKhongCo(tenHienThi.toLowerCase());
          if (await repo.daDuocDung(cfg, ma, conn)) throw loiDaDung();
          await repo.xoa(cfg, ma, conn);
          return { da_xoa: true };
        });
      } catch (e) { throw e.errno === 1451 ? loiDaDung() : e; }
    },
    chiTiet: ma => xem(ma),
    danhSach: async (query, pt) => { const { rows, tong } = await repo.danhSach(cfg, query, pt); return { rows: rows.map(dinhDangBanGhi), tong }; },
  };
}

const khuyenMaiHoaDon = taoQuanLy(repo.KHUYEN_MAI, 'Khuyến mãi hóa đơn');
const voucher = taoQuanLy(repo.VOUCHER, 'Voucher');

const luotDungCuaKhach = (v, maKhach, conn) => luotDung(v, maKhach, conn);

module.exports = { luotDungCuaKhach, soTienGiam, lyDoVoucherKhongDung, tinhUuDai, phanBoGiam, tinhChoHoaDon, kiemTraVoucherTheoCode, khuyenMaiHoaDon, voucher };

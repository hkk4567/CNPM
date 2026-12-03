// san-pham – nghiệp vụ: danh mục (SP-01), sản phẩm (SP-02..SP-05), menu (POS-01).
const repo = require('./san-pham.repository');
const khuyenMaiService = require('../khuyen-mai/khuyen-mai.service');
const { loi } = require('../../utils/loi-nghiep-vu');
const { withTransaction } = require('../../utils/transaction');
const luuAnh = require('../../utils/luu-anh');
const nhapXlsx = require('./san-pham.nhap-excel');

const ERR_TRUNG = 1062;      // UNIQUE bị vi phạm
const ERR_DANG_DUNG = 1451;  // khóa ngoại đang được tham chiếu

const loiDanhMucKhongCo = () => loi.khongTimThay('Không tìm thấy danh mục');
const loiSanPhamKhongCo = () => loi.khongTimThay('Không tìm thấy sản phẩm');
const loiTrungTen = () => loi.xungDot('TRUNG_TEN_DANH_MUC', 'Tên danh mục đã tồn tại');

// ---------- Danh mục ----------
const dsDanhMuc = () => repo.dsDanhMuc();

async function taoDanhMuc({ ten_danh_muc }) {
  try {
    const ma = await repo.taoDanhMuc(ten_danh_muc);
    return await repo.timDanhMuc(ma);
  } catch (e) {
    throw e.errno === ERR_TRUNG ? loiTrungTen() : e;
  }
}

async function suaDanhMuc(ma, { ten_danh_muc }) {
  if (!(await repo.timDanhMuc(ma))) throw loiDanhMucKhongCo();
  try {
    await repo.suaDanhMuc(ma, ten_danh_muc);
  } catch (e) {
    throw e.errno === ERR_TRUNG ? loiTrungTen() : e;
  }
  return repo.timDanhMuc(ma);
}

async function xoaDanhMuc(ma) {
  if (!(await repo.timDanhMuc(ma))) throw loiDanhMucKhongCo();
  if ((await repo.demSanPhamTrongDanhMuc(ma)) > 0) {
    throw loi.xungDot('DANH_MUC_DANG_DUNG', 'Danh mục còn sản phẩm nên không xóa được');
  }
  await repo.xoaDanhMuc(ma);
  return { da_xoa: true };
}

// ---------- Sản phẩm ----------
async function layMenu(query) {
  const rows = await repo.menu(query);
  // 7b: giá sau giảm = giá gốc trừ mọi khuyến mãi đang hiệu lực (cộng dồn); khuyen_mai[] liệt kê từng mã và mức giảm mỗi ly
  const gia = await khuyenMaiService.tinhKhuyenMai(rows);
  return rows.map(r => {
    const soLy = r.so_ly_toi_da === null ? null : Number(r.so_ly_toi_da);
    const g = gia.get(r.ma_san_pham);
    return {
      ...r, so_ly_toi_da: soLy, du_nguyen_lieu: soLy === null || soLy >= 1,
      gia_sau_giam: g.gia_sau_giam, tong_giam_moi_ly: g.tong_giam_moi_ly, khuyen_mai: g.khuyen_mai,
    };
  });
}

async function layDanhSach(query, phanTrang) {
  return repo.danhSach(query, phanTrang);
}

// Cho module khác (hoa-don) dùng: trả danh sách sản phẩm theo mã (không báo lỗi nếu thiếu, bên gọi tự kiểm tra)
const layNhieuSanPham = (dsMa, conn) => repo.timNhieuSanPham(dsMa, conn);

async function layChiTiet(ma) {
  const sp = await repo.timSanPham(ma);
  if (!sp) throw loiSanPhamKhongCo();
  return sp;
}

async function taoSanPham(d) {
  if (!(await repo.timDanhMuc(d.ma_danh_muc))) throw loiDanhMucKhongCo();
  return repo.timSanPham(await repo.taoSanPham(d));
}

async function suaSanPham(ma, d) {
  if (!(await repo.timSanPham(ma))) throw loiSanPhamKhongCo();
  if (d.ma_danh_muc !== undefined && !(await repo.timDanhMuc(d.ma_danh_muc))) throw loiDanhMucKhongCo();
  await repo.suaSanPham(ma, d);
  return repo.timSanPham(ma);
}

// Ảnh sản phẩm: ghi file mới -> cập nhật cột -> xóa file cũ (lỗi giữa chừng không để mất ảnh đang dùng).
async function datAnhSanPham(ma, buf) {
  if (!(await repo.timSanPham(ma))) throw loiSanPhamKhongCo();
  if (!Buffer.isBuffer(buf) || buf.length === 0) throw loi.duLieuSai('Chưa có file ảnh. Gửi ảnh JPG, PNG hoặc WEBP (tối đa 2MB).');
  const duoi = luuAnh.nhanDangAnh(buf);
  if (!duoi) throw loi.duLieuSai('File không phải ảnh JPG, PNG hoặc WEBP hợp lệ.');
  const cu = await repo.tenFileAnh(ma);
  const moi = await luuAnh.luuAnh(ma, buf, duoi);
  try { await repo.datAnh(ma, moi); } catch (e) { await luuAnh.xoaAnh(moi); throw e; }
  await luuAnh.xoaAnh(cu);
  return repo.timSanPham(ma);
}
async function xoaAnhSanPham(ma) {
  if (!(await repo.timSanPham(ma))) throw loiSanPhamKhongCo();
  const cu = await repo.tenFileAnh(ma);
  await repo.datAnh(ma, null);
  await luuAnh.xoaAnh(cu);
  return repo.timSanPham(ma);
}

// ---------- Nhập từ Excel ----------
const fileMau = async () => nhapXlsx.dungFileMau(await repo.dsDanhMuc());

// kiem_tra: chỉ phân tích, trả kế hoạch. nhap: ghi thật trong MỘT transaction, và CHỈ khi file không có dòng lỗi (tất cả hoặc không gì cả).
async function nhapExcel(buf, { che_do = 'kiem_tra', trung = 'bo_qua' } = {}) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) throw loi.duLieuSai('Chưa có file Excel. Gửi file .xlsx (tối đa 2MB).');
  let doc;
  try { doc = await nhapXlsx.docFile(buf); } catch (e) { if (e.thongBao) throw loi.duLieuSai(e.thongBao); throw e; }
  const lap = (dm, co) => nhapXlsx.lapKeHoach(doc.dong, dm, co, trung);
  if (che_do === 'kiem_tra') {
    const kh = lap(await repo.dsDanhMuc(), await repo.dsTenSanPham());
    return { ...kh, da_nhap: false };
  }
  return withTransaction(async conn => {
    const dm = await repo.dsDanhMuc(conn);
    const kh = lap(dm, await repo.dsTenSanPham(conn, true));
    if (kh.so_loi > 0) return { ...kh, da_nhap: false };
    const maDm = new Map(dm.map(d => [nhapXlsx.chuanHoa(d.ten_danh_muc), d.ma_danh_muc]));
    for (const ten of kh.danh_muc_moi) maDm.set(nhapXlsx.chuanHoa(ten), await repo.taoDanhMuc(ten, conn));
    for (const c of kh.chi_tiet) {
      if (c.hanh_dong === 'them') {
        c.ma_san_pham = await repo.taoSanPham({ ma_danh_muc: maDm.get(nhapXlsx.chuanHoa(c.ten_danh_muc)), ten_san_pham: c.ten_san_pham, gia_ban: c.gia_ban, trang_thai: c.trang_thai, mo_ta: c.mo_ta || null }, conn);
      } else if (c.hanh_dong === 'cap_nhat') {
        const d = { gia_ban: c.gia_ban, mo_ta: c.mo_ta || null };
        if (c.trang_thai) d.trang_thai = c.trang_thai;
        await repo.suaSanPham(c.ma_san_pham, d, conn);
      }
    }
    return { ...kh, da_nhap: true };
  });
}

// Xóa kèm công thức và liên kết khuyến mãi trong một transaction; sản phẩm đã bán thì chỉ được ngừng bán
async function xoaSanPham(ma) {
  const daBan = () => loi.xungDot('SAN_PHAM_DA_BAN', 'Sản phẩm đã được bán trong hóa đơn nên không xóa được; hãy chuyển sang ngừng bán (trang_thai = ngung_ban)');
  try {
    const anhCu = await repo.tenFileAnh(ma);
    const kq = await withTransaction(async conn => {
      if (!(await repo.khoaSanPham(ma, conn))) throw loiSanPhamKhongCo();
      if ((await repo.demChiTietHoaDon(ma, conn)) > 0) throw daBan();
      await repo.xoaCongThuc(ma, conn);
      await repo.xoaLienKetKhuyenMai(ma, conn);
      await repo.xoaSanPham(ma, conn);
      return { da_xoa: true };
    });
    await luuAnh.xoaAnh(anhCu);
    return kq;
  } catch (e) {
    throw e.errno === ERR_DANG_DUNG ? daBan() : e; // có order chen vào giữa lúc đang xóa
  }
}

// Cho module khác (kho: đặt công thức): khóa dòng sản phẩm (FOR UPDATE) trong transaction của họ; 404 nếu không có. Trả { ma_san_pham, ten_san_pham }.
async function khoaSanPham(ma, conn) {
  const sp = await repo.khoaSanPhamCoTen(ma, conn);
  if (!sp) throw loiSanPhamKhongCo();
  return sp;
}

module.exports = {
  fileMau, nhapExcel,
  khoaSanPham,
  dsDanhMuc, taoDanhMuc, suaDanhMuc, xoaDanhMuc,
  datAnhSanPham, xoaAnhSanPham, layMenu, layDanhSach, layNhieuSanPham, layChiTiet, taoSanPham, suaSanPham, xoaSanPham,
};

// san-pham – nhập sản phẩm từ file Excel (.xlsx) + dựng file mẫu. Phần đọc file và lập kế hoạch là hàm THUẦN (không đụng CSDL) nên test được không cần MySQL.
// Cột: Danh mục | Tên sản phẩm | Giá bán | Trạng thái (tùy chọn) | Mô tả (tùy chọn). Tìm dòng tiêu đề trong 15 dòng đầu theo tên cột (không phụ thuộc vị trí).
const ExcelJS = require('exceljs');

const TOI_DA_DONG = 500;
const FONT = 'Arial';
const CAC_COT = [
  { khoa: 'danh_muc', ten: 'Danh mục', bat_buoc: true },
  { khoa: 'ten', ten: 'Tên sản phẩm', bat_buoc: true },
  { khoa: 'gia', ten: 'Giá bán', bat_buoc: true },
  { khoa: 'trang_thai', ten: 'Trạng thái', bat_buoc: false },
  { khoa: 'mo_ta', ten: 'Mô tả', bat_buoc: false },
];

// Chuẩn hóa để so sánh: bỏ dấu (kể cả đ), thường hóa, gộp khoảng trắng
const chuanHoa = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim().replace(/\s+/g, ' ');

// Giá trị ô -> chuỗi (xử lý ô công thức, rich text, hyperlink)
function chuoiO(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map(r => r.text).join('');
    if ('result' in v) return chuoiO(v.result);
    if ('text' in v) return chuoiO(v.text);
    if (v instanceof Date) return v.toISOString();
  }
  return String(v);
}

// Giá: số, hoặc chuỗi kiểu "29.000", "29,000đ", "29000 VND". Chỉ nhận số nguyên đồng (dấu . , là phân tách nghìn).
function docGia(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  const s = chuoiO(v).trim();
  if (!s) return NaN;
  if (!/^[\d.,\s]+(đ|d|vnd|vnđ)?$/i.test(s)) return NaN;
  return Number(s.replace(/[^\d]/g, ''));
}

const TRANG_THAI = { 'dang ban': 'con_ban', con_ban: 'con_ban', 'con ban': 'con_ban', 'ngung ban': 'ngung_ban', ngung_ban: 'ngung_ban' };

// Đọc workbook -> { dong: [{ so_dong, danh_muc, ten, gia, trang_thai, mo_ta, loi: [] }] }. Ném Error có .thongBao nếu file không đúng mẫu.
async function docFile(buf) {
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buf); } catch { throw Object.assign(new Error('x'), { thongBao: 'File không phải Excel (.xlsx) hợp lệ.' }); }
  const ws = wb.getWorksheet('Sản phẩm') || wb.worksheets[0];
  if (!ws) throw Object.assign(new Error('x'), { thongBao: 'File Excel không có sheet nào.' });

  let hangTieuDe = 0; let viTri = {};
  for (let r = 1; r <= Math.min(15, ws.rowCount) && !hangTieuDe; r++) {
    const map = {};
    ws.getRow(r).eachCell({ includeEmpty: false }, (c, i) => { map[chuanHoa(chuoiO(c.value))] = i; });
    if (map[chuanHoa('Tên sản phẩm')]) { hangTieuDe = r; viTri = map; }
  }
  if (!hangTieuDe) throw Object.assign(new Error('x'), { thongBao: 'Không tìm thấy dòng tiêu đề có cột "Tên sản phẩm". Hãy dùng file mẫu.' });
  const thieu = CAC_COT.filter(c => c.bat_buoc && !viTri[chuanHoa(c.ten)]).map(c => c.ten);
  if (thieu.length) throw Object.assign(new Error('x'), { thongBao: `Thiếu cột bắt buộc: ${thieu.join(', ')}. Hãy dùng file mẫu.` });

  const dong = [];
  for (let r = hangTieuDe + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const lay = khoa => { const c = viTri[chuanHoa(CAC_COT.find(x => x.khoa === khoa).ten)]; return c ? row.getCell(c).value : null; };
    const o = { so_dong: r, danh_muc: chuoiO(lay('danh_muc')).trim(), ten: chuoiO(lay('ten')).trim(), gia_goc: lay('gia'), trang_thai_goc: chuoiO(lay('trang_thai')).trim(), mo_ta: chuoiO(lay('mo_ta')).trim(), loi: [] };
    if (!o.danh_muc && !o.ten && !chuoiO(o.gia_goc).trim() && !o.trang_thai_goc && !o.mo_ta) continue; // dòng trống
    if (dong.length >= TOI_DA_DONG) throw Object.assign(new Error('x'), { thongBao: `File có quá ${TOI_DA_DONG} dòng sản phẩm. Hãy chia nhỏ file.` });

    if (!o.danh_muc) o.loi.push('Thiếu danh mục');
    else if (o.danh_muc.length > 100) o.loi.push('Tên danh mục tối đa 100 ký tự');
    if (!o.ten) o.loi.push('Thiếu tên sản phẩm');
    else if (o.ten.length > 150) o.loi.push('Tên sản phẩm tối đa 150 ký tự');
    o.gia = docGia(o.gia_goc);
    if (Number.isNaN(o.gia)) o.loi.push('Giá bán phải là số (ví dụ 29000)');
    else if (o.gia < 0 || o.gia > 100000000) o.loi.push('Giá bán phải từ 0 đến 100.000.000');
    else if (!Number.isInteger(o.gia)) o.loi.push('Giá bán phải là số nguyên đồng');
    if (o.trang_thai_goc) {
      o.trang_thai = TRANG_THAI[chuanHoa(o.trang_thai_goc)] || TRANG_THAI[o.trang_thai_goc];
      if (!o.trang_thai) o.loi.push('Trạng thái chỉ nhận "Đang bán" hoặc "Ngừng bán"');
    }
    if (o.mo_ta.length > 500) o.loi.push('Mô tả tối đa 500 ký tự');
    dong.push(o);
  }
  if (!dong.length) throw Object.assign(new Error('x'), { thongBao: 'File không có dòng sản phẩm nào để nhập.' });
  return { dong };
}

// Lập kế hoạch từ các dòng đã đọc + dữ liệu hiện có. danhMuc: [{ma_danh_muc, ten_danh_muc}], hienCo: [{ma_san_pham, ma_danh_muc, ten_san_pham}], trung: 'bo_qua' | 'cap_nhat'.
// Sản phẩm "trùng" = cùng danh mục và cùng tên (không phân biệt hoa thường/dấu). Danh mục chưa có sẽ được tạo mới (danh_muc_moi).
function lapKeHoach(dong, danhMuc, hienCo, trung = 'bo_qua') {
  const dmTheoTen = new Map(danhMuc.map(d => [chuanHoa(d.ten_danh_muc), d]));
  const spTheoKhoa = new Map(hienCo.map(s => [`${s.ma_danh_muc}|${chuanHoa(s.ten_san_pham)}`, s]));
  const dmMoi = new Map();   // khóa chuẩn hóa -> tên hiển thị (lần gặp đầu)
  const trongFile = new Map();
  const chiTiet = dong.map(o => {
    const kq = { so_dong: o.so_dong, ten_danh_muc: o.danh_muc, ten_san_pham: o.ten, gia_ban: o.gia, trang_thai: o.trang_thai, mo_ta: o.mo_ta, loi: [...o.loi], hanh_dong: 'them', ma_san_pham: null };
    if (kq.loi.length) { kq.hanh_dong = 'loi'; return kq; }
    const kDm = chuanHoa(o.danh_muc);
    const dm = dmTheoTen.get(kDm);
    const khoaTrong = `${kDm}|${chuanHoa(o.ten)}`;
    if (trongFile.has(khoaTrong)) { kq.loi.push(`Trùng với dòng ${trongFile.get(khoaTrong)} trong file`); kq.hanh_dong = 'loi'; return kq; }
    trongFile.set(khoaTrong, o.so_dong);
    if (!dm) { if (!dmMoi.has(kDm)) dmMoi.set(kDm, o.danh_muc); return kq; }
    kq.ma_danh_muc = dm.ma_danh_muc;
    const co = spTheoKhoa.get(`${dm.ma_danh_muc}|${chuanHoa(o.ten)}`);
    if (co) { kq.ma_san_pham = co.ma_san_pham; kq.hanh_dong = trung === 'cap_nhat' ? 'cap_nhat' : 'bo_qua'; }
    return kq;
  });
  const dem = h => chiTiet.filter(c => c.hanh_dong === h).length;
  return { chi_tiet: chiTiet, danh_muc_moi: [...dmMoi.values()], so_dong: chiTiet.length, se_them: dem('them'), se_cap_nhat: dem('cap_nhat'), bo_qua: dem('bo_qua'), so_loi: dem('loi') };
}

// File mẫu: dòng 1-3 hướng dẫn + ví dụ (KHÔNG phải dữ liệu), dòng 5 tiêu đề, từ dòng 6 nhập sản phẩm. Sheet "Danh mục" liệt kê danh mục hiện có (chọn từ danh sách; gõ tên mới thì sẽ tạo danh mục mới).
async function dungFileMau(danhMuc) {
  const wb = new ExcelJS.Workbook(); wb.creator = 'Hệ thống quản lý quán cà phê';
  const ws = wb.addWorksheet('Sản phẩm', { views: [{ state: 'frozen', ySplit: 5 }] });
  const dmWs = wb.addWorksheet('Danh mục');
  dmWs.getCell('A1').value = 'Danh mục hiện có'; dmWs.getCell('A1').font = { name: FONT, bold: true }; dmWs.getColumn(1).width = 30;
  danhMuc.forEach((d, i) => { dmWs.getCell(i + 2, 1).value = d.ten_danh_muc; dmWs.getCell(i + 2, 1).font = { name: FONT }; });

  const ghi = (hang, text, kieu) => { ws.mergeCells(hang, 1, hang, 5); const c = ws.getCell(hang, 1); c.value = text; c.font = { name: FONT, ...kieu }; c.alignment = { wrapText: true, vertical: 'top' }; };
  ghi(1, 'NHẬP SẢN PHẨM TỪ EXCEL', { size: 14, bold: true });
  ghi(2, 'Điền từ dòng 6 trở xuống, mỗi dòng một sản phẩm. Bắt buộc: Danh mục, Tên sản phẩm, Giá bán (số nguyên, đồng). Trạng thái để trống = Đang bán. Danh mục chưa có sẽ được tạo mới. Sản phẩm trùng (cùng danh mục + tên) sẽ bị bỏ qua hoặc cập nhật tùy lựa chọn khi nhập.', { size: 10, color: { argb: 'FF555555' } });
  ghi(3, 'Ví dụ (chỉ để tham khảo, không được nhập): Cà phê | Cà phê sữa đá | 29000 | Đang bán | Đậm vị, ít ngọt', { size: 10, italic: true, color: { argb: 'FF777777' } });
  ws.getRow(2).height = 44;
  CAC_COT.forEach((c, i) => {
    const o = ws.getCell(5, i + 1); o.value = c.ten;
    o.font = { name: FONT, bold: true, color: { argb: 'FFFFFFFF' } };
    o.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.bat_buoc ? 'FF5B3A29' : 'FF8C7B6E' } };
    ws.getColumn(i + 1).width = [24, 34, 14, 16, 40][i];
  });
  for (let r = 6; r < 6 + TOI_DA_DONG; r++) {
    ws.getCell(r, 3).numFmt = '#,##0';
    ws.getCell(r, 4).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Đang bán,Ngừng bán"'] };
    if (danhMuc.length) ws.getCell(r, 1).dataValidation = { type: 'list', allowBlank: true, showErrorMessage: true, errorStyle: 'warning', error: 'Danh mục này chưa có, sẽ được tạo mới khi nhập.', formulae: [`'Danh mục'!$A$2:$A$${danhMuc.length + 1}`] };
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

module.exports = { docFile, lapKeHoach, dungFileMau, chuanHoa, TOI_DA_DONG };

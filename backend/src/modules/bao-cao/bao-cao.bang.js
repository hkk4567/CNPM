// bao-cao – NGUỒN SỐ LIỆU DUY NHẤT cho file xuất (Excel và PDF). Hàm THUẦN (không đụng CSDL), test được không cần MySQL.
// Từ kết quả service dựng ra 7 bảng (mỗi bảng = một tab báo cáo) với MỌI giá trị đã tính sẵn: dòng, cột tính (hạng, trung bình, tỷ lệ, chênh lệch) và dòng Tổng.
// Excel dùng bảng này làm giá trị đệm (cached result) cho các ô công thức, PDF in thẳng bảng này -> hai file khớp nhau từng con số.
// kieu cột: 'chu' | 'so' | 'tien' | 'tien_am' (có thể âm) | 'phan_tram' (lưu dạng phân số 0..1). tong cột: 'sum' = cộng cột, 'ty_so' = (cột tiền tổng) / (cột số đơn tổng).

const PHUONG_THUC = { tien_mat: 'Tiền mặt', chuyen_khoan: 'Chuyển khoản', vi: 'Ví điện tử' };
const TEN_NHOM = { ngay: 'Ngày', tuan: 'Tuần', thang: 'Tháng', quy: 'Quý', nam: 'Năm' };

// Nhãn kỳ đọc được: giống web (utils/format.js nhanKyDai). Tuần = ngày thứ Hai đầu tuần.
const ddmm = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const congNgay = (s, n) => { const d = new Date(`${s}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function nhanKy(ky, nhom) {
  if (nhom === 'nam') return `Năm ${ky}`;
  if (nhom === 'quy') return `Quý ${ky.slice(6)}/${ky.slice(0, 4)}`;
  if (nhom === 'thang') return `Tháng ${ky.slice(5, 7)}/${ky.slice(0, 4)}`;
  if (nhom === 'tuan') return `Tuần ${ddmm(ky)} – ${ddmm(congNgay(ky, 6))}/${congNgay(ky, 6).slice(0, 4)}`;
  return `${ddmm(ky)}/${ky.slice(0, 4)}`;
}
const nhanKhoang = ({ tu_ngay, den_ngay }) => {
  const d = s => s.split('-').reverse().join('/');
  if (tu_ngay && den_ngay) return `Từ ${d(tu_ngay)} đến ${d(den_ngay)}`;
  if (tu_ngay) return `Từ ${d(tu_ngay)} trở đi`;
  if (den_ngay) return `Đến hết ${d(den_ngay)}`;
  return 'Tất cả thời gian';
};

// ĐIỀN KỲ TRỐNG: kỳ không có số liệu vẫn hiện, giá trị = 0 (chỉ cho file xuất; web giữ nguyên).
// Khoảng điền = từ kỳ chứa tu_ngay đến kỳ chứa den_ngay; thiếu đầu nào thì lấy theo kỳ đầu/cuối có dữ liệu; không có dữ liệu và thiếu đầu nào -> không điền.
// Gom theo ngày chỉ điền khi khoảng <= 92 ngày (tránh hàng trăm dòng 0). Nhãn kỳ cùng định dạng với repository: ngày/tuần 'YYYY-MM-DD' (tuần = thứ Hai), tháng 'YYYY-MM', quý 'YYYY-Qn', năm 'YYYY'.
const SO_NGAY_DIEN_TOI_DA = 92;
const p2 = n => String(n).padStart(2, '0');
function kyCuaNgay(d, nhom) {
  if (nhom === 'nam') return d.slice(0, 4);
  if (nhom === 'quy') return `${d.slice(0, 4)}-Q${Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1}`;
  if (nhom === 'thang') return d.slice(0, 7);
  if (nhom === 'tuan') { const t = new Date(`${d}T12:00:00Z`); const lui = (t.getUTCDay() + 6) % 7; return congNgay(d, -lui); }
  return d;
}
function batDauKy(ky, nhom) {
  if (nhom === 'nam') return `${ky}-01-01`;
  if (nhom === 'quy') return `${ky.slice(0, 4)}-${p2((Number(ky.slice(6)) - 1) * 3 + 1)}-01`;
  if (nhom === 'thang') return `${ky}-01`;
  return ky;
}
function kyKeTiep(ky, nhom) {
  if (nhom === 'ngay') return congNgay(ky, 1);
  if (nhom === 'tuan') return congNgay(ky, 7);
  if (nhom === 'nam') return String(Number(ky) + 1);
  if (nhom === 'thang') { let y = Number(ky.slice(0, 4)); let m = Number(ky.slice(5, 7)) + 1; if (m > 12) { m = 1; y++; } return `${y}-${p2(m)}`; }
  let y = Number(ky.slice(0, 4)); let q = Number(ky.slice(6)) + 1; if (q > 4) { q = 1; y++; }
  return `${y}-Q${q}`;
}
function dienKyTrong(rows, loc, nhom, trong) {
  const co = rows.map(r => r.ky).sort();
  const dau = loc.tu_ngay ? kyCuaNgay(loc.tu_ngay, nhom) : co[0];
  const cuoi = loc.den_ngay ? kyCuaNgay(loc.den_ngay, nhom) : co[co.length - 1];
  if (dau === undefined || cuoi === undefined || dau > cuoi) return rows;
  if (nhom === 'ngay') {
    const soNgay = (new Date(`${batDauKy(cuoi, nhom)}T12:00:00Z`) - new Date(`${batDauKy(dau, nhom)}T12:00:00Z`)) / 86400000 + 1;
    if (soNgay > SO_NGAY_DIEN_TOI_DA) return rows;
  }
  const map = new Map();
  for (const r of rows) map.set(r.ky, [...(map.get(r.ky) || []), r]);   // giữ MỌI dòng có sẵn (không gộp/bỏ dòng trùng kỳ)
  const kq = [];
  for (let k = dau, n = 0; k <= cuoi && n < 5000; k = kyKeTiep(k, nhom), n++) kq.push(...(map.get(k) || [trong(k)]));
  for (const r of rows) if (r.ky < dau || r.ky > cuoi) kq.push(r);   // an toàn: dữ liệu nằm ngoài khoảng vẫn giữ
  return kq.sort((a, b) => (a.ky < b.ky ? -1 : a.ky > b.ky ? 1 : 0));   // sort ổn định: dòng cùng kỳ giữ thứ tự cũ
}

const cong = (rows, i) => rows.reduce((t, r) => t + r[i], 0);
const chia = (tu, mau) => (mau === 0 ? 0 : tu / mau);

// cot: [{ tieuDe, kieu, rong, tong? }]; dong: mảng các dòng (mỗi dòng là mảng giá trị theo cột); tong: dòng Tổng (nhãn 'Tổng' ở cột chữ đầu tiên) hoặc null nếu bảng rỗng/không có cột cần tổng.
function dungMotBang({ ma, tieuDe, ghiChu, cot, dong }) {
  const coTong = dong.length > 0 && cot.some(c => c.tong);
  let tong = null;
  if (coTong) {
    const viTriNhan = Math.max(0, cot.findIndex(c => c.kieu === 'chu'));   // nhãn 'Tổng' nằm ở cột chữ đầu tiên (cột Hạng là số nên không đặt chữ vào đó)
    tong = cot.map((c, i) => {
      if (i === viTriNhan) return 'Tổng';
      if (c.tong === 'sum') return cong(dong, i);
      return null;                    // 'ty_so' được dungBangTB điền sau (cần tổng của hai cột khác)
    });
  }
  return { ma, tieuDe, ghiChu, cot, dong, tong };
}

// du_lieu: { doanhThu, banChay, danhMuc, phuongThuc, chiPhi, nhanVien, khachHang } (kết quả service); loc: { tu_ngay, den_ngay, nhom, top }
function dungBang(du_lieu, loc) {
  const nhom = loc.nhom || 'ngay';
  const top = loc.top || 10;
  const ten = TEN_NHOM[nhom];
  const bang = [];
  const doanhThuKy = dienKyTrong(du_lieu.doanhThu, loc, nhom, ky => ({ ky, so_don: 0, doanh_thu: 0 }));
  const chiPhiKy = dienKyTrong(du_lieu.chiPhi, loc, nhom, ky => ({ ky, doanh_thu: 0, chi_phi_nhap: 0 }));

  // Bảng có cột "trung bình mỗi đơn" (= doanh thu / số đơn): tong 'ty_so' lấy tổng doanh thu / tổng số đơn
  const trungBinh = { tieuDe: 'Trung bình mỗi đơn', kieu: 'tien', rong: 20, tong: 'ty_so' };
  const dungBangTB = (cfg, rows) => {
    const dong = rows.map(r => [...cfg.dau(r), r.so_don, cfg.tien(r), chia(cfg.tien(r), r.so_don)]);
    const b = dungMotBang({ ...cfg.meta, dong, cot: cfg.cot });
    if (b.tong) b.tong[b.tong.length - 1] = chia(b.tong[b.tong.length - 2], b.tong[b.tong.length - 3]);
    return b;
  };
  bang.push(dungBangTB({
    meta: { ma: 'doanh-thu', tieuDe: `Doanh thu theo ${ten.toLowerCase()}`, ghiChu: 'Chỉ tính hóa đơn đã thanh toán, theo ngày thanh toán. Đơn vị: đồng.' },
    cot: [{ tieuDe: ten, kieu: 'chu', rong: 26 }, { tieuDe: 'Số đơn', kieu: 'so', rong: 12, tong: 'sum' }, { tieuDe: 'Doanh thu', kieu: 'tien', rong: 18, tong: 'sum' }, trungBinh],
    dau: r => [nhanKy(r.ky, nhom)], tien: r => r.doanh_thu,
  }, doanhThuKy));

  bang.push(dungMotBang({
    ma: 'san-pham', tieuDe: `Top ${top} sản phẩm bán chạy`, ghiChu: 'Xếp theo số lượng bán. Doanh thu đã trừ giảm giá.',
    cot: [{ tieuDe: 'Hạng', kieu: 'so', rong: 8, can: 'giua' }, { tieuDe: 'Sản phẩm', kieu: 'chu', rong: 34 }, { tieuDe: 'Số lượng', kieu: 'so', rong: 12, tong: 'sum' }, { tieuDe: 'Doanh thu', kieu: 'tien', rong: 18, tong: 'sum' }],
    dong: du_lieu.banChay.map((r, j) => [j + 1, r.ten_san_pham, r.so_luong, r.doanh_thu]),
  }));

  const tongDm = du_lieu.danhMuc.reduce((t, r) => t + r.doanh_thu, 0);
  bang.push(dungMotBang({
    ma: 'danh-muc', tieuDe: 'Doanh thu theo danh mục', ghiChu: 'Doanh thu tính từ từng dòng món (số lượng × đơn giá − giảm giá).',
    cot: [{ tieuDe: 'Danh mục', kieu: 'chu', rong: 30 }, { tieuDe: 'Doanh thu', kieu: 'tien', rong: 18, tong: 'sum' }, { tieuDe: 'Tỷ lệ', kieu: 'phan_tram', rong: 12, tong: 'sum' }],
    dong: du_lieu.danhMuc.map(r => [r.ten_danh_muc, r.doanh_thu, chia(r.doanh_thu, tongDm)]),
  }));

  bang.push(dungMotBang({
    ma: 'thanh-toan', tieuDe: 'Doanh thu theo phương thức thanh toán', ghiChu: 'Hóa đơn cũ chưa ghi phương thức được tính là tiền mặt.',
    cot: [{ tieuDe: 'Phương thức', kieu: 'chu', rong: 24 }, { tieuDe: 'Số đơn', kieu: 'so', rong: 12, tong: 'sum' }, { tieuDe: 'Tổng tiền', kieu: 'tien', rong: 18, tong: 'sum' }],
    dong: du_lieu.phuongThuc.map(r => [PHUONG_THUC[r.phuong_thuc] || r.phuong_thuc, r.so_don, r.tong_tien]),
  }));

  bang.push(dungMotBang({
    ma: 'chi-phi', tieuDe: `Chi phí nhập và doanh thu theo ${ten.toLowerCase()}`, ghiChu: 'Chênh lệch = doanh thu − chi phí nhập hàng.',
    cot: [{ tieuDe: ten, kieu: 'chu', rong: 26 }, { tieuDe: 'Doanh thu', kieu: 'tien', rong: 18, tong: 'sum' }, { tieuDe: 'Chi phí nhập', kieu: 'tien', rong: 18, tong: 'sum' }, { tieuDe: 'Chênh lệch', kieu: 'tien_am', rong: 18, tong: 'sum' }],
    dong: chiPhiKy.map(r => [nhanKy(r.ky, nhom), r.doanh_thu, r.chi_phi_nhap, r.doanh_thu - r.chi_phi_nhap]),
  }));

  bang.push(dungBangTB({
    meta: { ma: 'nhan-vien', tieuDe: 'Doanh thu theo nhân viên', ghiChu: 'Doanh thu tính cho nhân viên nhập order của hóa đơn.' },
    cot: [{ tieuDe: 'Nhân viên', kieu: 'chu', rong: 30 }, { tieuDe: 'Số đơn', kieu: 'so', rong: 12, tong: 'sum' }, { tieuDe: 'Doanh thu', kieu: 'tien', rong: 18, tong: 'sum' }, trungBinh],
    dau: r => [r.ho_ten], tien: r => r.doanh_thu,
  }, du_lieu.nhanVien));

  bang.push(dungMotBang({
    ma: 'khach-hang', tieuDe: `Top ${top} khách hàng theo tổng chi tiêu`, ghiChu: 'Khách vãng lai (không có số điện thoại) không được tính.',
    cot: [{ tieuDe: 'Hạng', kieu: 'so', rong: 8, can: 'giua' }, { tieuDe: 'Khách hàng', kieu: 'chu', rong: 28 }, { tieuDe: 'Số điện thoại', kieu: 'chu', rong: 16 }, { tieuDe: 'Số đơn', kieu: 'so', rong: 12, tong: 'sum' }, { tieuDe: 'Tổng chi tiêu', kieu: 'tien', rong: 18, tong: 'sum' }],
    dong: du_lieu.khachHang.map((r, j) => [j + 1, r.ten, r.so_dien_thoai, r.so_don, r.tong_chi_tieu]),
  }));
  return bang;
}

// Số tổng hợp cho phần đầu báo cáo (thẻ số liệu PDF, sheet Tổng quan Excel): chỉ ĐỌC dòng Tổng của hai bảng đã dựng, không tính lại số nào. Bảng rỗng -> 0.
function tomTat(bang) {
  const b = Object.fromEntries(bang.map(x => [x.ma, x]));
  const lay = (ma, i) => (b[ma] && b[ma].tong && b[ma].tong[i]) || 0;
  return { so_don: lay('doanh-thu', 1), doanh_thu: lay('doanh-thu', 2), trung_binh: lay('doanh-thu', 3), chi_phi: lay('chi-phi', 2), chenh_lech: lay('chi-phi', 3) };
}

module.exports = { dungBang, tomTat, dienKyTrong, nhanKy, nhanKhoang, TEN_NHOM, PHUONG_THUC };

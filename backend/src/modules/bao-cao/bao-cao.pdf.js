// bao-cao – dựng file PDF (khổ A4 ngang, để in) từ CÙNG bảng số liệu với Excel (bao-cao.bang.js): không tự tính lại số nào.
// Hàm cho ra Buffer, không đụng CSDL nên test được không cần MySQL. Font DejaVu Sans (assets/fonts) để in đủ dấu tiếng Việt.
// Bố cục: dải tiêu đề màu nâu -> 5 thẻ số tổng hợp -> các bảng đánh số (rộng vừa đủ, hàng xen kẽ, dòng Tổng nổi bật) -> chân trang "Trang x/y".
const path = require('path');
const PDFDocument = require('pdfkit');
const { dungBang, tomTat, nhanKhoang, TEN_NHOM } = require('./bao-cao.bang');

const FONT_DIR = path.join(__dirname, '..', '..', '..', 'assets', 'fonts');
const THUONG = path.join(FONT_DIR, 'DejaVuSans.ttf');
const DAM = path.join(FONT_DIR, 'DejaVuSans-Bold.ttf');
const MAU = { dau: '#5B3A29', dauNhat: '#7A5240', chu: '#222222', phu: '#6B6B6B', mo: '#A0A0A0', ke: '#E3D9D1', soLe: '#F7F2EE', tong: '#EFE6DF', am: '#B3261E', chuDau: '#EADFD6' };
const LE = 36;
const CO = 9;           // cỡ chữ thân bảng
const DEM = 5;          // đệm trên/dưới ô
const DEM_NGANG = 8;    // đệm trái/phải ô
const HE_SO_RONG = 8.5; // pt cho mỗi đơn vị `rong` của cột: bảng không bị kéo giãn hết bề ngang trang
const CAO_DAI = 70;     // dải tiêu đề đầu trang 1

// Hiển thị số GIỐNG Excel: làm tròn nửa ra xa số 0 như định dạng #,##0; phần trăm 0.0%. Dấu chấm ngăn nghìn, dấu phẩy thập phân (kiểu Việt Nam).
const lamTron = x => Math.sign(x) * Math.round(Math.abs(x));
const nghin = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
function dinhDang(v, kieu) {
  if (v === null || v === undefined) return '';
  if (kieu === 'chu' || typeof v === 'string') return String(v);   // chữ (kể cả nhãn 'Tổng') in nguyên, không ép thành số
  if (kieu === 'phan_tram') return `${(Math.round(v * 1000) / 10).toFixed(1).replace('.', ',')}%`;
  const r = lamTron(v);
  return (r < 0 ? '-' : '') + nghin(String(Math.abs(r)));
}

function dungPdf(du_lieu, loc) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: LE, bufferPages: true, info: { Title: 'Báo cáo quán cà phê', Author: 'Hệ thống quản lý quán cà phê' } });
  const chunks = [];
  doc.on('data', c => chunks.push(c));
  const xong = new Promise((ok, loi) => { doc.on('end', () => ok(Buffer.concat(chunks))); doc.on('error', loi); });

  const rongTrang = doc.page.width - 2 * LE;
  const duoi = () => doc.page.height - LE - 18; // chừa chỗ cho chân trang
  const nhom = loc.nhom || 'ngay';
  const bang = dungBang(du_lieu, loc);
  const xuatLuc = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

  // ---- Dải tiêu đề ----
  doc.rect(0, 0, doc.page.width, CAO_DAI).fill(MAU.dau);
  doc.font(DAM).fontSize(20).fillColor('#FFFFFF').text('BÁO CÁO QUÁN CÀ PHÊ', LE, 17, { lineBreak: false });
  doc.font(THUONG).fontSize(10).fillColor(MAU.chuDau).text(`${nhanKhoang(loc)}  ·  Gom theo ${TEN_NHOM[nhom].toLowerCase()}  ·  Top ${loc.top || 10}`, LE, 45, { lineBreak: false });
  doc.font(THUONG).fontSize(9).fillColor(MAU.chuDau).text(`Xuất lúc ${xuatLuc}`, LE, 20, { width: rongTrang, align: 'right', lineBreak: false });

  // ---- 5 thẻ số tổng hợp ----
  const tt = tomTat(bang);
  const the = [
    ['Doanh thu', `${dinhDang(tt.doanh_thu, 'tien')} đ`, false],
    ['Số đơn', dinhDang(tt.so_don, 'so'), false],
    ['Trung bình mỗi đơn', `${dinhDang(tt.trung_binh, 'tien')} đ`, false],
    ['Chi phí nhập', `${dinhDang(tt.chi_phi, 'tien')} đ`, false],
    ['Chênh lệch', `${dinhDang(tt.chenh_lech, 'tien_am')} đ`, tt.chenh_lech < 0],
  ];
  const KHE = 10; const wThe = (rongTrang - KHE * (the.length - 1)) / the.length; const hThe = 50; const yThe = CAO_DAI + 16;
  the.forEach(([nhan, giaTri, am], i) => {
    const x = LE + i * (wThe + KHE);
    doc.roundedRect(x, yThe, wThe, hThe, 5).fillAndStroke(MAU.soLe, MAU.ke);
    doc.rect(x, yThe + 8, 3, hThe - 16).fill(MAU.dau);
    doc.font(THUONG).fontSize(8.5).fillColor(MAU.phu).text(nhan, x + 12, yThe + 9, { width: wThe - 20, lineBreak: false });
    let co = 15; doc.font(DAM).fontSize(co);
    while (co > 9 && doc.widthOfString(giaTri) > wThe - 20) { co -= 0.5; doc.fontSize(co); }
    doc.fillColor(am ? MAU.am : MAU.dau).text(giaTri, x + 12, yThe + 25, { width: wThe - 20, lineBreak: false });
  });
  doc.y = yThe + hThe + 18;

  const cao = (cot, o, kieu) => { doc.font(kieu).fontSize(CO); return Math.max(...o.map((t, i) => doc.heightOfString(t, { width: cot[i].w - 2 * DEM_NGANG }))) + 2 * DEM; };
  const canLe = c => (c.kieu === 'chu' ? 'left' : c.can === 'giua' ? 'center' : 'right');

  // opts: dam, nen (màu nền), trang (chữ trắng), vienTren, vienDuoi, mau(i) -> màu chữ riêng của ô i
  function veDong(cot, o, y, x0, wBang, { dam = false, nen, trang = false, vienTren = false, vienDuoi = true, mau } = {}) {
    const h = cao(cot, o, dam ? DAM : THUONG);
    if (nen) doc.rect(x0, y, wBang, h).fill(nen);
    if (vienDuoi) doc.moveTo(x0, y + h).lineTo(x0 + wBang, y + h).lineWidth(0.5).strokeColor(MAU.ke).stroke();
    if (vienTren) doc.moveTo(x0, y).lineTo(x0 + wBang, y).lineWidth(1.2).strokeColor(MAU.dau).stroke();
    doc.font(dam ? DAM : THUONG).fontSize(CO);
    let x = x0;
    cot.forEach((c, i) => {
      doc.fillColor(trang ? '#FFFFFF' : (mau && mau(i)) || MAU.chu);
      doc.text(o[i], x + DEM_NGANG, y + DEM, { width: c.w - 2 * DEM_NGANG, align: canLe(c) });
      x += c.w;
    });
    return h;
  }

  bang.forEach((b, k) => {
    const tongRong = b.cot.reduce((t, c) => t + c.rong, 0);
    const heSo = Math.min(HE_SO_RONG, rongTrang / tongRong);
    const cot = b.cot.map(c => ({ ...c, w: c.rong * heSo }));
    const wBang = cot.reduce((t, c) => t + c.w, 0);
    const tieuDeCot = cot.map(c => c.tieuDe);
    const veTieuDeCot = y => veDong(cot, tieuDeCot, y, LE, wBang, { dam: true, nen: MAU.dauNhat, trang: true, vienDuoi: false });
    // Bảng vừa một trang mà chỗ còn lại không đủ -> sang trang mới để không bị cắt đôi; bảng dài hơn một trang thì cho chảy nhưng tiêu đề + vài dòng đầu phải cùng trang.
    const hCotDau = cao(cot, tieuDeCot, DAM);
    const oTong = b.tong ? b.tong.map((v, i) => dinhDang(v, cot[i].kieu)) : null;
    const hTong = oTong ? cao(cot, oTong, DAM) : 0;
    const hDong = b.dong.map(r => cao(cot, r.map((v, i) => dinhDang(v, cot[i].kieu)), THUONG));
    const hCaBang = 36 + hCotDau + (b.dong.length ? hDong.reduce((t, h) => t + h, 0) : CO + 3 * DEM) + hTong;
    if (hCaBang <= duoi() - LE ? doc.y + hCaBang > duoi() : doc.y + 36 + hCotDau + 3 * (hDong[0] || 20) + hTong > duoi()) doc.addPage();
    const yTieuDe = doc.y;
    doc.rect(LE, yTieuDe + 1, 3, 14).fill(MAU.dau);
    doc.font(DAM).fontSize(12).fillColor(MAU.dau).text(`${k + 1}. ${b.tieuDe}`, LE + 10, yTieuDe, { lineBreak: false });
    doc.font(THUONG).fontSize(8.5).fillColor(MAU.phu).text(b.ghiChu, LE + 10, yTieuDe + 17, { lineBreak: false });
    let y = yTieuDe + 36;
    y += veTieuDeCot(y);
    if (!b.dong.length) {
      doc.rect(LE, y, wBang, CO + 3 * DEM).fill(MAU.soLe);
      doc.font(THUONG).fontSize(CO).fillColor(MAU.phu).text('Không có dữ liệu trong khoảng này.', LE + DEM_NGANG, y + DEM + 1, { lineBreak: false });
      y += CO + 3 * DEM;
    }
    // số 0 mờ đi, số âm (cột tien_am) đỏ
    const mauO = (r, rong) => i => {
      const v = r[i]; const kieu = cot[i].kieu;
      if (typeof v !== 'number' || kieu === 'chu') return undefined;
      if (v < 0 && kieu === 'tien_am') return MAU.am;
      if (v === 0 && !rong) return MAU.mo;
      return undefined;
    };
    b.dong.forEach((r, j) => {
      const o = r.map((v, i) => dinhDang(v, cot[i].kieu));
      const giuCungTong = j === b.dong.length - 1 ? hTong : 0;   // dòng cuối luôn đi cùng dòng Tổng, không để Tổng lẻ sang trang sau
      if (y + cao(cot, o, THUONG) + giuCungTong > duoi()) { doc.addPage(); y = LE; y += veTieuDeCot(y); }   // sang trang: lặp lại tiêu đề cột
      y += veDong(cot, o, y, LE, wBang, { nen: j % 2 ? MAU.soLe : undefined, mau: mauO(r, false) });
    });
    if (b.tong) {
      if (y + hTong > duoi()) { doc.addPage(); y = LE; y += veTieuDeCot(y); }   // chỉ xảy ra khi bảng không có dòng dữ liệu
      y += veDong(cot, oTong, y, LE, wBang, { dam: true, nen: MAU.tong, vienTren: true, mau: mauO(b.tong, true) });
    }
    doc.y = y + 22;
  });

  // chân trang: "Báo cáo quán cà phê · khoảng ngày" bên trái, "Trang x/y" bên phải (viết sau khi biết tổng số trang)
  const { start, count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(start + i);
    const le = doc.page.margins.bottom; doc.page.margins.bottom = 0;
    const yc = doc.page.height - LE + 2;
    doc.moveTo(LE, yc - 4).lineTo(LE + rongTrang, yc - 4).lineWidth(0.5).strokeColor(MAU.ke).stroke();
    doc.font(THUONG).fontSize(8).fillColor(MAU.phu)
      .text(`Báo cáo quán cà phê · ${nhanKhoang(loc)}`, LE, yc, { width: rongTrang / 2, align: 'left', lineBreak: false })
      .text(`Trang ${i + 1}/${count}`, LE + rongTrang / 2, yc, { width: rongTrang / 2, align: 'right', lineBreak: false });
    doc.page.margins.bottom = le;
  }
  doc.end();
  return xong;
}

module.exports = { dungPdf, dinhDang };

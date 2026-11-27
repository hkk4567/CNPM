// Khoảng thời gian DÙNG CHUNG cho Hóa đơn và Báo cáo: Năm / Quý / Tháng / 3-6-9-12 tháng đầu năm / Từ ngày – đến ngày. Hàm thuần (không phụ thuộc React) để test được.
// loc = { kieu: 'nam'|'quy'|'thang'|'so_thang'|'khoang', nam, quy (1-4), thang (1-12), so_thang (3|6|9|12 = N tháng đầu của năm), tu, den } ('tu'/'den' dạng YYYY-MM-DD, để trống = không giới hạn)
const hai = n => String(n).padStart(2, '0');
export const ngayCuoiThang = (nam, thang) => new Date(nam, thang, 0).getDate(); // thang 1-12; xử lý đúng năm nhuận
const dmy = s => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };

// Mặc định: NĂM HIỆN HÀNH (kiểu 'nam'); quý/tháng hiện hành làm sẵn để khi bấm sang Quý/Tháng thì ra kỳ hiện tại; khoảng tự chọn: 01/01 → hôm nay
export function locMacDinh(homNay) {
  const [y, m] = homNay.split('-').map(Number);
  return { kieu: 'nam', nam: y, quy: Math.ceil(m / 3), thang: m, so_thang: 6, tu: `${y}-01-01`, den: homNay };
}

// -> { tu_ngay, den_ngay, nhan, sai } ; sai = thông báo lỗi nếu khoảng tự chọn có từ ngày sau đến ngày (khi đó không nên gọi API)
export function tinhKhoang(loc) {
  const { kieu, nam, quy, thang, so_thang, tu, den } = loc;
  if (kieu === 'nam') return { tu_ngay: `${nam}-01-01`, den_ngay: `${nam}-12-31`, nhan: `Năm ${nam}`, sai: null };
  if (kieu === 'quy') {
    const thangDau = (quy - 1) * 3 + 1; const thangCuoi = thangDau + 2;
    return { tu_ngay: `${nam}-${hai(thangDau)}-01`, den_ngay: `${nam}-${hai(thangCuoi)}-${hai(ngayCuoiThang(nam, thangCuoi))}`, nhan: `Quý ${quy} năm ${nam}`, sai: null };
  }
  if (kieu === 'so_thang') { // N tháng ĐẦU của năm đã chọn: 3 = T1-T3, 6 = T1-T6, 9 = T1-T9, 12 = cả năm
    return { tu_ngay: `${nam}-01-01`, den_ngay: `${nam}-${hai(so_thang)}-${hai(ngayCuoiThang(nam, so_thang))}`, nhan: `${so_thang} tháng đầu năm ${nam}`, sai: null };
  }
  if (kieu === 'thang') {
    return { tu_ngay: `${nam}-${hai(thang)}-01`, den_ngay: `${nam}-${hai(thang)}-${hai(ngayCuoiThang(nam, thang))}`, nhan: `Tháng ${thang}/${nam}`, sai: null };
  }
  const sai = tu && den && tu > den ? 'Từ ngày không được sau đến ngày' : null;
  const nhan = tu && den ? `${dmy(tu)} – ${dmy(den)}` : tu ? `Từ ${dmy(tu)}` : den ? `Đến ${dmy(den)}` : 'Mọi ngày';
  return { tu_ngay: tu || undefined, den_ngay: den || undefined, nhan, sai };
}

// Khoảng này có gồm ngày hôm nay không (đang có order mới liên tục -> cache ngắn)?
export const gomHomNay = (k, homNay) => (!k.tu_ngay || k.tu_ngay <= homNay) && (!k.den_ngay || k.den_ngay >= homNay);

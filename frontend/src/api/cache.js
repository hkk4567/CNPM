// Cache dữ liệu API phía trình duyệt (thuật toán A + B trong kế hoạch tối ưu). KHÔNG phụ thuộc React để test bằng `node --test`.
//
// Mỗi mục cache gắn với một KHÓA (đường dẫn + tham số đã chuẩn hóa, gồm cả số trang và từ khóa) và giữ:
//   data (kết quả lần tải gần nhất), luc (thời điểm tải), cu (đã bị vô hiệu hóa), nhan (các nhãn để vô hiệu hóa theo nhóm),
//   dangGoi (request đang bay, để gộp), lan (số thứ tự lần gọi mới nhất, để bỏ kết quả của lần gọi cũ), nguoiNghe.
//
// lay(khoa, ham, { ttl, nhan, ep }):
//   còn tươi (có data, chưa vô hiệu hóa, tuổi < ttl)  -> trả data ngay, KHÔNG gọi ham
//   đang có request cùng khóa                          -> dùng chung promise đó (gộp request)
//   hết hạn / bị vô hiệu hóa / chưa có / ep = true     -> gọi ham; kết quả lần gọi mới nhất được lưu
// Phần "hiện dữ liệu cũ ngay, làm mới nền" (stale-while-revalidate) do hook useApi làm bằng doc() + cu().
// Phân biệt 2 loại "cũ": HẾT HẠN (có thể vẫn đúng -> hiện tạm rồi làm mới nền) và BỊ VÔ HIỆU HÓA do vừa ghi (biết chắc là sai -> không hiện).
// Lỗi KHÔNG được lưu: dữ liệu cũ (nếu có) vẫn giữ nguyên, lần sau gọi lại.

export const TTL = { NGAN: 15_000, VUA: 60_000, DAI: 300_000 }; // 15 giây / 1 phút / 5 phút

// Khi backend xác nhận dữ liệu chưa đổi (api/dong-bo.js) thì mục cache được gia hạn thêm, nhưng tổng tuổi không quá mức này (lưới an toàn: nếu có ghi mà
// bộ đếm không thấy, ví dụ sửa tay CSDL hay backend chạy nhiều tiến trình, thì dữ liệu cũ cũng không sống quá 10 phút).
let TUOI_TOI_DA = 600_000;
export const datTuoiToiDa = n => { TUOI_TOI_DA = n; };

// dong-bo.js đăng ký hàm trả true nếu LÚC NÀY đã có mốc phiên bản từ backend. Mục cache chỉ được gia hạn nếu lần tải của nó BẮT ĐẦU sau khi có mốc
// (nếu không thì không biết có ghi nào xen giữa lần tải và mốc hay không).
let coMocDongBo = () => false;
export const datCoMocDongBo = fn => { coMocDongBo = fn; };

// Đồng hồ tách riêng để test có thể giả lập thời gian.
export const dongHo = { now: () => Date.now() };

let TOI_DA = 300;                // số mục tối đa; vượt thì bỏ mục lâu không dùng nhất (tránh phình bộ nhớ vì các từ khóa tìm kiếm)
export const datGioiHan = n => { TOI_DA = n; };

const kho = new Map();           // khoa -> mục; thứ tự Map = thứ tự dùng gần đây (mới nhất ở cuối)
const thong = { tinhTrung: 0, gop: 0, goi: 0 };
export const thongKe = () => ({ ...thong, soMuc: kho.size });
export const datLaiThongKe = () => { thong.tinhTrung = 0; thong.gop = 0; thong.goi = 0; };

// Khóa trùng khi và chỉ khi request trùng: cùng quy tắc với api/http.js (bỏ undefined / null / ''), sắp xếp tên tham số.
export function taoKhoa(ten, tham = {}) {
  const qs = Object.entries(tham)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return qs ? `${ten}?${qs}` : ten;
}

function mucMoi() {
  return { data: undefined, luc: 0, lucGoc: 0, theoDoi: false, khongGiaHan: false, cu: false, nhan: new Set(), lan: 0, dangGoi: null, nguoiNghe: new Set() };
}

function giuGioiHan() {
  for (const k of kho.keys()) {
    if (kho.size <= TOI_DA) return;
    const e = kho.get(k);
    if (e.nguoiNghe.size === 0) kho.delete(k);   // không xóa mục đang có component hiển thị
  }
}

const baoTin = (e, tin) => { for (const fn of [...e.nguoiNghe]) fn(tin); };

// ---- đọc nhanh, không gọi mạng ----
export const doc = khoa => kho.get(khoa);
export const coData = khoa => kho.get(khoa)?.data !== undefined;
export const biVoHieu = khoa => kho.get(khoa)?.cu === true;
// Mục có dữ liệu nhưng đã hết hạn hoặc bị vô hiệu hóa -> cần làm mới (dữ liệu cũ vẫn dùng để hiển thị trong lúc chờ).
export function cu(khoa, ttl = TTL.VUA) {
  const e = kho.get(khoa);
  return !e || e.data === undefined || e.cu || dongHo.now() - e.luc >= ttl;
}

// ---- tải có cache ----
export function lay(khoa, ham, { ttl = TTL.VUA, nhan = [], ep = false, khongGiaHan = false } = {}) {
  let e = kho.get(khoa);
  if (e) { kho.delete(khoa); kho.set(khoa, e); }               // đánh dấu vừa dùng
  else { e = mucMoi(); kho.set(khoa, e); giuGioiHan(); }
  for (const n of nhan) e.nhan.add(n);
  if (khongGiaHan) e.khongGiaHan = true;                       // dữ liệu phụ thuộc cả thời gian (khuyến mãi có hiệu lực theo ngày giờ) -> không gia hạn

  if (!ep && !cu(khoa, ttl)) { thong.tinhTrung++; return Promise.resolve(e.data); }
  // Gộp với request đang bay (kể cả khi ep). An toàn vì e.dangGoi bị bỏ mỗi lần ghi/vô hiệu hóa (sauKhiGhi, voHieu),
  // nên request còn tồn tại chắc chắn bắt đầu SAU lần ghi gần nhất và đã thấy dữ liệu mới.
  if (e.dangGoi) { thong.gop++; return e.dangGoi; }

  thong.goi++;
  const lan = ++e.lan;
  const theoDoi = coMocDongBo();                                // ghi nhận LÚC BẮT ĐẦU tải
  const p = Promise.resolve().then(ham).then(d => {
    if (lan === e.lan) {                                        // chỉ lần gọi MỚI NHẤT được ghi vào cache
      e.data = d; e.luc = e.lucGoc = dongHo.now(); e.cu = false; e.theoDoi = theoDoi;
      baoTin(e, { loai: 'du-lieu', data: d });
    }
    return d;
  }).finally(() => { if (e.dangGoi === p) e.dangGoi = null; });
  e.dangGoi = p;
  return p;
}

// ---- vô hiệu hóa theo nhãn (dùng sau khi ghi dữ liệu) ----
// Mục nào mang nhãn trùng: đánh dấu cũ, bỏ request đang bay (kết quả của nó có thể là dữ liệu trước khi ghi), báo cho component đang
// hiển thị để tự tải lại. Trả về số mục bị ảnh hưởng.
export function voHieu(nhan) {
  const ds = new Set([].concat(nhan));
  let n = 0;
  // Duyệt trên BẢN SAO: người nghe có thể gọi lay() ngay trong lúc được báo tin, và lay() xóa rồi thêm lại khóa trong Map để đánh dấu
  // "vừa dùng" -> nếu duyệt thẳng kho.values() thì mục đó bị đẩy xuống cuối và bị gặp lại mãi (vòng lặp vô hạn).
  for (const e of [...kho.values()]) {
    if (![...e.nhan].some(x => ds.has(x))) continue;
    e.cu = true; e.lan++; e.dangGoi = null; n++;
    baoTin(e, { loai: 'cu' });
  }
  return n;
}

// Gọi ngay sau MỖI lần ghi thành công (api/nhan-cache.js ghi()). Mọi request đang bay đều có thể mang dữ liệu trước khi ghi nên bị bỏ kết quả;
// các mục mang nhãn trong `nhan` bị đánh dấu cũ và báo cho component đang hiển thị tự tải lại. Trả về số mục bị đánh dấu cũ.
export function sauKhiGhi(nhan) {
  for (const e of [...kho.values()]) { e.lan++; e.dangGoi = null; }
  return voHieu(nhan);
}

// Backend vừa xác nhận các nhóm dữ liệu liên quan CHƯA đổi từ lần hỏi trước: gia hạn (luc = bây giờ) cho các mục không mang nhãn trong `loaiTru`
// (nhãn của nhóm đã đổi). Chỉ gia hạn mục: có dữ liệu, chưa bị vô hiệu hóa, không đang tải, có nhãn (biết nó phụ thuộc gì), tải bắt đầu sau khi có mốc,
// không đánh dấu khongGiaHan, và tổng tuổi chưa quá TUOI_TOI_DA. Trả về số mục được gia hạn.
export function xacNhan(loaiTru = []) {
  const tru = new Set([].concat(loaiTru));
  const bay = dongHo.now();
  let n = 0;
  for (const e of kho.values()) {
    if (e.data === undefined || e.cu || e.dangGoi || e.khongGiaHan || !e.theoDoi || e.nhan.size === 0) continue;
    if ([...e.nhan].some(x => tru.has(x))) continue;
    if (bay - e.lucGoc >= TUOI_TOI_DA) continue;
    e.luc = bay; n++;
  }
  return n;
}

// Đăng ký nhận tin của một khóa ({loai:'du-lieu', data} khi có dữ liệu mới, {loai:'cu'} khi bị vô hiệu hóa). Trả về hàm hủy đăng ký.
export function nghe(khoa, fn) {
  let e = kho.get(khoa);
  if (!e) { e = mucMoi(); kho.set(khoa, e); }
  e.nguoiNghe.add(fn);
  return () => { e.nguoiNghe.delete(fn); };
}

// Xóa hết (đăng xuất / hết phiên): tránh người dùng sau thấy dữ liệu của người trước.
export function xoaTatCa() { kho.clear(); }

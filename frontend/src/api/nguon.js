// "Nguồn dữ liệu" = (khóa cache + hàm tải + TTL + nhãn) khai báo MỘT LẦN ở lớp api, để mọi component dùng chung đúng một khóa và đúng một
// hình dạng kết quả (ví dụ luôn là mảng, không lúc là mảng lúc là cả phản hồi có phân trang). Dùng trong component: useNguon(nguonX).
import { TTL, taoKhoa } from './cache.js';

// ten, tham: đường dẫn và tham số của request; goi(tham): hàm tải thật, trả về đúng thứ cần lưu cache.
// khongGiaHan: dữ liệu phụ thuộc cả thời gian (không chỉ các lần ghi) nên backend xác nhận "chưa ghi gì" cũng chưa đủ để dùng lại quá TTL (xem cache.xacNhan).
export function nguon(ten, tham, goi, { ttl = TTL.VUA, nhan = [], khongGiaHan = false } = {}) {
  const khoa = taoKhoa(ten, tham);
  return { khoa, ham: () => goi(tham), tuyChon: { khoa, ttl, nhan, khongGiaHan } };
}

// Nguồn "TOÀN BẢNG" cho tìm kiếm cục bộ: tải mọi trang (mỗi trang tối đa `moiTrang` dòng, backend giới hạn 100) rồi gộp thành MỘT mục cache
// { data: [...tất cả dòng theo đúng thứ tự của server], tong_so_ban_ghi, daDu }. Bảng lớn hơn `toiDa` dòng thì chỉ lấy trang đầu và daDu = false
// (giao diện quay về tìm ở máy chủ). goiTrang(tham) phải trả phản hồi có phân trang { data, tong_so_ban_ghi }.
export function nguonBang(ten, tham, goiTrang, { moiTrang = 100, toiDa = 500, ttl = TTL.VUA, nhan = [] } = {}) {
  return nguon(`bang:${ten}`, { ...tham, moi_trang: moiTrang }, async p => {
    const dau = await goiTrang({ ...p, trang: 1 });
    const tong = dau.tong_so_ban_ghi;
    if (dau.data.length >= tong || tong > toiDa) return { data: dau.data, tong_so_ban_ghi: tong, daDu: dau.data.length >= tong };
    const con = await Promise.all(Array.from({ length: Math.ceil(tong / moiTrang) - 1 }, (_, i) => goiTrang({ ...p, trang: i + 2 })));
    const data = [dau.data, ...con.map(r => r.data)].flat();
    return { data, tong_so_ban_ghi: tong, daDu: data.length >= tong };
  }, { ttl, nhan });
}

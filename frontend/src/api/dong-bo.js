// Đồng bộ với backend: backend đếm số lần GHI theo nhóm dữ liệu (backend/src/utils/phien-ban.js) và gửi bộ đếm kèm HT-01 /he-thong/trang-an
// (web đã hỏi cái này mỗi lần đổi trang / hiện lại tab / 30 giây, nên KHÔNG thêm request nào). So với lần trước:
//   - nhóm có bộ đếm TĂNG (người khác ghi, kể cả app mobile)  -> làm cũ cache mang nhãn của nhóm đó (voHieu): hiện dữ liệu mới ở lần xem kế tiếp,
//     còn đang mở thì tự tải lại; không phải đợi TTL hết hạn
//   - nhóm KHÔNG tăng -> xác nhận dữ liệu còn đúng và gia hạn thêm (cache.xacNhan), nên bớt tải lại chỉ vì TTL ngắn
// Không phụ thuộc React / http để test bằng `node --test`.
import { voHieu, xacNhan, xoaTatCa, datCoMocDongBo } from './cache.js';
import { NHOM_MAY_CHU } from './nhan-cache.js';

let moc = null;                                       // { may_chu, nhom: { <nhóm>: <số> } } của lần hỏi gần nhất, null = chưa có
datCoMocDongBo(() => moc !== null);

export const datLaiMoc = () => { moc = null; };
export const mocHienTai = () => (moc ? { may_chu: moc.may_chu, nhom: { ...moc.nhom } } : null);
// Đăng nhập / đăng xuất / hết phiên: bỏ cả cache lẫn mốc (người dùng sau không được thấy dữ liệu của người trước).
export function xoaTatCaVaMoc() { xoaTatCa(); moc = null; }

const hopLe = pb => pb && typeof pb.may_chu === 'string' && pb.nhom && typeof pb.nhom === 'object';

// Gọi với `phien_ban` trong phản hồi HT-01. Trả { doi: [tên nhóm đã tăng], xacNhan: số mục được gia hạn } (để test / debug).
export function nhanPhienBan(pb) {
  if (!hopLe(pb)) return { doi: [], xacNhan: 0, boQua: true };      // backend cũ chưa có tính năng: không làm gì, TTL vẫn lo
  if (moc === null) { moc = { may_chu: pb.may_chu, nhom: { ...pb.nhom } }; return { doi: [], xacNhan: 0, dauTien: true }; }
  if (moc.may_chu !== pb.may_chu) {                                  // backend khởi động lại: bộ đếm về 0, không biết gì đã đổi -> coi mọi nhóm là đã đổi
    moc = { may_chu: pb.may_chu, nhom: { ...pb.nhom } };
    const tatCa = Object.keys(NHOM_MAY_CHU);
    for (const n of tatCa) voHieu(NHOM_MAY_CHU[n]);
    return { doi: tatCa, xacNhan: 0, khoiDongLai: true };
  }
  const doi = [];
  for (const [nhom, so] of Object.entries(pb.nhom)) if (so !== (moc.nhom[nhom] ?? 0)) doi.push(nhom);
  moc = { may_chu: pb.may_chu, nhom: { ...pb.nhom } };
  const nhanDoi = new Set(doi.flatMap(n => NHOM_MAY_CHU[n] ?? []));
  for (const n of doi) voHieu(NHOM_MAY_CHU[n] ?? []);               // nhóm lạ (backend thêm mà web chưa biết) thì không làm cũ được gì -> TTL vẫn lo
  return { doi, xacNhan: xacNhan([...nhanDoi]) };
}

// Gọi với header X-Phien-Ban của phản hồi cho MỘT LẦN GHI của chính web này ("<may_chu>;<nhom>;<số>"). Nếu bộ đếm chỉ nhích đúng 1 (= lần ghi của mình)
// thì cập nhật mốc để lần hỏi sau không coi đó là thay đổi của người khác (ghi() ở nhan-cache.js đã làm cũ đúng chỗ rồi, tải lại lần nữa là thừa).
// Nếu nhích hơn 1 nghĩa là có người khác ghi xen vào: giữ mốc cũ để lần hỏi sau phát hiện và làm cũ.
export function nhanGhiCuaMinh(tieuDe) {
  if (!moc || typeof tieuDe !== 'string') return false;
  const [mayChu, nhom, so] = tieuDe.split(';');
  const n = Number(so);
  if (mayChu !== moc.may_chu || !nhom || !Number.isInteger(n)) return false;
  if (n !== (moc.nhom[nhom] ?? 0) + 1) return false;
  moc.nhom[nhom] = n;
  return true;
}

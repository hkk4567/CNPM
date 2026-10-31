// Gọi API module he-thong (HT-01).
import { http } from './http.js';
import { nhanPhienBan } from './dong-bo.js';

// HT-01: { trang_an: { "<ma>": { ly_do, luc } }, phien_ban: { may_chu, nhom: { <nhóm>: <số lần ghi> } } }.
// phien_ban đưa cho dong-bo.js để làm cũ cache khi người khác (app mobile...) ghi dữ liệu; thiếu phien_ban (backend cũ) thì bỏ qua.
export const trangAn = () => http.get('/he-thong/trang-an').then(d => { nhanPhienBan(d?.phien_ban); return d; });

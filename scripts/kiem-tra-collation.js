// scripts/kiem-tra-collation.js – đối chiếu tìm kiếm cục bộ của frontend (utils/tim-kiem.js chuanHoa) với `LIKE` THẬT của MySQL/MariaDB.
// Vì sao cần: tìm kiếm cục bộ chỉ đúng nếu "khớp không dấu / không phân biệt hoa thường" giống hệt collation của CSDL (utf8mb4_unicode_ci).
// Điểm chưa chắc nhất: chữ 'đ' có được coi bằng 'd' hay không (frontend đang giả định CÓ, DUNG_D_GACH = true).
// Chạy (cần MySQL/XAMPP đang bật, đã cấu hình backend/.env): node scripts/kiem-tra-collation.js
// Kết quả: in từng cặp (chuỗi, từ khóa) mà MySQL và frontend cho kết quả KHÁC nhau. Không có dòng nào = khớp hoàn toàn.
// Nếu 'đ' khác 'd': đặt DUNG_D_GACH = false trong frontend/src/utils/tim-kiem.js rồi chạy lại.
const path = require('path');
const { pathToFileURL } = require('url');
const req = require('module').createRequire(path.join(__dirname, '..', 'backend', 'package.json'));
req('dotenv').config({ path: path.join(__dirname, '..', 'backend', '.env') });
const mysql = req('mysql2/promise');

const COLLATION = process.env.COLLATION || 'utf8mb4_unicode_ci';   // cùng collation với database/schema.sql

const CHUOI = ['Cà phê sữa', 'CÀ PHÊ', 'Đường', 'đường', 'Trân châu', 'Trà đào cam sả', 'Bột kem béo', 'Sữa tươi', 'Nguyễn Văn Ạ', 'Đỗ Thị Thu Ngân',
  'Ăn Âm Ơ Ư', 'Dừa', 'Đá', 'abc', 'ABC', '100% nguyên chất', 'a_b', 'Nguyễn'.normalize('NFD')];
const TU_KHOA = ['ca phe', 'cà phê', 'CA PHE', 'duong', 'đường', 'ĐƯỜNG', 'd', 'đ', 'Đ', 'tran', 'trân', 'tra', 'trà', 'sua', 'sữa', 'be', 'béo', 'bo',
  'nguyen', 'nguyễn', 'a', 'ă', 'â', 'o', 'ơ', 'u', 'ư', 'da', 'đá', 'dua', 'abc', 'Abc', '%', '_', 'a_', 'e', 'ê', 'é'];
const { mauLike, khongD } = req('./src/utils/tim-kiem');                        // CHÍNH hàm tạo câu SQL của backend (đổi đ -> d ở cột và từ khóa)

(async () => {
  const { chuanHoa } = await import(pathToFileURL(path.join(__dirname, '..', 'frontend', 'src', 'utils', 'tim-kiem.js')).href);
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '', charset: 'utf8mb4',
  });
  await conn.query('SET NAMES utf8mb4');
  const [[v]] = await conn.query('SELECT VERSION() AS v');
  console.log(`MySQL/MariaDB ${v.v}, collation kiểm tra: ${COLLATION}`);
  let lech = 0, tong = 0;
  for (const s of CHUOI) {
    for (const k of TU_KHOA) {
      const [[r]] = await conn.query(`SELECT (${khongD(`(CONVERT(? USING utf8mb4) COLLATE ${COLLATION})`)} LIKE (CONVERT(? USING utf8mb4) COLLATE ${COLLATION})) AS khop`, [s, mauLike(k)]);
      const mysqlKhop = r.khop === 1, feKhop = chuanHoa(s).includes(chuanHoa(k));
      tong++;
      if (mysqlKhop !== feKhop) { lech++; console.log(`LỆCH: "${s}" chứa "${k}" -> MySQL ${mysqlKhop ? 'KHỚP' : 'không'}, frontend ${feKhop ? 'KHỚP' : 'không'}`); }
    }
  }
  console.log(lech ? `\n${lech}/${tong} cặp LỆCH – xem các dòng LỆCH ở trên (nếu toàn là chữ đ/Đ: đổi DUNG_D_GACH).` : `\nKhớp hoàn toàn ${tong}/${tong} cặp.`);
  await conn.end();
  process.exitCode = lech ? 1 : 0;
})().catch(e => { console.error('Lỗi:', e.message); process.exit(1); });

// Tìm kiếm tương đối, MA TRẬN NHIỀU TRƯỜNG HỢP: nạp nhiều tên tiếng Việt vào NguyenLieu (phủ mọi nguyên âm × dấu thanh, đ/Đ, ký tự đặc biệt),
// sinh hàng trăm từ khóa từ chính các tên đó (nguyên văn, bỏ dấu, hoa, thường, đổi đ/d, từng từ, từng đoạn, gõ sai dấu, ký tự thừa) và
// với MỖI từ khóa đối chiếu kết quả của câu SQL THẬT (kho.danhSachNguyenLieu) với kết quả mong đợi tính bằng chuanHoa của frontend. Cần MySQL.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../src/config/db');
const kho = require('../src/modules/kho/kho.repository');
const sanPhamRepo = require('../src/modules/san-pham/san-pham.repository');
const khachRepo = require('../src/modules/khach-hang/khach-hang.repository');
const nhanSuRepo = require('../src/modules/nhan-su/nhan-su.repository');
const L = { limit: 1000, offset: 0 };

const TIEN_TO = 'ZZ'; // dữ liệu thử có tiền tố riêng để dọn sạch
const TEN = [
  'Cà phê sữa đá', 'Cà phê đen nóng', 'Đường cát trắng', 'Đường phèn', 'Sữa đặc có đường', 'Sữa tươi không đường', 'Trà đào cam sả', 'Trà ĐÀO CAM SẢ',
  'Trân châu đen', 'Bột kem béo', 'Bánh tiramisu', 'Bánh Croissant bơ', 'Nước dừa tươi', 'Dừa nạo sấy', 'Đá viên', 'Đậu phộng rang', 'Đậu đỏ', 'Đậu nành',
  'Nguyễn liệu thử', 'Hạt điều', 'Hạt dẻ', 'Mứt dâu tây', 'Mứt dứa', 'Đồng xu socola', 'Quả đào ngâm', 'Quả đu đủ', 'Sầu riêng', 'Mít sấy', 'Ổi hồng',
  'Ớt chuông', 'Ơ ờ ở ỡ ợ', 'Ư ừ ử ữ ự', 'À Á Ả Ã Ạ', 'Ă Ằ Ắ Ẳ Ẵ Ặ', 'Â Ầ Ấ Ẩ Ẫ Ậ', 'È É Ẻ Ẽ Ẹ', 'Ê Ề Ế Ể Ễ Ệ', 'Ì Í Ỉ Ĩ Ị', 'Ò Ó Ỏ Õ Ọ', 'Ô Ồ Ố Ổ Ỗ Ộ', 'Ù Ú Ủ Ũ Ụ',
  'Ỳ Ý Ỷ Ỹ Ỵ', 'đ Đ d D', 'Điện thoại 123', 'Mã số 007', 'Tên-có-gạch-nối', 'Tên (ngoặc) đơn', 'Tên, phẩy; chấm. hỏi?', 'A&B kem', "O'Brien đắng", 'Trà xanh matcha',
  'Cacao đặc biệt', 'Gừng tươi', 'Đại Hồng Bào', 'Đỗ quyên', 'Hồ đào', 'Lê Đại Hành', 'Phở bò đặc biệt', 'Bún đậu mắm tôm', 'Chè đậu xanh', 'Cơm đùi gà',
].map((t, i) => `${TIEN_TO}${String(i).padStart(2, '0')} ${t}`);

const TIEN_SDT = '88'; let maDanhMuc;
async function donThuc() {
  await pool.query(`DELETE FROM SanPham WHERE ten_san_pham LIKE '${TIEN_TO}%'`);
  await pool.query(`DELETE FROM NguyenLieu WHERE ten_nguyen_lieu LIKE '${TIEN_TO}%'`);
  await pool.query(`DELETE FROM NhaCungCap WHERE ten_ncc LIKE '${TIEN_TO}%'`);
  await pool.query(`DELETE FROM KhachHang WHERE ten_khach_hang LIKE '${TIEN_TO}%'`);
  await pool.query(`DELETE FROM NhanVien WHERE ho_ten LIKE '${TIEN_TO}%'`);
}
// Mỗi thực thể: tên bảng + hàm tìm ĐÚNG như API dùng (repository) trả về danh sách tên.
const THUC_THE = {
  'nguyên liệu (danh sách)': k => kho.danhSachNguyenLieu(k, L).then(r => r.rows.map(x => x.ten_nguyen_lieu)),
  'nguyên liệu (tồn kho)': k => kho.tonKho({ chiSapHet: false, tuKhoa: k }).then(r => r.map(x => x.ten_nguyen_lieu)),
  'nhà cung cấp': k => kho.danhSachNcc(k, L).then(r => r.rows.map(x => x.ten_ncc)),
  'khách hàng': k => khachRepo.tim(k, 5000).then(r => r.map(x => x.ten_khach_hang)),
  'nhân viên': k => nhanSuRepo.danhSachNhanVien({ tu_khoa: k }, L).then(r => (r.rows ?? r).map(x => x.ho_ten)),
  'sản phẩm': k => sanPhamRepo.danhSach({ tu_khoa: k }, L).then(r => (r.rows ?? r).map(x => x.ten_san_pham)),
};
// Mỗi bảng: `ten` (thứ API trả về) và `t` = mọi cột mà API tìm trên đó (nối bằng CHAR(1)), để tính kết quả mong đợi đúng với phạm vi tìm của API
// (nhà cung cấp, khách hàng: tên + SĐT; nhân viên: tên + SĐT + tên đăng nhập).
const TAT_CA_TEN = {
  'nguyên liệu (danh sách)': 'SELECT ten_nguyen_lieu ten, ten_nguyen_lieu t FROM NguyenLieu', 'nguyên liệu (tồn kho)': 'SELECT ten_nguyen_lieu ten, ten_nguyen_lieu t FROM NguyenLieu',
  'nhà cung cấp': 'SELECT ten_ncc ten, CONCAT_WS(CHAR(1), ten_ncc, so_dien_thoai) t FROM NhaCungCap',
  'khách hàng': 'SELECT ten_khach_hang ten, CONCAT_WS(CHAR(1), ten_khach_hang, so_dien_thoai) t FROM KhachHang',
  'nhân viên': 'SELECT nv.ho_ten ten, CONCAT_WS(CHAR(1), nv.ho_ten, nv.so_dien_thoai, tk.ten_dang_nhap) t FROM NhanVien nv LEFT JOIN TaiKhoan tk ON tk.ma_nhan_vien = nv.ma_nhan_vien',
  'sản phẩm': 'SELECT ten_san_pham ten, ten_san_pham t FROM SanPham',
};

let chuanHoa;
before(async () => {
  ({ chuanHoa } = await import('../../frontend/src/utils/tim-kiem.js'));
  [[{ ma: maDanhMuc }]] = await pool.query('SELECT MIN(ma_danh_muc) ma FROM DanhMuc');
  await donThuc();
  for (const [i, t] of TEN.entries()) {
    await pool.query("INSERT INTO NguyenLieu (ten_nguyen_lieu, don_vi_tinh) VALUES (?, 'g')", [t]);
    await pool.query('INSERT INTO NhaCungCap (ten_ncc) VALUES (?)', [t]);
    await pool.query('INSERT INTO KhachHang (ten_khach_hang, so_dien_thoai) VALUES (?, ?)', [t, `0${TIEN_SDT}${String(i).padStart(4, '0')}`]);
    await pool.query("INSERT INTO NhanVien (ho_ten, chuc_vu) VALUES (?, 'Thử')", [t]);
    await pool.query('INSERT INTO SanPham (ma_danh_muc, ten_san_pham, gia_ban) VALUES (?, ?, 1000)', [maDanhMuc, t]);
  }
});
after(async () => { await donThuc(); await pool.end(); });

const boDau = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
function sinhTuKhoa() {
  const ks = new Set();
  const tren = TEN.map(t => t.slice(TIEN_TO.length + 3));            // bỏ tiền tố "ZZnn "
  for (const t of tren) {
    for (const v of [t, boDau(t), t.toUpperCase(), t.toLowerCase(), boDau(t).toUpperCase(), boDau(t).toLowerCase(), t.replace(/đ/g, 'd'), t.replace(/Đ/g, 'D'), t.replace(/d/g, 'đ')]) ks.add(v);
    for (const w of t.split(/\s+/)) for (const v of [w, boDau(w), w.toUpperCase(), boDau(w).toLowerCase(), w.toLowerCase()]) ks.add(v);
    for (const n of [1, 2, 3, 5]) for (const o of [0, 1, 3]) if (t.length >= o + n) { const x = t.slice(o, o + n); ks.add(x); ks.add(boDau(x)); ks.add(x.toUpperCase()); }
    ks.add(t + 'zzz'); ks.add('zzz' + t); ks.add(t.slice(0, 3) + '#' + t.slice(3));   // phải KHÔNG khớp (ký tự thừa)
    ks.add(`  ${boDau(t).toLowerCase()}  `);                                    // khoảng trắng hai đầu: lớp trên (API) cắt; ở đây khớp theo đúng chuỗi truyền vào
  }
  for (const c of 'aăâeêioôơuưyđdAĂÂEÊIOÔƠUƯYĐD') ks.add(c);                    // từng chữ cái
  for (const c of ['%', '_', '\\', '%%', 'a%', '_a', '\\%', "'", '"', ';--', '1=1', 'zz', 'ZZ', 'xyzxyz', '0']) ks.add(c);   // ký tự đặc biệt / không khớp
  return [...ks].filter(k => k.trim() !== '');
}

for (const [ten, tim] of Object.entries(THUC_THE)) {
  test(`ma trận [${ten}]: hàng trăm từ khóa, mỗi từ khóa SQL thật == chuanHoa của frontend`, async () => {
    const [tatCa] = await pool.query(TAT_CA_TEN[ten]);
    const dong = tatCa;
    const ks = sinhTuKhoa();
    const lech = []; let coKetQua = 0;
    for (const k of ks) {
      const server = (await tim(k)).sort();
      const cucBo = dong.filter(d => chuanHoa(d.t).includes(chuanHoa(k))).map(d => d.ten).sort();
      if (server.length) coKetQua++;
      if (JSON.stringify(server) !== JSON.stringify(cucBo)) lech.push(`"${k}": server ${server.length} dòng, cục bộ ${cucBo.length} dòng`);
    }
    console.log(`# [${ten}] ${ks.length} từ khóa, ${coKetQua} có kết quả, ${lech.length} lệch`);
    assert.ok(ks.length > 600, `quá ít từ khóa (${ks.length})`);
    assert.ok(coKetQua > 400, 'phải có nhiều từ khóa ra kết quả, nếu không phép thử vô nghĩa');
    assert.deepEqual(lech.slice(0, 15), [], `${lech.length} từ khóa lệch`);
  });
}

test('các câu cụ thể người dùng hay gõ', async () => {
  const lay = async k => (await kho.danhSachNguyenLieu(k, { limit: 1000, offset: 0 })).rows.map(r => r.ten_nguyen_lieu.slice(TIEN_TO.length + 3));
  const co = async (k, ten) => assert.ok((await lay(k)).includes(ten), `"${k}" phải ra "${ten}"`);
  const khong = async (k, ten) => assert.ok(!(await lay(k)).includes(ten), `"${k}" KHÔNG được ra "${ten}"`);
  await co('ca phe sua da', 'Cà phê sữa đá'); await co('CA PHE SUA DA', 'Cà phê sữa đá'); await co('cà phê sữa đá', 'Cà phê sữa đá'); await co('ca phê sua đa', 'Cà phê sữa đá');
  await co('tra dao cam sa', 'Trà đào cam sả'); await co('TRÀ ĐÀO', 'Trà ĐÀO CAM SẢ'); await co('dao cam', 'Trà đào cam sả');
  await co('dau phong', 'Đậu phộng rang'); await co('đậu phộng', 'Đậu phộng rang'); await co('dau do', 'Đậu đỏ'); await co('dau nanh', 'Đậu nành');
  await co('hat dieu', 'Hạt điều'); await co('hat de', 'Hạt dẻ'); await co('mut dau tay', 'Mứt dâu tây'); await co('mut dua', 'Mứt dứa'); await co('qua du du', 'Quả đu đủ');
  await co('do quyen', 'Đỗ quyên'); await co('Le Dai Hanh', 'Lê Đại Hành'); await co('pho bo dac biet', 'Phở bò đặc biệt'); await co('bun dau mam tom', 'Bún đậu mắm tôm'); await co('com dui ga', 'Cơm đùi gà');
  await co('duong', 'Đường phèn'); await co('duong phen', 'Đường phèn'); await co('sua dac co duong', 'Sữa đặc có đường');
  await co("o'brien", "O'Brien đắng"); await co('a&b', 'A&B kem'); await co('ten-co', 'Tên-có-gạch-nối'); await co('(ngoac)', 'Tên (ngoặc) đơn'); await co('hoi?', 'Tên, phẩy; chấm. hỏi?');
  await co('007', 'Mã số 007'); await co('123', 'Điện thoại 123'); await co('dien thoai', 'Điện thoại 123');
  await khong('ca phe sua da', 'Cà phê đen nóng'); await khong('dau', 'Cà phê sữa đá'); await khong('xyz', 'Đường phèn');
  await khong('%', 'Đường phèn'); await khong('_', 'Đường phèn');            // % và _ khớp theo nghĩa đen, không phải ký tự đại diện
  await khong('d_ong', 'Đồng xu socola'); await khong('d%g', 'Đường phèn');
});

test('cùng từ khóa hoa/thường/dấu/đ khác nhau => CÙNG một tập kết quả', async () => {
  const nhom = [['duong phen', 'DUONG PHEN', 'đường phèn', 'Đường Phèn', 'ĐƯỜNG PHÈN', 'đuong phen', 'dường phèn'], ['dau do', 'Đậu đỏ', 'ĐẬU ĐỎ', 'đau đo', 'DAU DO'], ['tra dao', 'TRÀ ĐÀO', 'trà đào', 'Tra Dao', 'trà dao']];
  for (const n of nhom) {
    const tap = [];
    for (const k of n) tap.push(JSON.stringify((await kho.danhSachNguyenLieu(k, { limit: 1000, offset: 0 })).rows.map(r => r.ma_nguyen_lieu).sort((a, b) => a - b)));
    assert.equal(new Set(tap).size, 1, `nhóm ${n[0]} cho kết quả khác nhau`);
    assert.notEqual(tap[0], '[]', `nhóm ${n[0]} phải ra kết quả`);
  }
});

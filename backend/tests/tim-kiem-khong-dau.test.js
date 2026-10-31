// Tìm kiếm tương đối: không phân biệt hoa/thường, dấu và đ/d, ở mọi nơi có tìm theo tên. Cần MySQL (dữ liệu seed.sql).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { mauLike, khongD } = require('../src/utils/tim-kiem');
const pool = require('../src/config/db');
const kho = require('../src/modules/kho/kho.repository');
const sanPham = require('../src/modules/san-pham/san-pham.repository');
const khach = require('../src/modules/khach-hang/khach-hang.repository');
const nhanSu = require('../src/modules/nhan-su/nhan-su.repository');

after(() => pool.end());

test('mauLike: đổi đ/Đ -> d/D và vẫn escape % _ \\', () => {
  assert.equal(mauLike('Đường'), '%Dường%');   // chỉ đổi đ/Đ; dấu thanh để collation bỏ
  assert.equal(mauLike('đ_%'), '%d\\_\\%%');
  assert.equal(khongD('c'), "REPLACE(REPLACE(c, 'đ', 'd'), 'Đ', 'D')");
});

const BIEN_THE = ['duong', 'Duong', 'DUONG', 'đường', 'Đường', 'ĐƯỜNG', 'đuong', 'dường'];

test('nguyên liệu (danh sách + tồn kho): mọi cách gõ "đường" đều ra Đường', async () => {
  for (const k of BIEN_THE) {
    const { rows } = await kho.danhSachNguyenLieu(k, { limit: 100, offset: 0 });
    assert.ok(rows.some(r => r.ten_nguyen_lieu === 'Đường'), `danh sách: "${k}" -> ${rows.map(r => r.ten_nguyen_lieu)}`);
    const ton = await kho.tonKho({ chiSapHet: false, tuKhoa: k });
    assert.ok(ton.some(r => r.ten_nguyen_lieu === 'Đường'), `tồn kho: "${k}"`);
  }
});

test('chiều ngược lại: gõ "d" tìm ra cả tên chứa d lẫn đ; từ khóa không liên quan thì không ra', async () => {
  const { rows } = await kho.danhSachNguyenLieu('d', { limit: 100, offset: 0 });
  assert.ok(rows.some(r => r.ten_nguyen_lieu === 'Đường') && rows.some(r => /[dđ]/i.test(r.ten_nguyen_lieu) && r.ten_nguyen_lieu !== 'Đường'));
  assert.equal((await kho.danhSachNguyenLieu('xyz', { limit: 100, offset: 0 })).rows.length, 0);
});

test('sản phẩm: "dao" ra "Trà đào cam sả", "DAO" cũng ra', async () => {
  const lay = async k => { const r = await sanPham.danhSach({ tu_khoa: k }, { limit: 100, offset: 0 }); return (r.rows ?? r).map(x => x.ten_san_pham); };
  for (const k of ['dao', 'DAO', 'đào', 'Đào']) assert.ok((await lay(k)).some(t => t.includes('đào')), `sản phẩm "${k}"`);
});

test('nhà cung cấp, khách hàng, nhân viên: gõ không dấu, đ/d, hoa/thường đều khớp tên có chữ đ', async () => {
  await pool.query("INSERT INTO NhaCungCap (ten_ncc) VALUES ('Đại lý Đông Á')");
  await pool.query("INSERT INTO KhachHang (ten_khach_hang, so_dien_thoai) VALUES ('Đặng Văn Đức', '0999000111')");
  try {
    for (const k of ['dai ly dong a', 'ĐẠI LÝ', 'dong a']) assert.ok((await kho.danhSachNcc(k, { limit: 100, offset: 0 })).rows.some(r => r.ten_ncc === 'Đại lý Đông Á'), `ncc "${k}"`);
    for (const k of ['dang van duc', 'ĐẶNG', 'duc']) assert.ok((await khach.tim(k, 20)).some(r => r.ten_khach_hang === 'Đặng Văn Đức'), `khách "${k}"`);
    assert.ok((await khach.tim('0999000', 20)).length >= 1, 'tìm theo số điện thoại vẫn được');
  } finally {
    await pool.query("DELETE FROM NhaCungCap WHERE ten_ncc = 'Đại lý Đông Á'");
    await pool.query("DELETE FROM KhachHang WHERE so_dien_thoai = '0999000111'");
  }
  const ns = await nhanSu.danhSachNhanVien({ tu_khoa: 'dang' }, { limit: 20, offset: 0 });
  assert.ok(Array.isArray(ns.rows), 'nhân viên: truy vấn mới chạy được');
  await pool.query("INSERT INTO NhanVien (ho_ten, chuc_vu) VALUES ('Đoàn Thị Đào', 'Thu ngân')");
  try { for (const k of ['doan thi dao', 'ĐOÀN', 'dao']) assert.ok((await nhanSu.danhSachNhanVien({ tu_khoa: k }, { limit: 20, offset: 0 })).rows.some(r => r.ho_ten === 'Đoàn Thị Đào'), `nhân viên "${k}"`); }
  finally { await pool.query("DELETE FROM NhanVien WHERE ho_ten = 'Đoàn Thị Đào'"); }
});

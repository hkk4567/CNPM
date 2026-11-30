// Lưu / xóa ảnh sản phẩm trên đĩa. Kiểu ảnh xác định bằng BYTE ĐẦU FILE (không tin Content-Type hay đuôi do client gửi).
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const env = require('../config/env');

const THU_MUC = 'san-pham';
const DIR = () => path.join(env.uploadDir, THU_MUC);
const TOI_DA = 2 * 1024 * 1024;

// -> 'jpg' | 'png' | 'webp' | null
function nhanDangAnh(b) {
  if (!Buffer.isBuffer(b) || b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

// Tên ngẫu nhiên: mỗi lần đổi ảnh có URL mới nên trình duyệt không giữ ảnh cũ trong cache.
async function luuAnh(maSanPham, buf, duoi) {
  await fs.mkdir(DIR(), { recursive: true });
  const ten = `${maSanPham}-${crypto.randomBytes(6).toString('hex')}.${duoi}`;
  await fs.writeFile(path.join(DIR(), ten), buf);
  return ten;
}
// Chỉ xóa tên file hợp lệ do hệ thống tạo (chặn ../), lỗi xóa (file đã mất) bỏ qua.
async function xoaAnh(ten) {
  if (!ten || !/^\d+-[0-9a-f]{12}\.(jpg|png|webp)$/.test(ten)) return;
  await fs.rm(path.join(DIR(), ten), { force: true }).catch(() => {});
}

module.exports = { nhanDangAnh, luuAnh, xoaAnh, TOI_DA, DIR, THU_MUC };

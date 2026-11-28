// Test đồng bộ phiên bản dữ liệu với backend (api/dong-bo.js + cache.xacNhan). Dùng đồng hồ giả của cache.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as c from '../src/api/cache.js';
import { NHAN, NHOM_MAY_CHU, KHI_GHI } from '../src/api/nhan-cache.js';
import { nhanPhienBan, nhanGhiCuaMinh, xoaTatCaVaMoc, mocHienTai } from '../src/api/dong-bo.js';

const phienBanBackend = createRequire(import.meta.url)('../../backend/src/utils/phien-ban.js');
let t = 0;
c.dongHo.now = () => t;
const pb = (nhom = {}, may_chu = 'm1') => ({ may_chu, nhom: { 'hoa-don': 0, kho: 0, 'san-pham': 0, 'nhan-su': 0, 'khuyen-mai': 0, 'khach-hang': 0, ...nhom } });
const tai = (khoa, nhan, opt = {}) => c.lay(khoa, async () => ({ v: khoa }), { ttl: 15_000, nhan, ...opt });

beforeEach(() => { xoaTatCaVaMoc(); c.datTuoiToiDa(600_000); t = 1_000_000; });

test('mapping: mọi nhóm của backend đều có ở frontend và ngược lại; mọi nhãn thuộc ít nhất một nhóm', () => {
  assert.deepEqual(Object.keys(NHOM_MAY_CHU).sort(), [...phienBanBackend.NHOM].sort());
  const phu = new Set(Object.values(NHOM_MAY_CHU).flat());
  for (const n of Object.values(NHAN)) assert.ok(phu.has(n), `nhãn "${n}" không thuộc nhóm backend nào -> chỉ còn dựa vào TTL`);
  for (const [ten, ds] of Object.entries(NHOM_MAY_CHU)) for (const n of ds) assert.ok(Object.values(NHAN).includes(n), `${ten}: nhãn lạ ${n}`);
});

test('mỗi hàm ghi ở web làm cũ nhãn nằm trong nhóm backend tương ứng (backend bump -> không bỏ sót)', () => {
  const nhomCuaGhi = { nguyenLieu: 'kho', ncc: 'kho', phieuNhap: 'kho', danhMuc: 'san-pham', sanPham: 'san-pham', congThuc: 'kho', nhanVien: 'nhan-su', ca: 'nhan-su', phanCong: 'nhan-su', khuyenMai: 'khuyen-mai', uuDai: 'khuyen-mai', khachHang: 'khach-hang' };
  for (const [ghi, ds] of Object.entries(KHI_GHI)) {
    assert.ok(nhomCuaGhi[ghi], `chưa khai báo nhóm backend cho KHI_GHI.${ghi}`);
    for (const n of ds) assert.ok(NHOM_MAY_CHU[nhomCuaGhi[ghi]].includes(n), `KHI_GHI.${ghi} làm cũ "${n}" nhưng nhóm backend "${nhomCuaGhi[ghi]}" không có nhãn đó`);
  }
});

test('lần đầu chỉ lập mốc: không làm cũ, không gia hạn', async () => {
  await tai('/a', [NHAN.HOA_DON]);
  const kq = nhanPhienBan(pb({ 'hoa-don': 5 }));
  assert.deepEqual(kq, { doi: [], xacNhan: 0, dauTien: true });
  assert.equal(c.biVoHieu('/a'), false);
});

test('nhóm tăng -> chỉ làm cũ mục mang nhãn của nhóm đó', async () => {
  nhanPhienBan(pb());
  await tai('/hd', [NHAN.HOA_DON]); await tai('/ncc', [NHAN.NCC]); await tai('/nv', [NHAN.NHAN_VIEN]);
  const kq = nhanPhienBan(pb({ 'hoa-don': 1 }));
  assert.deepEqual(kq.doi, ['hoa-don']);
  assert.equal(c.biVoHieu('/hd'), true);
  assert.equal(c.biVoHieu('/ncc'), false);
  assert.equal(c.biVoHieu('/nv'), false);
});

test('đơn hàng (nhóm hoa-don) làm cũ cả tồn kho, menu, báo cáo (mang nhãn HOA_DON), khách hàng', async () => {
  nhanPhienBan(pb());
  await tai('/ton', [NHAN.TON_KHO]); await tai('/menu', [NHAN.MENU]); await tai('/bc', [NHAN.HOA_DON, NHAN.PHIEU_NHAP]); await tai('/kh', [NHAN.KHACH_HANG]);
  nhanPhienBan(pb({ 'hoa-don': 1 }));
  for (const k of ['/ton', '/menu', '/bc', '/kh']) assert.equal(c.biVoHieu(k), true, k);
});

test('nhóm không đổi -> gia hạn mục (hết TTL vẫn dùng lại), nhưng không gia hạn mục thuộc nhóm đã đổi', async () => {
  nhanPhienBan(pb());
  await tai('/ncc', [NHAN.NCC]); await tai('/hd', [NHAN.HOA_DON]);
  t += 14_000;
  const kq = nhanPhienBan(pb({ 'hoa-don': 1 }));              // hóa đơn đổi, kho không đổi
  assert.equal(kq.xacNhan, 1);
  t += 14_000;                                                  // 28s kể từ lúc tải > TTL 15s
  assert.equal(c.cu('/ncc', 15_000), false, 'NCC được gia hạn nên còn tươi');
  assert.equal(c.cu('/hd', 15_000), true, 'hóa đơn đã bị làm cũ');
});

test('không gia hạn quá tuổi tối đa; mục khongGiaHan và mục không nhãn không được gia hạn', async () => {
  nhanPhienBan(pb());
  await tai('/ncc', [NHAN.NCC]); await tai('/km', [NHAN.KHUYEN_MAI], { khongGiaHan: true }); await tai('/khong-nhan', []);
  t += 10_000; nhanPhienBan(pb());
  t += 10_000;
  assert.equal(c.cu('/ncc', 15_000), false);
  assert.equal(c.cu('/km', 15_000), true, 'khongGiaHan: hết TTL là cũ');
  assert.equal(c.cu('/khong-nhan', 15_000), true, 'không biết phụ thuộc gì thì không gia hạn');
  c.datTuoiToiDa(25_000);
  t += 10_000; nhanPhienBan(pb());                              // tuổi tổng 30s >= 25s
  t += 10_000;
  assert.equal(c.cu('/ncc', 15_000), true, 'quá tuổi tối đa: không gia hạn nữa');
});

test('mục tải TRƯỚC khi có mốc không được gia hạn (có thể bị ghi xen giữa mà không biết); tải lại sau mốc thì được', async () => {
  await tai('/truoc', [NHAN.NCC]);
  nhanPhienBan(pb());
  await tai('/sau', [NHAN.NCC]);
  t += 14_000; const kq = nhanPhienBan(pb());
  assert.equal(kq.xacNhan, 1);
  t += 5_000;
  assert.equal(c.cu('/truoc', 15_000), true);
  assert.equal(c.cu('/sau', 15_000), false);
});

test('mục đang tải (dangGoi) không bị gia hạn nhầm; mục đã bị vô hiệu hóa không "sống lại"', async () => {
  nhanPhienBan(pb());
  await tai('/a', [NHAN.NCC]);
  c.voHieu([NHAN.NCC]);
  assert.equal(nhanPhienBan(pb()).xacNhan, 0);
  assert.equal(c.biVoHieu('/a'), true);
});

test('backend khởi động lại (may_chu đổi): mọi nhóm coi là đã đổi', async () => {
  nhanPhienBan(pb());
  await tai('/a', [NHAN.NCC]); await tai('/b', [NHAN.HOA_DON]);
  const kq = nhanPhienBan(pb({}, 'm2'));
  assert.equal(kq.khoiDongLai, true);
  assert.equal(c.biVoHieu('/a'), true); assert.equal(c.biVoHieu('/b'), true);
});

test('backend cũ (không có phien_ban) hoặc dữ liệu hỏng: bỏ qua, không lỗi', async () => {
  await tai('/a', [NHAN.NCC]);
  for (const x of [undefined, null, {}, { may_chu: 1 }, { may_chu: 'a', nhom: 3 }]) assert.equal(nhanPhienBan(x).boQua, true);
  assert.equal(c.biVoHieu('/a'), false);
  assert.equal(mocHienTai(), null);
});

test('nhóm lạ (backend thêm mà web chưa biết): không lỗi, không làm cũ gì', async () => {
  nhanPhienBan(pb());
  await tai('/a', [NHAN.NCC]);
  const x = pb(); x.nhom['nhom-moi'] = 3;
  assert.deepEqual(nhanPhienBan(x).doi, ['nhom-moi']);
  assert.equal(c.biVoHieu('/a'), false);
});

test('ghi của chính mình: bộ đếm nhích đúng 1 thì không coi là thay đổi của người khác', async () => {
  nhanPhienBan(pb({ kho: 4 }));
  assert.equal(nhanGhiCuaMinh('m1;kho;5'), true);
  await tai('/ncc', [NHAN.NCC]);
  assert.deepEqual(nhanPhienBan(pb({ kho: 5 })).doi, []);
  assert.equal(c.biVoHieu('/ncc'), false);
});

test('ghi của mình nhưng có người khác ghi xen vào (nhích > 1): giữ mốc để lần hỏi sau phát hiện', async () => {
  nhanPhienBan(pb({ kho: 4 }));
  assert.equal(nhanGhiCuaMinh('m1;kho;6'), false);
  await tai('/ncc', [NHAN.NCC]);
  assert.deepEqual(nhanPhienBan(pb({ kho: 6 })).doi, ['kho']);
  assert.equal(c.biVoHieu('/ncc'), true);
});

test('nhanGhiCuaMinh: chưa có mốc / máy chủ khác / định dạng sai thì bỏ qua', () => {
  assert.equal(nhanGhiCuaMinh('m1;kho;1'), false);
  nhanPhienBan(pb());
  for (const h of ['m2;kho;1', 'm1;kho', 'm1;kho;abc', '', undefined, null]) assert.equal(nhanGhiCuaMinh(h), false, String(h));
  assert.deepEqual(mocHienTai().nhom.kho, 0);
});

test('xoaTatCaVaMoc: bỏ cache và mốc (đổi người dùng)', async () => {
  nhanPhienBan(pb());
  await tai('/a', [NHAN.NCC]);
  xoaTatCaVaMoc();
  assert.equal(c.coData('/a'), false);
  assert.equal(mocHienTai(), null);
});

test('mã nguồn backend và frontend khớp quy ước header X-Phien-Ban', () => {
  const mw = fs.readFileSync(new URL('../../backend/src/middlewares/theo-doi-ghi.js', import.meta.url), 'utf8');
  const http = fs.readFileSync(new URL('../src/api/http.js', import.meta.url), 'utf8');
  assert.match(mw, /X-Phien-Ban/); assert.match(http, /X-Phien-Ban/);
});

test('cache.xacNhan(loaiTru): mục mang nhãn bị loại trừ không được gia hạn dù chưa bị vô hiệu hóa (phòng thủ nhiều lớp)', async () => {
  nhanPhienBan(pb());
  await tai('/a', [NHAN.NCC]); await tai('/b', [NHAN.NHAN_VIEN]);
  t += 14_000;
  assert.equal(c.xacNhan([NHAN.NCC]), 1);
  t += 5_000;
  assert.equal(c.cu('/a', 15_000), true);
  assert.equal(c.cu('/b', 15_000), false);
});

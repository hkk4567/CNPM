// Test lõi cache (api/cache.js) bằng bộ chạy test có sẵn của Node. Chạy: cd frontend && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../src/api/cache.js';

let t = 0;                                   // đồng hồ giả (ms)
c.dongHo.now = () => t;
const dem = () => { const f = async v => { f.n++; return typeof v === 'function' ? v() : v; }; f.n = 0; return f; };
const cho = () => { let xong; const p = new Promise(r => { xong = r; }); return { p, xong }; };
const lamLai = () => { c.xoaTatCa(); c.datLaiThongKe(); c.datGioiHan(300); t = 0; };

test('taoKhoa: không phụ thuộc thứ tự tham số, bỏ giá trị rỗng/undefined (khớp api/http.js)', () => {
  assert.equal(c.taoKhoa('/kho/nguyen-lieu', { trang: 2, tu_khoa: 'tran', moi_trang: 10 }), '/kho/nguyen-lieu?moi_trang=10&trang=2&tu_khoa=tran');
  assert.equal(c.taoKhoa('/kho/nguyen-lieu', { moi_trang: 10, tu_khoa: '', x: undefined, y: null }), '/kho/nguyen-lieu?moi_trang=10');
  assert.equal(c.taoKhoa('/danh-muc'), '/danh-muc');
  assert.notEqual(c.taoKhoa('/a', { trang: 1 }), c.taoKhoa('/a', { trang: 2 }));
});

test('còn tươi (tuổi < ttl): trả từ cache, không gọi ham', async () => {
  lamLai(); const f = dem();
  assert.equal(await c.lay('k', () => f('A'), { ttl: 1000 }), 'A');
  t = 999;
  assert.equal(await c.lay('k', () => f('B'), { ttl: 1000 }), 'A');
  assert.equal(f.n, 1);
  assert.equal(c.thongKe().tinhTrung, 1);
});

test('hết hạn (tuổi >= ttl): gọi lại, cu() báo cần làm mới nhưng dữ liệu cũ vẫn còn để hiển thị', async () => {
  lamLai(); const f = dem();
  await c.lay('k', () => f('A'), { ttl: 1000 });
  t = 1000;
  assert.equal(c.cu('k', 1000), true);
  assert.equal(c.doc('k').data, 'A');
  assert.equal(await c.lay('k', () => f('B'), { ttl: 1000 }), 'B');
  assert.equal(f.n, 2);
  assert.equal(c.cu('k', 1000), false);
});

test('gộp request: nhiều nơi cùng khóa đồng thời chỉ gọi 1 lần', async () => {
  lamLai(); const f = dem(); const g = cho();
  const ham = () => f(() => g.p);
  const ps = [c.lay('k', ham), c.lay('k', ham), c.lay('k', ham)];
  g.xong('X');
  assert.deepEqual(await Promise.all(ps), ['X', 'X', 'X']);
  assert.equal(f.n, 1);
  assert.equal(c.thongKe().gop, 2);
});

test('ep = true: luôn gọi lại dù còn tươi, và cập nhật cache', async () => {
  lamLai(); const f = dem();
  await c.lay('k', () => f('A'), { ttl: 99999 });
  assert.equal(await c.lay('k', () => f('B'), { ttl: 99999, ep: true }), 'B');
  assert.equal(c.doc('k').data, 'B');
  assert.equal(f.n, 2);
});

test('voHieu theo nhãn: chỉ mục có nhãn bị cũ, báo cho người nghe, lần lay sau gọi lại', async () => {
  lamLai(); const f = dem();
  await c.lay('nl?trang=1', () => f('n1'), { ttl: 99999, nhan: ['nguyen-lieu'] });
  await c.lay('nl?trang=2', () => f('n2'), { ttl: 99999, nhan: ['nguyen-lieu'] });
  await c.lay('ca', () => f('ca'), { ttl: 99999, nhan: ['ca'] });
  const tin = []; const huy = c.nghe('nl?trang=1', x => tin.push(x.loai));
  assert.equal(c.voHieu('nguyen-lieu'), 2);
  assert.deepEqual(tin, ['cu']);
  assert.equal(c.cu('ca', 99999), false);                       // nhãn khác: không bị ảnh hưởng
  assert.equal(await c.lay('nl?trang=1', () => f('n1-moi'), { ttl: 99999 }), 'n1-moi');
  assert.deepEqual(tin, ['cu', 'du-lieu']);
  huy();
});

test('kết quả của request bay TRƯỚC khi vô hiệu hóa không ghi đè dữ liệu mới', async () => {
  lamLai(); const cham = cho();
  const pCu = c.lay('k', () => cham.p, { nhan: ['x'] });         // request cũ, còn đang chờ
  c.voHieu('x');                                                 // ghi xong -> vô hiệu hóa
  assert.equal(await c.lay('k', async () => 'MOI', { nhan: ['x'] }), 'MOI');
  cham.xong('CU');                                               // request cũ về muộn
  await pCu;
  assert.equal(c.doc('k').data, 'MOI');
});

test('lỗi không được lưu; dữ liệu cũ giữ nguyên; lần sau gọi lại', async () => {
  lamLai();
  await c.lay('k', async () => 'A', { ttl: 10 });
  t = 20;
  await assert.rejects(c.lay('k', async () => { throw new Error('mạng'); }, { ttl: 10 }), /mạng/);
  assert.equal(c.doc('k').data, 'A');
  assert.equal(c.cu('k', 10), true);
  assert.equal(await c.lay('k', async () => 'B', { ttl: 10 }), 'B');
  // mục chưa từng có dữ liệu mà lỗi: không để lại dữ liệu giả
  await assert.rejects(c.lay('moi', async () => { throw new Error('x'); }));
  assert.equal(c.coData('moi'), false);
});

test('giới hạn số mục: bỏ mục lâu không dùng nhất, giữ mục đang có người nghe', async () => {
  lamLai(); c.datGioiHan(3);
  await c.lay('a', async () => 1); await c.lay('b', async () => 2);
  const huy = c.nghe('a', () => {});                              // 'a' đang hiển thị -> không bị xóa
  await c.lay('c', async () => 3); await c.lay('d', async () => 4);
  assert.equal(c.coData('a'), true);
  assert.equal(c.coData('b'), false);                             // lâu không dùng nhất và không ai nghe
  assert.ok(c.thongKe().soMuc <= 3);
  huy(); c.datGioiHan(300);
});

test('nghe: hủy đăng ký thì không nhận tin nữa; xoaTatCa bỏ hết dữ liệu', async () => {
  lamLai(); const tin = [];
  const huy = c.nghe('k', x => tin.push(x.loai));
  await c.lay('k', async () => 1, { nhan: ['t'] });
  huy();
  c.voHieu('t');
  assert.deepEqual(tin, ['du-lieu']);
  c.xoaTatCa();
  assert.equal(c.coData('k'), false);
  assert.equal(c.thongKe().soMuc, 0);
});

test('ep dùng chung request đang bay (nó chắc chắn bắt đầu sau lần ghi gần nhất)', async () => {
  lamLai(); const f = dem(); const g = cho();
  const p1 = c.lay('k', () => f(() => g.p));
  const p2 = c.lay('k', () => f('khac'), { ep: true });          // reload() trong lúc đang tải: không gọi lần 2
  g.xong('X');
  assert.deepEqual(await Promise.all([p1, p2]), ['X', 'X']);
  assert.equal(f.n, 1);
});

test('sauKhiGhi: bỏ MỌI request đang bay (kể cả mục không mang nhãn), chỉ mục mang nhãn bị cũ', async () => {
  lamLai(); const g = cho();
  await c.lay('co-nhan', async () => 'A', { nhan: ['x'], ttl: 99999 });
  await c.lay('khong-nhan', async () => 'B', { ttl: 99999 });
  const bay = c.lay('dang-bay', () => g.p);                      // request bắt đầu TRƯỚC khi ghi
  assert.equal(c.sauKhiGhi(['x']), 1);
  assert.equal(c.biVoHieu('co-nhan'), true);
  assert.equal(c.biVoHieu('khong-nhan'), false);
  assert.equal(await c.lay('dang-bay', async () => 'MOI'), 'MOI'); // không dùng chung request cũ
  g.xong('CU'); await bay;
  assert.equal(c.doc('dang-bay').data, 'MOI');                   // kết quả cũ không ghi đè
});

test('biVoHieu: true sau voHieu, false sau khi tải lại', async () => {
  lamLai();
  await c.lay('k', async () => 1, { nhan: ['x'], ttl: 99999 });
  assert.equal(c.biVoHieu('k'), false);
  c.voHieu('x');
  assert.equal(c.biVoHieu('k'), true);
  await c.lay('k', async () => 2, { ttl: 99999 });
  assert.equal(c.biVoHieu('k'), false);
});

test('người nghe gọi lay() ngay trong lúc được báo tin (như useApi) thì voHieu/sauKhiGhi vẫn kết thúc, mỗi mục chỉ báo 1 lần', async () => {
  lamLai();
  await c.lay('a', async () => 1, { nhan: ['x'], ttl: 99999 });
  await c.lay('b', async () => 2, { nhan: ['x'], ttl: 99999 });
  const dem = { a: 0, b: 0 };
  for (const k of ['a', 'b']) c.nghe(k, tin => {
    if (tin.loai !== 'cu') return;
    if (++dem[k] > 5) throw new Error('lặp vô hạn');           // chặn để test thất bại thay vì treo
    c.lay(k, async () => 99, { ttl: 99999 });                  // giống hook tải lại: đụng vào Map ngay trong lúc báo tin
  });
  assert.equal(c.voHieu('x'), 2);
  assert.deepEqual(dem, { a: 1, b: 1 });
  assert.equal(c.sauKhiGhi(['x']), 2);
  assert.deepEqual(dem, { a: 2, b: 2 });
});

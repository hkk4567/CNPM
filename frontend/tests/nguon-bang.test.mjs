// Test nguonBang (api/nguon.js): tải đủ mọi trang, hoặc dừng ở trang đầu khi bảng quá lớn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nguonBang } from '../src/api/nguon.js';

const gia = n => { const goi = []; const f = async p => { goi.push(p.trang); const tu = (p.trang - 1) * p.moi_trang;
  return { data: Array.from({ length: Math.max(0, Math.min(p.moi_trang, n - tu)) }, (_, i) => tu + i), tong_so_ban_ghi: n }; }; return { f, goi }; };

test('một trang: 1 request, daDu', async () => {
  const { f, goi } = gia(30);
  const r = await nguonBang('x', {}, f, { moiTrang: 100 }).ham();
  assert.equal(r.data.length, 30); assert.equal(r.daDu, true); assert.deepEqual(goi, [1]);
});

test('nhiều trang: gộp đúng thứ tự, không trùng, không thiếu', async () => {
  const { f, goi } = gia(250);
  const r = await nguonBang('x', {}, f, { moiTrang: 100 }).ham();
  assert.deepEqual(r.data, [...Array(250).keys()]); assert.equal(r.daDu, true);
  assert.deepEqual([...goi].sort(), [1, 2, 3]);
});

test('đúng ranh giới trang (200 dòng, 100/trang): 2 request', async () => {
  const { f, goi } = gia(200);
  const r = await nguonBang('x', {}, f, { moiTrang: 100 }).ham();
  assert.equal(r.data.length, 200); assert.deepEqual([...goi].sort(), [1, 2]);
});

test('quá toiDa: chỉ lấy trang đầu, daDu = false', async () => {
  const { f, goi } = gia(600);
  const r = await nguonBang('x', {}, f, { moiTrang: 100, toiDa: 500 }).ham();
  assert.equal(r.daDu, false); assert.equal(r.data.length, 100); assert.equal(r.tong_so_ban_ghi, 600); assert.deepEqual(goi, [1]);
});

test('bảng rỗng: daDu', async () => {
  const { f } = gia(0);
  const r = await nguonBang('x', {}, f).ham();
  assert.deepEqual(r.data, []); assert.equal(r.daDu, true);
});

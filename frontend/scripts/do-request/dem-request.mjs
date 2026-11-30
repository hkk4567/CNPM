// BƯỚC 0 – ĐO BASELINE: đếm request /api mà giao diện gửi đi trong các kịch bản dùng thực tế.
// Mỗi request GET = 1 lần chạm backend -> MySQL. "Lặp" = request có cùng (method + đường dẫn + tham số) đã gửi trước đó
// trong cùng kịch bản, tức là dữ liệu đã từng tải về rồi mà vẫn hỏi lại (phần có thể tiết kiệm nhờ cache).
// Request KHÔNG chạm MySQL (backend chỉ đọc file/token) được tách riêng, không tính vào số "chạm DB":
//   /he-thong/trang-an (đọc backend/config/trang-an.json; frontend cố ý hỏi lại mỗi lần đổi trang), /auth/toi (giải mã token).
// Chạy: bash scripts/do-request/chay.sh baseline     (trước khi tối ưu)
//       bash scripts/do-request/chay.sh sau-buoc-1   (sau mỗi bước; tự so với baseline)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { caiBackendGia } from './du-lieu-gia.mjs';

const require = createRequire(import.meta.url); // ESM không đọc NODE_PATH, require thì có
const { chromium } = require('playwright');

const GOC = process.env.URL || 'http://localhost:4173/quan-ly';
const THE = process.argv[2] || 'thu';
const RA = new URL('./ket-qua/', import.meta.url).pathname;
fs.mkdirSync(RA, { recursive: true });

const trinhDuyet = await chromium.launch();
const nguCanh = await trinhDuyet.newContext({ viewport: { width: 1360, height: 900 } });
await nguCanh.addInitScript(() => { try { localStorage.setItem('cafe_token', 't'); } catch { /* bỏ qua */ } });
const trang = await nguCanh.newPage();
const loiTrang = [];
trang.on('pageerror', e => loiTrang.push(e.message));
const chuaGiaLap = await caiBackendGia(trang);

// ---- bộ đếm ----
let dangDem = null;
const khoa = (pt, p, qs) => `${pt} ${p}${qs ? `?${[...new URLSearchParams(qs)].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('&')}` : ''}`;
trang.on('request', r => {
  if (!dangDem) return;
  const u = new URL(r.url());
  if (!u.pathname.includes('/api/')) return;
  dangDem.ds.push(khoa(r.method(), u.pathname.replace(/^.*\/api/, ''), u.search.slice(1)));
});
const ngu = ms => trang.waitForTimeout(ms);
const yen = async () => { await ngu(800); await trang.waitForLoadState('networkidle'); };   // 300ms debounce + trễ mạng giả
const vaoTrang = async duong => { await trang.goto(GOC + duong); await trang.waitForLoadState('networkidle'); await ngu(300); };
const bam = async sel => { await trang.locator(sel).first().click(); await yen(); };            // điều hướng trong SPA (không tải lại trang)
const menu = href => bam(`nav.menu a[href="${href}"]`);
const tab = href => bam(`nav.the-tab a[href="${href}"]`);

const kichBan = [
  { ten: 'chuyen-tab-kho', mota: 'Kho: Tồn kho → Nguyên liệu → Lịch sử nhập → Nhà cung cấp → Tồn kho → Nguyên liệu → Nhà cung cấp',
    batDau: () => vaoTrang('/kho'),
    chay: async () => { for (const h of ['/kho/nguyen-lieu', '/kho/lich-su-nhap', '/kho/nha-cung-cap', '/kho', '/kho/nguyen-lieu', '/kho/nha-cung-cap']) await tab(h); } },
  { ten: 'vao-lai-trang', mota: 'Sản phẩm → Khuyến mãi → Sản phẩm → Khuyến mãi → Sản phẩm (qua menu bên)',
    batDau: () => vaoTrang('/san-pham'),
    chay: async () => { for (const h of ['/khuyen-mai', '/san-pham', '/khuyen-mai', '/san-pham']) await menu(h); } },
  { ten: 'go-roi-xoa-tim', mota: 'Nguyên liệu: gõ "tran" → xóa → gõ lại "tran" → xóa 1 ký tự "tra" → gõ lại "tran"',
    batDau: () => vaoTrang('/kho/nguyen-lieu'),
    chay: async () => {
      const o = trang.locator('#tk-nl');
      await o.pressSequentially('tran', { delay: 50 }); await yen();
      await o.fill(''); await yen();
      await o.pressSequentially('tran', { delay: 50 }); await yen();
      await o.press('Backspace'); await yen();
      await o.press('End'); await o.pressSequentially('n', { delay: 50 }); await yen();
    } },
  { ten: 'go-tang-dan', mota: 'Nguyên liệu: gõ chậm "c" → "ca" → "caf" → "cafe" (mỗi bước dừng quá 300ms)',
    batDau: () => vaoTrang('/kho/nguyen-lieu'),
    chay: async () => { const o = trang.locator('#tk-nl'); for (const ch of 'cafe') { await o.pressSequentially(ch, { delay: 30 }); await yen(); } } },
  { ten: 'dung-chung-nhan-su', mota: 'Lịch làm việc → Nhân viên → Lịch làm việc → Nhân viên (cùng danh sách nhân viên/ca)',
    batDau: () => vaoTrang('/lich-lam-viec'),
    chay: async () => { for (const h of ['/nhan-vien', '/lich-lam-viec', '/nhan-vien']) await menu(h); } },
  { ten: 'xem-bao-cao', mota: 'Báo cáo: tab Sản phẩm bán chạy → rời sang Sản phẩm → quay lại Báo cáo → đổi từ ngày rồi đổi lại (Xem báo cáo)',
    batDau: () => vaoTrang('/bao-cao'),
    chay: async () => {
      await tab('/bao-cao/san-pham');
      await menu('/san-pham'); await menu('/bao-cao');
      const tu = await trang.locator('#bc-tu').inputValue();
      for (const v of ['2026-09-01', tu]) { await trang.locator('#bc-tu').fill(v); await trang.getByRole('button', { name: 'Xem báo cáo' }).click(); await yen(); }
    } },
  { ten: 'xem-cong-thuc', mota: 'Sản phẩm: mở công thức của Cà phê đen → Cà phê sữa → Trà đào cam sả → Cà phê đen (mở lại) → Bánh tiramisu',
    batDau: () => vaoTrang('/san-pham'),
    chay: async () => { for (const t of ['Cà phê đen', 'Cà phê sữa', 'Trà đào cam sả', 'Cà phê đen', 'Bánh tiramisu']) { await trang.locator('table tbody tr', { hasText: t }).first().click(); await yen(); } } },
];

const KHONG_CHAM_DB = ['/he-thong/trang-an', '/auth/toi'];
const chamDb = x => !KHONG_CHAM_DB.some(p => x.split(' ')[1].split('?')[0] === p);
const ketQua = [];
for (const k of kichBan) {
  await k.batDau();                       // tải trang đầu tiên: KHÔNG tính (ai cũng phải tải lần đầu)
  dangDem = { ten: k.ten, ds: [] };
  await k.chay();
  const tatCa = dangDem.ds; dangDem = null;
  const ds = tatCa.filter(chamDb);          // request chạm MySQL
  const da = new Set(); let lap = 0; const theoDuong = {};
  for (const x of ds) { if (da.has(x)) lap++; da.add(x); const p = x.split('?')[0]; theoDuong[p] = (theoDuong[p] || 0) + 1; }
  ketQua.push({ ten: k.ten, mota: k.mota, tongTatCa: tatCa.length, tong: ds.length, rieng: da.size, lap, theoDuong, request: ds, khongChamDb: tatCa.length - ds.length });
}
await trinhDuyet.close();

// ---- báo cáo ----
const dong = (a, b, c, d, e = '') => `${String(a).padEnd(22)}${String(b).padStart(11)}${String(c).padStart(13)}${String(d).padStart(9)}${e === '' ? '' : String(e).padStart(14)}`;
console.log(`\n=== ĐO REQUEST /api [${THE}] ===`);
console.log(dong('kịch bản', 'chạm DB', 'khóa riêng', 'lặp', 'không chạm DB'));
for (const r of ketQua) console.log(dong(r.ten, r.tong, r.rieng, r.lap, r.khongChamDb));
const tong = ketQua.reduce((s, r) => s + r.tong, 0); const lap = ketQua.reduce((s, r) => s + r.lap, 0);
console.log(dong('CỘNG', tong, ketQua.reduce((s, r) => s + r.rieng, 0), lap, ketQua.reduce((s, r) => s + r.khongChamDb, 0)));
console.log('(chạm DB = request GET/ghi xuống backend rồi MySQL; lặp = cùng khóa đã gửi trước đó trong kịch bản)');
console.log('\nChi tiết theo đường dẫn:');
for (const r of ketQua) console.log(` · ${r.ten}: ${Object.entries(r.theoDuong).map(([p, n]) => `${p} ×${n}`).join(', ') || '(không có request)'}`);
if (chuaGiaLap.length) console.log('\nCHƯA GIẢ LẬP (cần bổ sung du-lieu-gia.mjs):', [...new Set(chuaGiaLap)].join('; '));
if (loiTrang.length) console.log('\nLỖI TRANG:', [...new Set(loiTrang)].join(' | '));

fs.writeFileSync(`${RA}${THE}.json`, JSON.stringify({ the: THE, luc: new Date().toISOString(), tong, lap, kichBan: ketQua }, null, 2));
const bl = `${RA}baseline.json`;
if (THE !== 'baseline' && fs.existsSync(bl)) {
  const goc = JSON.parse(fs.readFileSync(bl, 'utf8'));
  console.log(`\n--- So với baseline (${goc.tong} request chạm DB) ---`);
  console.log(dong('kịch bản', 'baseline', THE.slice(0, 11), 'giảm'));
  for (const r of ketQua) { const g = goc.kichBan.find(x => x.ten === r.ten)?.tong ?? 0; console.log(dong(r.ten, g, r.tong, g ? `${Math.round((1 - r.tong / g) * 100)}%` : '-')); }
  console.log(dong('CỘNG', goc.tong, tong, `${Math.round((1 - tong / goc.tong) * 100)}%`));
}
console.log(`\nĐã lưu: scripts/do-request/ket-qua/${THE}.json`);

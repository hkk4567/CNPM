// Kiểm tra tích hợp BƯỚC 5b: công thức sản phẩm tải MỘT lần cho mọi sản phẩm (GET /kho/cong-thuc), tra cục bộ; lưu thì làm mới đúng 1 lần;
// sửa nguyên liệu thì làm cũ; bảng quá lớn (da_du = false) thì quay về xem từng sản phẩm.
// Chạy: bash scripts/do-request/chay.sh kiem-tra
import { createRequire } from 'node:module';
import { caiBackendGia } from './du-lieu-gia.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const GOC = process.env.URL || 'http://localhost:4173/quan-ly';
const trinhDuyet = await chromium.launch();
let loi = 0;
const kiemTra = (dk, mota) => { if (!dk) { loi++; console.error('FAIL:', mota); } else console.log('ok  :', mota); };

async function moTrang(tuyChon = {}) {
  const nguCanh = await trinhDuyet.newContext({ viewport: { width: 1360, height: 900 } });
  await nguCanh.addInitScript(() => { try { localStorage.setItem('cafe_token', 't'); } catch { /* bỏ qua */ } });
  const trang = await nguCanh.newPage();
  const loiTrang = []; trang.on('pageerror', e => loiTrang.push(e.message));
  await caiBackendGia(trang, tuyChon);
  const get = [];
  trang.on('request', r => { if (r.method() !== 'GET') return; const u = new URL(r.url()); if (u.pathname.includes('/api/')) get.push(u.pathname.replace(/^.*\/api/, '') + u.search); });
  const yen = async () => { await trang.waitForTimeout(700); await trang.waitForLoadState('networkidle'); };
  const chon = async ten => { await trang.locator('table tbody tr', { hasText: ten }).first().click(); await yen(); };
  const congThuc = () => trang.locator('section[aria-label="Công thức"]');
  return { trang, get, loiTrang, yen, chon, congThuc, so: re => get.filter(x => re.test(x)).length };
}
const TAT_CA = /^\/kho\/cong-thuc$/, RIENG = /^\/kho\/cong-thuc\/\d+$/;

// ===== A. Đường chính: 1 request cho mọi sản phẩm =====
{
  const { trang, so, yen, chon, congThuc, loiTrang } = await moTrang();
  await trang.goto(`${GOC}/san-pham`); await yen();
  kiemTra(so(TAT_CA) === 0, `A0 chưa mở sản phẩm nào: chưa tải công thức (${so(TAT_CA)})`);
  await chon('Cà phê đen');
  kiemTra((await congThuc().innerText()).includes('Cà phê bột') && so(TAT_CA) === 1, `A1 mở Cà phê đen: thấy công thức, 1 request tải tất cả (${so(TAT_CA)})`);
  await chon('Cà phê sữa'); await chon('Trà đào cam sả'); await chon('Bánh tiramisu');
  kiemTra((await congThuc().innerText()).includes('Cacao') && so(TAT_CA) === 1 && so(RIENG) === 0, `A2 mở thêm 3 sản phẩm khác: 0 request thêm (tất cả ${so(TAT_CA)}, riêng ${so(RIENG)})`);
  await chon('Bạc xỉu');
  kiemTra((await congThuc().innerText()).includes('Chưa có công thức') && so(TAT_CA) === 1, 'A3 sản phẩm chưa có công thức: hiện "Chưa có công thức", không gọi thêm');

  // lưu công thức của Bạc xỉu: thêm Sữa tươi 50
  await congThuc().getByRole('button', { name: 'Thêm công thức' }).click();
  await congThuc().getByRole('button', { name: 'Thêm nguyên liệu' }).click();
  await congThuc().getByLabel('Nguyên liệu dòng 1').selectOption({ label: 'Sữa tươi' });
  await congThuc().getByLabel('Định lượng dòng 1').fill('50');
  await congThuc().getByRole('button', { name: 'Lưu công thức' }).click();
  await trang.getByText('Đã lưu công thức').waitFor(); await yen();
  kiemTra(so(TAT_CA) === 2 && so(RIENG) === 0, `A4 lưu công thức: tải lại tất cả đúng 1 lần, không gọi riêng (tất cả ${so(TAT_CA)}, riêng ${so(RIENG)})`);
  kiemTra((await congThuc().innerText()).includes('Sữa tươi') && (await congThuc().innerText()).includes('50'), 'A5 công thức vừa lưu hiện đúng');
  await chon('Cà phê đen'); await chon('Bạc xỉu');
  kiemTra(so(TAT_CA) === 2, `A6 đổi qua lại giữa các sản phẩm sau khi lưu: 0 request thêm (${so(TAT_CA)})`);

  // sửa nguyên liệu (đổi tên) làm cũ công thức: dùng mốc "người khác ghi" nhóm kho qua thêm nguyên liệu ở màn Kho
  await trang.locator('nav.menu a[href="/kho"]').first().click(); await yen();
  await trang.locator('nav.the-tab a[href="/kho/nguyen-lieu"]').first().click(); await yen();
  await trang.getByRole('button', { name: 'Thêm nguyên liệu' }).first().click();
  await trang.locator('#nl-ten').fill('Ca cao đặc biệt'); await trang.locator('#nl-dv').fill('g'); await trang.locator('#nl-muc').fill('100');
  await trang.getByRole('button', { name: 'Thêm nguyên liệu' }).last().click();
  await trang.getByText('Đã thêm nguyên liệu').waitFor(); await yen();
  const truoc = so(TAT_CA);
  await trang.locator('nav.menu a[href="/san-pham"]').first().click(); await yen();
  await chon('Cà phê đen');
  kiemTra(so(TAT_CA) === truoc + 1, `A7 sau khi thêm/sửa nguyên liệu: công thức tải lại 1 lần khi cần (+${so(TAT_CA) - truoc})`);
  kiemTra(loiTrang.length === 0, `A8 không có lỗi JavaScript ${loiTrang.join(' | ')}`);
}

// ===== B. Bảng công thức quá lớn: quay về xem từng sản phẩm =====
{
  const { trang, so, yen, chon, congThuc, loiTrang } = await moTrang({ congThucQuaLon: true });
  await trang.goto(`${GOC}/san-pham`); await yen();
  await chon('Cà phê đen');
  kiemTra((await congThuc().innerText()).includes('Cà phê bột'), 'B1 da_du = false: vẫn thấy công thức đúng (xem riêng từng sản phẩm)');
  kiemTra(so(TAT_CA) === 1 && so(RIENG) === 1, `B2 1 request tất cả (bị từ chối) + 1 request riêng (${so(TAT_CA)} + ${so(RIENG)})`);
  await chon('Cà phê sữa');
  kiemTra(so(RIENG) === 2 && so(TAT_CA) === 1, `B3 sản phẩm khác: +1 request riêng, không gọi lại tất cả (${so(TAT_CA)} + ${so(RIENG)})`);
  await congThuc().getByRole('button', { name: 'Sửa công thức' }).click();
  await congThuc().getByLabel('Định lượng dòng 1').fill('25');
  await congThuc().getByRole('button', { name: 'Lưu công thức' }).click();
  await trang.getByText('Đã lưu công thức').waitFor(); await yen();
  kiemTra((await congThuc().innerText()).includes('25'), 'B4 lưu ở chế độ quay về: công thức mới hiện đúng');
  kiemTra(loiTrang.length === 0, `B5 không có lỗi JavaScript ${loiTrang.join(' | ')}`);
}

await trinhDuyet.close();
console.log(loi ? `\n${loi} kiểm tra HỎNG` : '\nTất cả kiểm tra công thức đạt');
process.exit(loi ? 1 : 0);

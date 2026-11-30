// Kiểm tra tích hợp BƯỚC 5: web nhận bộ đếm phiên bản từ backend (kèm /he-thong/trang-an) để
//   A. biết người khác (app mobile) vừa ghi -> làm cũ cache NGAY, không đợi TTL
//   B. không tải lại lần thứ hai sau lần ghi của chính mình
//   C. gia hạn cache khi backend xác nhận chưa ghi gì (quá TTL vẫn không tải lại); backend cũ không có phien_ban thì vẫn theo TTL như trước
// Chạy: bash scripts/do-request/chay.sh kiem-tra
import { createRequire } from 'node:module';
import { caiBackendGia } from './du-lieu-gia.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const GOC = process.env.URL || 'http://localhost:4173/quan-ly';
const trinhDuyet = await chromium.launch();
let loi = 0;
const kiemTra = (dk, mota) => { if (!dk) { loi++; console.error('FAIL:', mota); } else console.log('ok  :', mota); };

async function moTrang(tuyChon = {}, dongHoGia = false) {
  const nguCanh = await trinhDuyet.newContext({ viewport: { width: 1360, height: 900 } });
  await nguCanh.addInitScript(() => { try { localStorage.setItem('cafe_token', 't'); } catch { /* bỏ qua */ } });
  const trang = await nguCanh.newPage();
  const loiTrang = []; trang.on('pageerror', e => loiTrang.push(e.message));
  if (dongHoGia) await trang.clock.install();
  await caiBackendGia(trang, tuyChon);
  const get = [];
  trang.on('request', r => { if (r.method() !== 'GET') return; const u = new URL(r.url()); if (u.pathname.includes('/api/')) get.push(u.pathname.replace(/^.*\/api/, '') + u.search); });
  const yen = async () => { await trang.waitForTimeout(700); await trang.waitForLoadState('networkidle'); };
  return {
    trang, get, loiTrang, yen,
    so: re => get.filter(x => re.test(x)).length,
    menuBen: async h => { await trang.locator(`nav.menu a[href="${h}"]`).first().click(); await yen(); },
    tab: async h => { await trang.locator(`nav.the-tab a[href="${h}"]`).first().click(); await yen(); },
    nguoiKhacGhi: () => trang.evaluate(() => fetch('/api/__test/ghi-tu-may-khac')),
    hoiPhienBan: async () => { await trang.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await yen(); },   // web hỏi lại trang-an như khi tab hiện lại
  };
}

// ===== A. Người khác ghi =====
{
  const { trang, so, yen, menuBen, nguoiKhacGhi, hoiPhienBan, loiTrang } = await moTrang();
  const HD = /^\/hoa-don\?/;
  await trang.goto(`${GOC}/hoa-don`); await yen();
  const hang = () => trang.locator('table tbody tr').count();
  kiemTra(await hang() === 3 && so(HD) === 1, `A1 vào Hóa đơn: 3 hóa đơn, 1 request (${await hang()} dòng, ${so(HD)} request)`);
  await nguoiKhacGhi();
  await hoiPhienBan();
  kiemTra(await hang() === 4 && so(HD) === 2, `A2 app khác thêm hóa đơn: trang đang mở tự cập nhật, không đợi TTL 15 giây (${await hang()} dòng, ${so(HD)} request)`);
  await nguoiKhacGhi();
  await menuBen('/san-pham'); await menuBen('/hoa-don');
  kiemTra(await hang() === 5 && so(HD) === 3, `A3 thêm lần nữa rồi đổi trang qua lại: thấy ngay hóa đơn mới (${await hang()} dòng, ${so(HD)} request)`);
  await hoiPhienBan();
  kiemTra(so(HD) === 3, `A4 không ai ghi thêm: hỏi phiên bản không làm tải lại (${so(HD)} request)`);
  kiemTra(loiTrang.length === 0, `A5 không có lỗi JavaScript (${loiTrang.join(' | ')})`);
  await trang.context().close();
}

// ===== B. Tự ghi: không tải lại đôi =====
{
  const { trang, so, yen, tab, hoiPhienBan, loiTrang } = await moTrang();
  const NL = /^\/kho\/nguyen-lieu\?/;
  await trang.goto(`${GOC}/kho/nguyen-lieu`); await yen();
  const nl0 = so(NL);
  await trang.getByRole('button', { name: 'Thêm nguyên liệu' }).first().click();
  await trang.locator('#nl-ten').fill('Bột matcha'); await trang.locator('#nl-dv').fill('g'); await trang.locator('#nl-muc').fill('50');
  await trang.getByRole('button', { name: 'Thêm nguyên liệu' }).last().click();
  await trang.getByText('Đã thêm nguyên liệu').waitFor(); await yen();
  kiemTra(so(NL) === nl0 + 1, `B1 tự thêm nguyên liệu: bảng tải lại đúng 1 lần (+${so(NL) - nl0})`);
  await hoiPhienBan();
  kiemTra(so(NL) === nl0 + 1, `B2 hỏi phiên bản sau lần ghi của mình: KHÔNG tải lại thêm (+${so(NL) - nl0})`);
  await tab('/kho'); await tab('/kho/nguyen-lieu'); await hoiPhienBan();
  kiemTra(so(NL) === nl0 + 1, `B3 đổi tab qua lại: vẫn không tải lại thêm (+${so(NL) - nl0})`);
  kiemTra(loiTrang.length === 0, `B4 không có lỗi JavaScript (${loiTrang.join(' | ')})`);
  await trang.context().close();
}

// ===== C. Gia hạn khi chưa ai ghi (đồng hồ giả: tua nhanh) =====
async function kichBanGiaHan(tuyChon, nhan) {
  const { trang, so, yen, menuBen, tab, loiTrang } = await moTrang(tuyChon, true);
  const NCC = /^\/kho\/nha-cung-cap\?/;
  await trang.goto(`${GOC}/hoa-don`); await yen();                        // mốc phiên bản được lập ở đây
  await menuBen('/kho'); await tab('/kho/nha-cung-cap');                    // tải danh sách NCC SAU khi đã có mốc (TTL 1 phút)
  const dau = so(NCC);
  await menuBen('/hoa-don');
  for (let i = 0; i < 4; i++) { await trang.clock.runFor(30_000); await trang.waitForTimeout(400); await trang.waitForLoadState('networkidle'); }   // 2 phút trôi qua, TrangAn hỏi mỗi 30 giây
  await menuBen('/kho'); await tab('/kho/nha-cung-cap');
  const them = so(NCC) - dau;
  console.log(nhan(dau, them));
  if (loiTrang.length) { loi++; console.error('FAIL: lỗi JavaScript', loiTrang.join(' | ')); }
  await trang.context().close();
  return them;
}
const themCoDongBo = await kichBanGiaHan({}, (d, t) => `     (có phien_ban: ${d} request lúc đầu, +${t} sau 2 phút)`);
kiemTra(themCoDongBo === 0, `C1 backend có bộ đếm, 2 phút không ai ghi: danh sách NCC (TTL 1 phút) vẫn dùng lại, +${themCoDongBo} request`);
const themBackendCu = await kichBanGiaHan({ khongPhienBan: true }, (d, t) => `     (backend cũ: ${d} request lúc đầu, +${t} sau 2 phút)`);
kiemTra(themBackendCu === 1, `C2 backend cũ (không có phien_ban): vẫn theo TTL như trước, quá hạn thì tải lại +${themBackendCu} request`);

await trinhDuyet.close();
console.log(loi ? `\n${loi} kiểm tra THẤT BẠI` : '\nTất cả kiểm tra đạt');
process.exitCode = loi ? 1 : 0;

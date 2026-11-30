// Kiểm tra tích hợp BƯỚC 4: các danh sách còn lại (Hóa đơn, Lịch sử nhập, Khuyến mãi, Lịch tuần, Khách hàng) cache theo khóa từng trang / từng bộ lọc,
// chi tiết cũng được cache, và ghi (thêm khách) làm cũ đúng chỗ, chỉ tải lại 1 lần dù trang còn gọi reload() thủ công.
// Chạy: bash scripts/do-request/chay.sh kiem-tra
import { createRequire } from 'node:module';
import { caiBackendGia } from './du-lieu-gia.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const GOC = process.env.URL || 'http://localhost:4173/quan-ly';

const trinhDuyet = await chromium.launch();
const nguCanh = await trinhDuyet.newContext({ viewport: { width: 1360, height: 900 } });
await nguCanh.addInitScript(() => { try { localStorage.setItem('cafe_token', 't'); } catch { /* bỏ qua */ } });
const trang = await nguCanh.newPage();
const loiTrang = []; trang.on('pageerror', e => loiTrang.push(e.message));
await caiBackendGia(trang);
const get = [];
trang.on('request', r => { if (r.method() !== 'GET') return; const u = new URL(r.url()); if (u.pathname.includes('/api/')) get.push(u.pathname.replace(/^.*\/api/, '') + u.search); });
const so = re => get.filter(x => re.test(x)).length;
const yen = async () => { await trang.waitForTimeout(700); await trang.waitForLoadState('networkidle'); };
const menuBen = async h => { await trang.locator(`nav.menu a[href="${h}"]`).first().click(); await yen(); };
const tab = async h => { await trang.locator(`nav.the-tab a[href="${h}"]`).first().click(); await yen(); };
let loi = 0;
const kiemTra = (dk, mota) => { if (!dk) { loi++; console.error('FAIL:', mota); } else console.log('ok  :', mota); };

// ===== 1. Hóa đơn: bộ lọc + chi tiết =====
const HD = /^\/hoa-don\?/, HD_CT = /^\/hoa-don\/\d+$/;
await trang.goto(`${GOC}/hoa-don`); await yen();
kiemTra(so(HD) === 1, `Hóa đơn: vào trang 1 request (thực tế ${so(HD)})`);
await trang.locator('#hd-tt').selectOption('huy'); await yen();
kiemTra(so(HD) === 2 && await trang.locator('table tbody tr').count() === 1, `lọc "Đã hủy": +1 request, ra 1 hóa đơn (tổng ${so(HD)})`);
await trang.locator('#hd-tt').selectOption(''); await yen();
await trang.locator('#hd-tt').selectOption('huy'); await yen();
kiemTra(so(HD) === 2, `đổi qua lại bộ lọc đã xem trong TTL: 0 request thêm (tổng ${so(HD)})`);
await trang.locator('#hd-tt').selectOption(''); await yen();
await trang.locator('table tbody tr').first().click(); await yen();
kiemTra(so(HD_CT) === 1, `mở chi tiết hóa đơn: 1 request (thực tế ${so(HD_CT)})`);
await trang.getByRole('button', { name: 'Đóng panel' }).click();
await trang.locator('table tbody tr').first().click(); await yen();
kiemTra(so(HD_CT) === 1, `mở lại đúng hóa đơn đó: 0 request thêm (tổng ${so(HD_CT)})`);

// ===== 2. Lịch sử nhập: danh sách + chi tiết =====
const PN = /^\/kho\/phieu-nhap\?/, PN_CT = /^\/kho\/phieu-nhap\/\d+$/;
await trang.goto(`${GOC}/kho/lich-su-nhap`); await yen();
const pn0 = so(PN);
await trang.locator('table tbody tr').first().click(); await yen();
await trang.keyboard.press('Escape'); await yen();
await trang.locator('table tbody tr').first().click(); await yen();
await trang.keyboard.press('Escape');
kiemTra(so(PN_CT) === 1, `phiếu nhập: mở chi tiết 2 lần chỉ gọi 1 request (thực tế ${so(PN_CT)})`);
await tab('/kho'); await tab('/kho/lich-su-nhap');
kiemTra(so(PN) === pn0, `qua lại tab Tồn kho ↔ Lịch sử nhập: danh sách phiếu không tải lại (${pn0} -> ${so(PN)})`);

// ===== 3. Khuyến mãi: vào lại trong TTL =====
const KM = /^\/khuyen-mai\?/;
await menuBen('/khuyen-mai'); const km0 = so(KM);
await menuBen('/san-pham'); await menuBen('/khuyen-mai');
kiemTra(km0 === 1 && so(KM) === 1, `Khuyến mãi: vào lại trong TTL không tải lại danh sách (trước ${km0}, sau ${so(KM)}; trước Bước 4 là 2)`);

// ===== 4. Lịch tuần: đổi tuần qua lại =====
const LT = /^\/nhan-su\/lich-tuan/;
await trang.goto(`${GOC}/lich-lam-viec`); await yen();
const lt0 = so(LT);
await trang.getByRole('button', { name: 'Tuần sau' }).click(); await yen();
await trang.getByRole('button', { name: 'Tuần trước' }).click(); await yen();
await trang.getByRole('button', { name: 'Tuần sau' }).click(); await yen();
kiemTra(so(LT) === lt0 + 1, `Lịch tuần: tuần sau 1 request, quay lại và sang lần nữa 0 request (${lt0} -> ${so(LT)})`);

// ===== 5. Khách hàng: tìm theo từ khóa, ghi làm cũ =====
const KH = /^\/khach-hang\?tu_khoa=an$/;
await trang.goto(`${GOC}/khach-hang`); await yen();
kiemTra(so(/^\/khach-hang/) === 0, 'chưa nhập từ khóa: không gọi API');
await trang.locator('#kh-tim').fill('an'); await yen();
kiemTra(so(KH) === 1 && await trang.locator('table tbody tr').count() === 1, `tìm "an": 1 request, ra 1 khách (thực tế ${so(KH)})`);
await trang.locator('#kh-tim').fill(''); await yen();
await trang.locator('#kh-tim').fill('an'); await yen();
kiemTra(so(KH) === 1, `xóa rồi gõ lại "an" trong TTL: 0 request thêm (tổng ${so(KH)})`);
await trang.getByRole('button', { name: 'Thêm khách hàng' }).first().click();
await trang.locator('#kh-ten').fill('Trần An Khang'); await trang.locator('#kh-sdt').fill('0911222333');
await trang.getByRole('button', { name: 'Thêm khách hàng' }).last().click(); await yen();
kiemTra(so(KH) === 2, `sau khi thêm khách: danh sách "an" tải lại đúng 1 lần dù trang còn gọi reload() (tổng ${so(KH)})`);
kiemTra(await trang.locator('table tbody tr').count() === 2, 'khách mới hiện ngay trong kết quả tìm "an"');

// ===== 5b. Hiệu quả khuyến mãi (KM-07) =====
const HQ = /^\/khuyen-mai\/\d+\/bao-cao/;
await menuBen('/khuyen-mai');
await trang.locator('table tbody tr').first().click(); await yen();
kiemTra(so(HQ) === 1 && await trang.getByText('Doanh thu sau giảm').count() === 1, `mở khuyến mãi: 1 request hiệu quả, hiện số liệu (thực tế ${so(HQ)})`);
await trang.getByRole('button', { name: 'Đóng panel' }).click();
await trang.locator('table tbody tr').first().click(); await yen();
kiemTra(so(HQ) === 1, `mở lại đúng khuyến mãi đó trong TTL: 0 request thêm (tổng ${so(HQ)})`);
await trang.getByLabel('Từ ngày').fill('2026-09-01'); await yen();
kiemTra(so(HQ) === 2, `đổi "Từ ngày": +1 request (tổng ${so(HQ)})`);
await trang.getByLabel('Từ ngày').fill(''); await yen();
kiemTra(so(HQ) === 2, `bỏ ngày (quay về khóa cũ): 0 request thêm (tổng ${so(HQ)})`);
await trang.getByLabel('Từ ngày').fill('2026-12-31'); await trang.getByLabel('Đến ngày').fill('2026-01-01'); await yen();
kiemTra(so(HQ) === 3 && await trang.getByText('đang sau').count() === 1, `Từ 31/12 gọi 1 lần; khi thành khoảng sai (Đến 01/01) không gọi thêm và hiện cảnh báo (tổng ${so(HQ)})`);

// ===== 6. Báo cáo: đổi tab / quay lại / đổi khoảng ngày =====
const BC = ten => new RegExp(`^/bao-cao/${ten}\\?`);
await trang.goto(`${GOC}/bao-cao`); await yen();
kiemTra(so(BC('doanh-thu')) === 1 && so(BC('san-pham-ban-chay')) === 1, `Báo cáo doanh thu: 1 request doanh thu + 1 request top 5 (thực tế ${so(BC('doanh-thu'))} + ${so(BC('san-pham-ban-chay'))})`);
await tab('/bao-cao/san-pham');
kiemTra(so(BC('san-pham-ban-chay')) === 2, `tab Sản phẩm bán chạy (top 10): +1 request (tổng ${so(BC('san-pham-ban-chay'))})`);
await tab('/bao-cao'); await tab('/bao-cao/san-pham');
kiemTra(so(BC('doanh-thu')) === 1 && so(BC('san-pham-ban-chay')) === 2, `quay lại 2 tab đã xem trong TTL: 0 request thêm (doanh thu ${so(BC('doanh-thu'))}, bán chạy ${so(BC('san-pham-ban-chay'))})`);
await tab('/bao-cao/chi-phi'); const cp1 = so(BC('chi-phi-vs-doanh-thu'));
await tab('/bao-cao'); await tab('/bao-cao/chi-phi');
kiemTra(cp1 === 1 && so(BC('chi-phi-vs-doanh-thu')) === 1, `Chi phí vs doanh thu: 1 request, quay lại không tải lại (${cp1} -> ${so(BC('chi-phi-vs-doanh-thu'))})`);
const tu0 = await trang.locator('#bc-tu').inputValue();
await trang.locator('#bc-tu').fill('2026-09-01'); await trang.getByRole('button', { name: 'Xem báo cáo' }).click(); await yen();
kiemTra(so(BC('chi-phi-vs-doanh-thu')) === 2, `đổi khoảng ngày rồi Xem báo cáo: +1 request (tổng ${so(BC('chi-phi-vs-doanh-thu'))})`);
await trang.locator('#bc-tu').fill(tu0); await trang.getByRole('button', { name: 'Xem báo cáo' }).click(); await yen();
kiemTra(so(BC('chi-phi-vs-doanh-thu')) === 2, `quay về khoảng ngày cũ: 0 request thêm (tổng ${so(BC('chi-phi-vs-doanh-thu'))})`);
for (const t of ['danh-muc', 'thanh-toan', 'nhan-vien']) { await tab(`/bao-cao/${t}`); }
kiemTra(so(/^\/bao-cao\/doanh-thu-theo-danh-muc/) === 1 && so(/^\/bao-cao\/phuong-thuc-thanh-toan/) === 1 && so(/^\/bao-cao\/doanh-thu-theo-nhan-vien/) === 1, 'ba tab xếp hạng còn lại: mỗi tab 1 request');

kiemTra(loiTrang.length === 0, `không có lỗi JavaScript (${loiTrang.join(' | ')})`);
await trinhDuyet.close();
console.log(loi ? `\n${loi} kiểm tra THẤT BẠI` : '\nTất cả kiểm tra đạt');
process.exitCode = loi ? 1 : 0;

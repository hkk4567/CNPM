// Kiểm tra tích hợp BƯỚC 2 (cập nhật cho Bước 3: bảng nhỏ tải đủ 1 lần, tìm kiếm cục bộ): dữ liệu dùng chung (nhà cung cấp, nguyên liệu, danh mục, menu, sản phẩm, tồn kho) được tải 1 lần, dùng lại
// giữa các màn trong thời gian TTL, và bị làm mới đúng chỗ khi có ghi (vô hiệu hóa theo nhãn).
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

const get = [];                                                  // mọi GET /api: 'đường dẫn?tham số'
trang.on('request', r => { if (r.method() !== 'GET') return; const u = new URL(r.url()); if (u.pathname.includes('/api/')) get.push(u.pathname.replace(/^.*\/api/, '') + u.search); });
const so = re => get.filter(x => re.test(x)).length;
const TON = /^\/kho\/ton-kho/, TON_DAY_DU = /^\/kho\/ton-kho$/, NCC100 = /^\/kho\/nha-cung-cap\?(?=.*moi_trang=100)(?=.*trang=1)/, NL100 = /^\/kho\/nguyen-lieu\?(?=.*moi_trang=100)(?=.*trang=1)/;
const MENU = /^\/san-pham\/menu$/, DM = /^\/danh-muc$/, SP100 = /^\/san-pham\?(?=.*moi_trang=100)(?=.*trang=1)/;
const yen = async () => { await trang.waitForTimeout(700); await trang.waitForLoadState('networkidle'); };
const tab = async h => { await trang.locator(`nav.the-tab a[href="${h}"]`).first().click(); await yen(); };
const menuBen = async h => { await trang.locator(`nav.menu a[href="${h}"]`).first().click(); await yen(); };
let loi = 0;
const kiemTra = (dk, mota) => { if (!dk) { loi++; console.error('FAIL:', mota); } else console.log('ok  :', mota); };

// 1. Tồn kho: bảng + cảnh báo + form Lập phiếu nhập
await trang.goto(`${GOC}/kho`); await yen();
kiemTra(so(TON) === 1, `Tồn kho: bảng và cảnh báo sắp hết dùng chung 1 request tồn kho, trước đây là 2 (thực tế ${so(TON)})`);
kiemTra(so(NCC100) === 1 && so(NL100) === 1, `Tồn kho: form Lập phiếu nhập tải nhà cung cấp và nguyên liệu 1 lần (ncc ${so(NCC100)}, nl ${so(NL100)})`);
kiemTra(await trang.locator('.canh-bao').count() === 1, 'cảnh báo sắp hết hiển thị (tính từ danh sách đầy đủ)');

// 2. Lịch sử nhập dùng lại danh sách nhà cung cấp của form
await tab('/kho/lich-su-nhap');
kiemTra(so(NCC100) === 1, `Lịch sử nhập: ô lọc nhà cung cấp dùng lại dữ liệu đã tải (thực tế ${so(NCC100)})`);

// 3. Quay lại Tồn kho trong TTL
await tab('/kho');
kiemTra(so(TON) === 1 && so(NCC100) === 1 && so(NL100) === 1, `quay lại Tồn kho trong TTL: không tải lại gì (ton ${so(TON)}, ncc ${so(NCC100)}, nl ${so(NL100)})`);

// 4. Gõ tìm kiếm: lọc cục bộ trên danh sách tồn kho đã có -> 0 request; cảnh báo vẫn tính trên toàn kho
const ton4 = so(TON);
await trang.locator('#tk-kho').pressSequentially('tran', { delay: 40 }); await yen();
kiemTra(so(TON) === ton4, `tìm "tran" ở Tồn kho: 0 request thêm (tổng ${so(TON)})`);
kiemTra(await trang.locator('table tbody tr').count() === 1, 'tìm "tran" ra đúng 1 dòng (Trân châu, không dấu vẫn khớp)');
kiemTra(await trang.locator('.canh-bao').count() === 1, 'cảnh báo vẫn hiển thị khi đang lọc (không phụ thuộc bộ lọc)');
await trang.locator('#tk-kho').fill('');

// 5. Thêm nguyên liệu ở tab khác -> vô hiệu hóa đúng nhãn
await tab('/kho/nguyen-lieu');
await trang.getByRole('button', { name: 'Thêm nguyên liệu' }).first().click();
await trang.locator('#nl-ten').fill('Ca cao đặc biệt'); await trang.locator('#nl-dv').fill('g'); await trang.locator('#nl-muc').fill('100');
await trang.getByRole('button', { name: 'Thêm nguyên liệu' }).last().click();
await trang.getByText('Đã thêm nguyên liệu').waitFor(); await yen();
const ton0 = so(TON), nl0 = so(NL100), ncc0 = so(NCC100);
await tab('/kho');
kiemTra(so(TON) === ton0 + 1, `sau khi thêm nguyên liệu: Tồn kho tải lại đúng 1 lần (+${so(TON) - ton0})`);
kiemTra(nl0 === 2 && so(NL100) === nl0, `thêm nguyên liệu: bảng đang mở tải lại ngay (đã tính ở nl0=${nl0}); vào Tồn kho dùng luôn bản mới, không tải thêm (+${so(NL100) - nl0})`);
kiemTra(so(NCC100) === ncc0, `thêm nguyên liệu KHÔNG làm cũ danh sách nhà cung cấp (+${so(NCC100) - ncc0})`);
kiemTra(await trang.locator('option', { hasText: 'Ca cao đặc biệt' }).count() > 0, 'nguyên liệu mới có trong ô chọn của form Lập phiếu nhập');
kiemTra((await trang.locator('.canh-bao').innerText()).includes('Ca cao đặc biệt'), 'nguyên liệu mới (tồn 0, dưới mức tối thiểu) có trong cảnh báo sắp hết');

// 6. Sản phẩm / Khuyến mãi: danh mục, menu, sản phẩm tải 1 lần và dùng lại
const nl1 = so(NL100);
await menuBen('/san-pham');
kiemTra(so(MENU) === 1 && so(DM) === 1, `Sản phẩm: menu và danh mục tải 1 lần (menu ${so(MENU)}, dm ${so(DM)})`);
kiemTra(so(NL100) === nl1, `Sản phẩm dùng lại danh sách nguyên liệu đã tải ở Tồn kho (+${so(NL100) - nl1})`);
await menuBen('/khuyen-mai');
kiemTra(so(SP100) === 1, `Khuyến mãi: danh sách sản phẩm cho ô chọn tải 1 lần (thực tế ${so(SP100)})`);
await menuBen('/san-pham'); await menuBen('/khuyen-mai');
kiemTra(so(MENU) === 1 && so(DM) === 1 && so(SP100) === 1, `qua lại Sản phẩm ↔ Khuyến mãi trong TTL: không tải lại (menu ${so(MENU)}, dm ${so(DM)}, sp ${so(SP100)})`);

kiemTra(loiTrang.length === 0, `không có lỗi JavaScript trên trang ${loiTrang.join(' | ')}`);
await trinhDuyet.close();
console.log(loi ? `\n${loi} kiểm tra THẤT BẠI` : '\nTất cả kiểm tra đạt');
process.exitCode = loi ? 1 : 0;

// Kiểm tra tích hợp cache + useApi trên điểm thử nghiệm đầu tiên: danh sách ca (dsCa) dùng chung giữa tab "Lịch tuần" và tab "Ca làm việc".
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
await trang.clock.install();                                   // đồng hồ giả (vẫn chạy bình thường, nhưng có thể tua nhanh)
const loiTrang = []; trang.on('pageerror', e => loiTrang.push(e.message));
await caiBackendGia(trang);

let soGetCa = 0;
trang.on('request', r => { if (r.method() === 'GET' && new URL(r.url()).pathname.endsWith('/nhan-su/ca-lam-viec')) soGetCa++; });
const yen = async () => { await trang.waitForTimeout(600); await trang.waitForLoadState('networkidle'); };
let loi = 0;
const kiemTra = (dk, mota) => { if (!dk) { loi++; console.error('FAIL:', mota); } else console.log('ok  :', mota); };
const dangTai = () => trang.getByText('Đang tải…').count();

await trang.goto(`${GOC}/lich-lam-viec`); await yen();
kiemTra(soGetCa === 1, `mở Lịch tuần: tải danh sách ca 1 lần (thực tế ${soGetCa})`);

await trang.getByRole('link', { name: 'Ca làm việc' }).click(); await yen();
kiemTra(soGetCa === 1, `sang tab Ca làm việc: dùng lại dữ liệu còn tươi, không gọi server (thực tế ${soGetCa})`);
kiemTra(await trang.locator('tbody tr').count() === 2, 'tab Ca làm việc hiện đủ 2 ca từ cache');

await trang.getByRole('button', { name: 'Thêm ca' }).first().click();
await trang.locator('#ca-ten').fill('Ca đêm'); await trang.locator('#ca-bd').fill('20:00'); await trang.locator('#ca-kt').fill('23:00');
await trang.getByRole('button', { name: 'Thêm ca' }).last().click();
await trang.getByText('Đã thêm ca').waitFor(); await yen();
kiemTra(soGetCa === 2, `sau khi thêm ca: reload() luôn gọi server đúng 1 lần (thực tế ${soGetCa})`);
kiemTra(await trang.locator('tbody tr', { hasText: 'Ca đêm' }).count() === 1, 'ca mới hiện trong tab Ca làm việc');

await trang.getByRole('link', { name: 'Lịch tuần' }).click(); await yen();
kiemTra(soGetCa === 2, `quay lại Lịch tuần: không gọi server (thực tế ${soGetCa})`);
kiemTra(await trang.getByText('Ca đêm').count() > 0, 'Lịch tuần thấy ngay ca mới vì dùng chung mục cache với tab kia');

await trang.clock.fastForward(61_000);                          // quá TTL 1 phút -> dữ liệu cũ
await trang.getByRole('link', { name: 'Ca làm việc' }).click();
kiemTra(await trang.locator('tbody tr').count() === 3, 'hết hạn: vẫn hiện NGAY dữ liệu cũ (3 ca), không trắng màn hình');
await yen();
kiemTra(soGetCa === 3, `hết hạn: làm mới nền đúng 1 lần (thực tế ${soGetCa})`);
kiemTra(await dangTai() === 0, 'không hiện chữ "Đang tải…" khi làm mới nền');

// Đăng xuất rồi đăng nhập lại: cache phải bị xóa, nên phải tải lại dù còn trong TTL
await trang.getByRole('button', { name: 'Đăng xuất' }).click();
await trang.waitForURL('**/dang-nhap');
await trang.locator('#ten').fill('quanly'); await trang.locator('#mk').fill('dung');
await trang.locator('button[type=submit]').click();
await trang.waitForURL(u => !u.pathname.includes('dang-nhap')); await yen();
const truoc = soGetCa;
await trang.getByRole('link', { name: 'Lịch làm việc' }).click(); await yen();
kiemTra(soGetCa === truoc + 1, `đăng nhập lại: cache đã bị xóa nên tải lại danh sách ca (thực tế +${soGetCa - truoc})`);

kiemTra(loiTrang.length === 0, `không có lỗi JavaScript trên trang ${loiTrang.join(' | ')}`);
await trinhDuyet.close();
console.log(loi ? `\n${loi} kiểm tra THẤT BẠI` : '\nTất cả kiểm tra đạt');
process.exitCode = loi ? 1 : 0;

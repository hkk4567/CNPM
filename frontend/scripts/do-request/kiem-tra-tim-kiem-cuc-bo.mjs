// Kiểm tra tích hợp BƯỚC 3: tìm kiếm / phân trang cục bộ cho bảng nhỏ (0 request), kết quả giống hệt tìm ở máy chủ,
// và bảng quá lớn (> 500 dòng) tự quay về tìm ở máy chủ.
// LƯU Ý: "máy chủ" ở đây là backend giả (du-lieu-gia.mjs) mô phỏng collation; việc MySQL thật có coi đ = d hay không
// phải kiểm bằng scripts/kiem-tra-collation.js trên MySQL thật.
import { createRequire } from 'node:module';
import { caiBackendGia } from './du-lieu-gia.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const GOC = process.env.URL || 'http://localhost:4173/quan-ly';
let loi = 0;
const kiemTra = (dk, mota) => { if (!dk) { loi++; console.error('FAIL:', mota); } else console.log('ok  :', mota); };

async function moTrang(trinhDuyet, tuyChon) {
  const nguCanh = await trinhDuyet.newContext({ viewport: { width: 1360, height: 900 } });
  await nguCanh.addInitScript(() => { try { localStorage.setItem('cafe_token', 't'); } catch { /* bỏ qua */ } });
  const trang = await nguCanh.newPage();
  const loiTrang = []; trang.on('pageerror', e => loiTrang.push(e.message));
  await caiBackendGia(trang, tuyChon);
  const get = [];
  trang.on('request', r => { if (r.method() !== 'GET') return; const u = new URL(r.url()); if (u.pathname.includes('/api/')) get.push(u.pathname.replace(/^.*\/api/, '') + u.search); });
  const yen = async () => { await trang.waitForTimeout(600); await trang.waitForLoadState('networkidle'); };
  return { trang, get, loiTrang, yen };
}

const trinhDuyet = await chromium.launch();

// ===== A. Bảng nhỏ (12 nguyên liệu) =====
{
  const { trang, get, loiTrang, yen } = await moTrang(trinhDuyet, {});
  const NL = /^\/kho\/nguyen-lieu/;
  const so = () => get.filter(x => NL.test(x)).length;
  await trang.goto(`${GOC}/kho/nguyen-lieu`); await yen();
  kiemTra(so() === 1, `vào Nguyên liệu: 1 request tải cả bảng (thực tế ${so()})`);
  kiemTra(await trang.locator('.phan-trang').innerText().then(t => t.includes('12 bản ghi')), 'hiển thị đúng tổng 12 bản ghi');

  const truoc = get.length;
  await trang.getByRole('button', { name: 'Sau' }).click();
  kiemTra((await trang.locator('.phan-trang span').first().innerText()).includes('Trang 2 / 2'), 'sang trang 2 bằng bộ nhớ');
  kiemTra(await trang.locator('table tbody tr').count() === 2, 'trang 2 có 2 dòng (12 = 10 + 2)');

  // Đối chiếu từng từ khóa: kết quả cục bộ == kết quả backend giả trả về cho cùng từ khóa
  const tuKhoa = ['tran', 'Trân', 'sữa', 'SUA', 'đường', 'duong', 'ca phe', 'cà phê', 'tươi', 'xyz', 'a', '  sữa  ', ''];
  for (const k of tuKhoa) {
    await trang.locator('#tk-nl').fill(k);
    await trang.waitForTimeout(450);                                         // quá debounce cũ 300ms: nếu còn gọi server thì sẽ thấy request
    const hienThi = await trang.locator('table tbody tr td:first-child').allInnerTexts();
    const tong = Number((await trang.locator('.phan-trang, .trong').first().innerText().catch(() => '')).match(/(\d+) bản ghi/)?.[1] ?? 0);
    const server = await trang.evaluate(async q => { const r = await fetch(`/api/kho/nguyen-lieu?${new URLSearchParams({ tu_khoa: q.trim(), moi_trang: '100' })}`); return r.json(); }, k);
    const tenServer = server.data.map(d => d.ten_nguyen_lieu);
    const dau = tenServer.slice(0, 10);
    kiemTra(tong === server.tong_so_ban_ghi && dau.every((t, i) => (hienThi[i] ?? '').includes(t)) && hienThi.length === dau.length,
      `tìm "${k}": cục bộ ${hienThi.length} dòng/tổng ${tong} = máy chủ ${dau.length} dòng/tổng ${server.tong_so_ban_ghi}`);
  }
  const sauGo = get.slice(truoc).filter(x => NL.test(x) && !x.includes('moi_trang=100&tu_khoa') );
  // các request do chính kiểm tra gọi fetch có dạng ?tu_khoa=...&moi_trang=100 -> loại ra, phần còn lại phải bằng 0
  kiemTra(sauGo.filter(x => !/^\/kho\/nguyen-lieu\?tu_khoa=/.test(x)).length === 0, `gõ ${tuKhoa.length} từ khóa + sang trang: 0 request của ứng dụng (lẫn: ${JSON.stringify(sauGo.filter(x => !/^\/kho\/nguyen-lieu\?tu_khoa=/.test(x)))})`);

  // Đổi từ khóa thì về trang 1
  await trang.locator('#tk-nl').fill('');
  await trang.getByRole('button', { name: 'Sau' }).click();
  await trang.locator('#tk-nl').fill('s');
  kiemTra((await trang.locator('.phan-trang span').first().innerText()).includes('Trang 1 /'), 'đổi từ khóa thì về trang 1');
  kiemTra(loiTrang.length === 0, `không có lỗi JavaScript (${loiTrang.join(' | ')})`);
  await trang.context().close();
}

// ===== B. Bảng quá lớn (600 > 500): quay về tìm ở máy chủ =====
{
  const { trang, get, loiTrang, yen } = await moTrang(trinhDuyet, { nguyenLieuLon: 600 });
  const NL = /^\/kho\/nguyen-lieu/;
  await trang.goto(`${GOC}/kho/nguyen-lieu`); await yen();
  const dau = get.filter(x => NL.test(x));
  kiemTra(dau.length === 2 && dau.some(x => /moi_trang=100/.test(x)) && dau.some(x => /moi_trang=10(&|$)/.test(x)),
    `bảng 600 dòng: không tải cả bảng; chỉ 2 request = trang đầu 100 dòng (để biết quá lớn) + trang hiển thị (${JSON.stringify(dau)})`);
  kiemTra((await trang.locator('.phan-trang').innerText()).includes('600 bản ghi'), 'vẫn hiển thị đúng tổng 600 bản ghi');
  const t0 = get.length;
  await trang.locator('#tk-nl').fill('mẫu 59'); await yen();
  const moi = get.slice(t0).filter(x => NL.test(x));
  kiemTra(moi.length === 1 && /tu_khoa=/.test(moi[0]), `bảng lớn: gõ từ khóa gọi máy chủ đúng 1 request (${JSON.stringify(moi)})`);
  kiemTra((await trang.locator('.phan-trang').innerText()).includes('11 bản ghi'), 'kết quả từ máy chủ: "mẫu 59", "mẫu 590".."mẫu 599" = 11 bản ghi');
  await trang.getByRole('button', { name: 'Sau' }).click(); await yen();
  kiemTra((await trang.locator('.phan-trang span').first().innerText()).includes('Trang 2 /'), 'bảng lớn: sang trang 2 hoạt động (qua máy chủ)');
  kiemTra(loiTrang.length === 0, `không có lỗi JavaScript (${loiTrang.join(' | ')})`);
  await trang.context().close();
}

await trinhDuyet.close();
console.log(loi ? `\n${loi} kiểm tra THẤT BẠI` : '\nTất cả kiểm tra đạt');
process.exitCode = loi ? 1 : 0;

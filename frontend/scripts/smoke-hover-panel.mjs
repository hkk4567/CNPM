// Kiểm tra panel chi tiết (Main-Sub) KHÔNG "giật" khi rê chuột qua các dòng: Hóa đơn, Sản phẩm, Khuyến mãi (tab Theo sản phẩm).
// Không cần backend/MySQL: chặn mọi gọi /api bằng dữ liệu giả có độ dài nội dung rất khác nhau và độ trễ giả
// (để thấy cả lúc "Đang tải…"). Đo: chiều cao panel, chiều cao cả trang, vị trí + bề rộng bảng và panel.
// Chạy: cd frontend && npm run build && (npx vite preview --port 4173 &) && node scripts/smoke-hover-panel.mjs
// Cần: playwright (đã có chromium) giống smoke-ui.mjs. Biến môi trường: URL (mặc định http://localhost:4173/quan-ly), TRE_API (ms, mặc định 150).
import { chromium } from 'playwright';
import fs from 'node:fs';

const GOC = process.env.URL || 'http://localhost:4173/quan-ly';
const TRE_API = Number(process.env.TRE_API || 150);
const RA = new URL('./anh-smoke/', import.meta.url).pathname;
fs.mkdirSync(RA, { recursive: true });

const tre = ms => new Promise(r => setTimeout(r, ms));
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const ngay = n => new Date(Date.now() + n * 864e5).toISOString();
const nguoi = { ma_tai_khoan: 1, ma_nhan_vien: 2, ho_ten: 'Trần Thị Quản Lý', quyen_truy_cap: 'quan_ly' };

// ---------- Dữ liệu giả: mỗi dòng có độ dài chi tiết khác hẳn nhau ----------
const TEN_SP = ['Cà phê đen', 'Cà phê sữa', 'Bạc xỉu', 'Trà đào cam sả', 'Trà sữa trân châu', 'Sinh tố bơ', 'Croissant', 'Bánh tiramisu', 'Cà phê muối kem béo đặc biệt size lớn', 'Trà']; // 'Croissant' (i = 6) ngừng bán
const SO_NL = [0, 2, 6, 1, 8, 3, 0, 5, 2, 7];            // số nguyên liệu trong công thức
const SO_SP_KM = [1, 3, 0, 12, 5, 2, 8, 1, 10, 4];        // số sản phẩm áp dụng của khuyến mãi
const SO_MON = [1, 3, 2, 6, 1, 8, 4, 2, 5, 3];           // số món của hóa đơn
const DM = ['Cà phê', 'Trà', 'Sinh tố', 'Bánh'];
const sp = TEN_SP.map((ten, i) => ({ ma_san_pham: i + 1, ma_danh_muc: 1 + i % 4, ten_danh_muc: DM[i % 4], ten_san_pham: ten, gia_ban: `${25000 + i * 2000}.00`, trang_thai: i === 6 ? 'ngung_ban' : 'con_ban' }));
const nlCuaSp = i => Array.from({ length: SO_NL[i] }, (_, k) => ({ ma_nguyen_lieu: k + 1, ten_nguyen_lieu: `Nguyên liệu số ${k + 1}`, don_vi_tinh: 'g', dinh_luong: '15.000' }));
const menu = sp.filter(s => s.trang_thai === 'con_ban').map(s => {
  const n = (s.ma_san_pham - 1) % 4;
  return { ...s, so_ly_toi_da: s.ma_san_pham % 2 ? 133 : null, tong_giam_moi_ly: n * 2900, gia_sau_giam: 25000 - n * 2900,
    khuyen_mai: Array.from({ length: n }, (_, k) => ({ ma_khuyen_mai: k + 1, ten_khuyen_mai: `Khuyến mãi số ${k + 1}`, muc_giam_moi_ly: 2900 })) };
});
const TT_KM = ['dang_chay', 'het_han', 'sap_dien_ra'];
const kmDs = SO_SP_KM.map((n, i) => ({ ma_khuyen_mai: i + 1, ten_khuyen_mai: i % 3 === 0 ? `Giảm ${10 + i}% cà phê` : `Khuyến mãi dài tên thứ ${i + 1} áp dụng cho nhiều loại đồ uống`,
  loai_giam: i % 2 ? 'so_tien' : 'phan_tram', gia_tri_giam: i % 2 ? '5000.00' : '10.00', ngay_bat_dau: ngay(-20), ngay_ket_thuc: ngay(i % 3 === 1 ? -1 : 30),
  trang_thai: TT_KM[i % 3], so_san_pham: n, so_luot_dung: String(i * 3) }));
const spCuaKm = n => Array.from({ length: n }, (_, j) => ({ ma_san_pham: j + 1, ten_san_pham: `Sản phẩm áp dụng số ${j + 1}`, gia_ban: '30000.00', trang_thai: 'con_ban' }));
const hdDs = SO_MON.map((_, i) => ({ ma_hoa_don: 21 + i, so_thu_tu: i + 1, thoi_gian_tao: new Date().toISOString().slice(0, 11) + `0${i % 9}:15:00`, trang_thai: 'da_thanh_toan', phuong_thuc_thanh_toan: 'tien_mat',
  ma_khach_hang: null, ten_khach_hang: null, ma_nhan_vien: 3, ten_nhan_vien: 'Phạm Văn Nhân Viên', so_mon: SO_MON[i], tong_tien: 30000 * SO_MON[i] }));
const hdChiTiet = id => {
  const i = id - 21; const n = SO_MON[i];
  const ct = Array.from({ length: n }, (_, k) => ({ ma_chi_tiet: k + 1, ma_san_pham: k + 1, ten_san_pham: TEN_SP[k % TEN_SP.length], so_luong: 1 + k % 3, don_gia: 30000, giam_gia: k % 2 ? 3000 : 0,
    ghi_chu: k % 3 === 0 ? 'ít đường, nhiều đá' : null, thanh_tien: 30000 * (1 + k % 3), khuyen_mai: k % 2 ? [{ ma_khuyen_mai: 1, ten_khuyen_mai: 'Giảm 10% cà phê', muc_giam_moi_ly: 3000 }] : [] }));
  return { ma_hoa_don: id, so_thu_tu: i + 1, thoi_gian_tao: hdDs[i].thoi_gian_tao, trang_thai: 'da_thanh_toan', phuong_thuc_thanh_toan: 'tien_mat', ten_khach_hang: i % 2 ? 'Nguyễn Văn An' : null, ten_nhan_vien: 'Phạm Văn Nhân Viên',
    tong_tien_hang: 30000 * n, tong_giam_gia: 3000, tong_tien_tam_tinh: 30000 * n - 3000, tong_tien: 30000 * n - 3000,
    uu_dai: i % 2 ? { tien_sau_giam_san_pham: 87000, khuyen_mai_hoa_don: { ma: 1, ten: 'Hóa đơn từ 80.000đ giảm 5%', so_tien: 4350 }, voucher: { ma: 1, ma_code: 'CHAOBAN', ten: 'Chào bạn mới', so_tien: 8000 }, tong_giam: 12350, tong_phai_tra: 74650, canh_bao_voucher: null } : null,
    chi_tiet: ct };
};

// ---------- Trình duyệt + API giả ----------
const trinhDuyet = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] }); // thanh cuộn THẬT (headless mặc định ẩn thanh cuộn, che mất lỗi thanh cuộn kép)
const loiConsole = [];
const chuaGiaLap = new Set();
async function moTrang(rong, cao) {
  const trang = await trinhDuyet.newPage({ viewport: { width: rong, height: cao } });
  trang.on('pageerror', e => loiConsole.push(e.message));
  trang.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|fonts\.g|401|404|409/.test(m.text())) loiConsole.push(m.text()); });
  await trang.route('**/api/**', async route => {
    const u = new URL(route.request().url()); const p = u.pathname.replace(/^.*\/api/, ''); const pt = route.request().method();
    if (p === '/auth/dang-nhap') return json(route, { ok: true, data: { token: 't', nguoi_dung: nguoi } });
    if (p === '/auth/toi') return json(route, { ok: true, data: nguoi });
    if (p === '/he-thong/trang-an') return json(route, { ok: true, data: { trang_an: {} } });
    if (p === '/danh-muc') return json(route, { ok: true, data: DM.map((t, k) => ({ ma_danh_muc: k + 1, ten_danh_muc: t, so_san_pham: 2 })) });
    if (p === '/nhan-su') return json(route, { ok: true, data: [{ ma_nhan_vien: 3, ho_ten: 'Phạm Văn Nhân Viên', chuc_vu: 'Pha chế', trang_thai: 'dang_lam' }], tong_so_ban_ghi: 1, trang: 1, moi_trang: 100 });
    if (p === '/san-pham/menu') { await tre(TRE_API); return json(route, { ok: true, data: menu }); }
    if (p === '/san-pham' && pt === 'GET') return json(route, { ok: true, data: sp, tong_so_ban_ghi: sp.length, trang: 1, moi_trang: 100 });
    if (p === '/kho/nguyen-lieu') return json(route, { ok: true, data: [1, 2, 3].map(m => ({ ma_nguyen_lieu: m, ten_nguyen_lieu: `Nguyên liệu số ${m}`, don_vi_tinh: 'g', so_luong_ton: '5000.000', muc_ton_toi_thieu: '1000.000', sap_het: false })), tong_so_ban_ghi: 3, trang: 1, moi_trang: 100 });
    if (p === '/kho/cong-thuc') { await tre(TRE_API); return json(route, { ok: true, data: { da_du: true, cong_thuc: sp.map((s, i) => ({ ma_san_pham: s.ma_san_pham, nguyen_lieu: nlCuaSp(i) })) } }); }
    if (p.startsWith('/kho/cong-thuc/')) { const i = Number(p.split('/').pop()) - 1; return json(route, { ok: true, data: { ma_san_pham: i + 1, ten_san_pham: TEN_SP[i], nguyen_lieu: nlCuaSp(i) } }); }
    if (p === '/khuyen-mai' && pt === 'GET') return json(route, { ok: true, data: kmDs, tong_so_ban_ghi: kmDs.length, trang: 1, moi_trang: 10 });
    if (/^\/khuyen-mai\/\d+$/.test(p) && pt === 'GET') { await tre(TRE_API); const k = kmDs[Number(p.split('/').pop()) - 1]; return json(route, { ok: true, data: { ...k, san_pham: spCuaKm(k.so_san_pham) } }); }
    if (/^\/khuyen-mai\/\d+\/bao-cao$/.test(p)) { await tre(TRE_API); return json(route, { ok: true, data: { so_hoa_don: 9, so_luong_ban: 12, tong_tien_giam: 34800, doanh_thu_sau_giam: 313200 } }); }
    if (p === '/hoa-don') {
      await tre(500); // đủ lâu để đo panel trống lúc "Đang tải…"
      return json(route, { ok: true, data: hdDs, tong_so_ban_ghi: hdDs.length, trang: 1, moi_trang: 15, tong_hop: { so_hoa_don: hdDs.length, so_da_thanh_toan: hdDs.length, doanh_thu: 1000000, dang_xu_ly: 0, da_huy: 0 } });
    }
    if (/^\/hoa-don\/\d+$/.test(p)) { await tre(TRE_API); return json(route, { ok: true, data: hdChiTiet(Number(p.split('/').pop())) }); }
    chuaGiaLap.add(`${pt} ${p}`);
    return json(route, { ok: false, loi: 'KHONG_TIM_THAY', thong_bao: `chưa giả lập ${pt} ${p}` }, 404);
  });
  await trang.goto(GOC);
  await trang.waitForURL('**/dang-nhap');
  await trang.fill('#ten', 'quanly'); await trang.fill('#mk', 'dung'); await trang.click('button[type=submit]');
  await trang.waitForURL('**/san-pham');
  return trang;
}

// ---------- Ba trang cần đo ----------
const TRANG = [
  { ten: 'Hóa đơn', url: '/hoa-don', soDong: SO_MON.length, tieuDe: i => `Hóa đơn #${i + 1}`, dongSua: null, dongNgan: 0, panelSua: null },
  { ten: 'Sản phẩm', url: '/san-pham', soDong: TEN_SP.length, tieuDe: i => TEN_SP[i], dongSua: 1, dongNgan: 6, panelSua: 'Sửa sản phẩm' },
  { ten: 'Khuyến mãi', url: '/khuyen-mai', soDong: kmDs.length, tieuDe: i => kmDs[i].ten_khuyen_mai, dongSua: 3, dongNgan: 2, panelSua: 'Sửa khuyến mãi' },
];

// Đo panel đang hiện + bảng + cả trang
const lay = trang => trang.evaluate(() => {
  const r = e => { const b = e.getBoundingClientRect(); return { x: +b.x.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
  const panel = [...document.querySelectorAll('.hai-cot aside.panel')].find(e => e.offsetParent !== null);
  const bang = document.querySelector('.hai-cot .chinh');
  return { panel: panel ? r(panel) : null, bang: bang ? r(bang) : null, tieuDe: panel?.querySelector('h2')?.textContent ?? '', trang: document.documentElement.scrollHeight, cuonNgoai: (() => { const c = document.querySelector('.hai-cot .cot-phai'); return c ? c.scrollHeight > c.clientHeight + 1 : false; })(), ngang: document.documentElement.scrollWidth > window.innerWidth };
});
const khoang = a => Math.max(...a) - Math.min(...a);
const kv = a => `${Math.min(...a)}–${Math.max(...a)}px`;
let tong = 0; let loi = 0;
const kiemTra = (dk, mota) => { if (!dk) { console.error('FAIL:', mota); loi++; process.exitCode = 1; } else { console.log('ok  :', mota); tong++; } };

async function moTrangCanDo(trang, t) {
  await trang.goto(GOC + t.url);
  await trang.locator('tbody tr').nth(t.soDong - 1).waitFor();
}

// 1) Cửa sổ rộng 1360×900 và 1360×700: rê qua mọi dòng, vòng 1 và vòng 2, đo lúc vừa rê (có thể còn "Đang tải…") và lúc đã tải xong
for (const [rong, cao, soVong] of [[1360, 900, 2], [1360, 700, 1]]) {
  const trang = await moTrang(rong, cao);
  const mongMuon = Math.min(720, cao - 32);
  for (const t of TRANG) {
    const nhan = `${t.ten} (${rong}×${cao})`;
    await moTrangCanDo(trang, t);
    const mau = { hPanel: [], hTrang: [], bangX: [], bangW: [], panelX: [], panelW: [], dung: 0, lan: 0, cuonNgoai: 0 };
    const ghi = d => { if (!d.panel) return; if (d.cuonNgoai) mau.cuonNgoai++; mau.hPanel.push(d.panel.h); mau.hTrang.push(d.trang); mau.bangX.push(d.bang.x); mau.bangW.push(d.bang.w); mau.panelX.push(d.panel.x); mau.panelW.push(d.panel.w); };
    // Panel trống / "Đang tải…" lúc mới vào trang
    let hTrong = null;
    if (t.ten === 'Hóa đơn') { await trang.goto(GOC + t.url); await trang.locator('.hai-cot-hd aside.panel-rong').waitFor(); hTrong = (await lay(trang)).panel.h; await trang.locator('tbody tr').nth(t.soDong - 1).waitFor(); }
    else { const dTrong = await lay(trang); hTrong = dTrong.panel.h; if (dTrong.cuonNgoai) mau.cuonNgoai++; }
    await trang.mouse.move(2, 2);
    for (let v = 0; v < soVong; v++) {
      for (let i = 0; i < t.soDong; i++) {
        await trang.locator('tbody tr').nth(i).hover();
        await trang.waitForTimeout(140);                 // quá độ trễ 120ms của useReChuot
        ghi(await lay(trang));                            // lúc vừa rê: có thể còn "Đang tải…"
        await trang.waitForTimeout(TRE_API + 300);
        const d = await lay(trang); ghi(d);               // lúc đã tải xong
        mau.lan++; if (d.tieuDe.includes(t.tieuDe(i))) mau.dung++;
      }
    }
    if (rong === 1360 && cao === 900) {
      await trang.locator('tbody tr').nth(t.dongNgan === 0 ? 5 : 3).hover(); await trang.waitForTimeout(TRE_API + 400);
      await trang.screenshot({ path: `${RA}hover-panel-${t.url.slice(1)}.png` });
    }
    kiemTra(khoang(mau.hPanel) <= 1, `${nhan}: chiều cao panel không đổi khi rê qua ${t.soDong} dòng × ${soVong} vòng (đo ${kv(mau.hPanel)})`);
    kiemTra(Math.abs(mau.hPanel[0] - mongMuon) <= 1, `${nhan}: panel cao đúng min(720px, 100vh − 32px) = ${mongMuon}px`);
    kiemTra(khoang(mau.hTrang) <= 1, `${nhan}: chiều cao cả trang không đổi (đo ${kv(mau.hTrang)})`);
    if (cao === 900) {
      kiemTra(khoang(mau.bangX) <= 1 && khoang(mau.bangW) <= 1, `${nhan}: vị trí và bề rộng bảng không đổi (rộng ${kv(mau.bangW)})`);
      kiemTra(khoang(mau.panelX) <= 1 && khoang(mau.panelW) <= 1, `${nhan}: vị trí và bề rộng panel không đổi (rộng ${kv(mau.panelW)})`);
      kiemTra(mau.dung === mau.lan, `${nhan}: rê dòng nào hiện đúng chi tiết dòng đó (${mau.dung}/${mau.lan})`);
      // Panel trống (hoặc "Đang tải…" của Hóa đơn) và panel sửa phải cao bằng panel xem nhanh
      if (t.panelSua) {
        await trang.locator('tbody tr').nth(t.dongSua).click();
        await trang.mouse.move(2, 2);
        await trang.getByRole('complementary', { name: t.panelSua }).waitFor();
        await trang.waitForTimeout(TRE_API + 300); // chờ phần sản phẩm áp dụng / hiệu quả tải xong
        const dSua = await lay(trang); const hSua = dSua.panel.h; if (dSua.cuonNgoai) mau.cuonNgoai++;
        kiemTra(Math.abs(hSua - mau.hPanel[0]) <= 1 && Math.abs(hTrong - mau.hPanel[0]) <= 1, `${nhan}: panel trống (${hTrong}px), panel sửa (${hSua}px) và panel xem nhanh (${mau.hPanel[0]}px) cùng chiều cao`);
        if (t.panelSua) kiemTra(mau.cuonNgoai === 0, `${nhan}: không có thanh cuộn kép (cột phải không cuộn ngoài panel) ở cả panel trống, xem nhanh và sửa`);
      } else {
        kiemTra(Math.abs(hTrong - mau.hPanel[0]) <= 1, `${nhan}: panel trống lúc "Đang tải…" (${hTrong}px) cao bằng panel chi tiết (${mau.hPanel[0]}px)`);
      }
    }
  }
  await trang.close();
}

// 2) Dưới 900px bố cục xếp dọc: panel giữ chiều cao tự nhiên (không bị ép 720px, không cuộn ngang)
{
  const trang = await moTrang(800, 900);
  for (const t of TRANG) {
    await moTrangCanDo(trang, t);
    await trang.locator('tbody tr').nth(t.dongNgan).hover(); await trang.waitForTimeout(TRE_API + 400);
    const d = await lay(trang);
    kiemTra(d.panel.h < 700 && !d.ngang, `${t.ten} (800×900): panel nội dung ngắn giữ chiều cao tự nhiên (${d.panel.h}px < 700px) và trang không cuộn ngang`);
  }
  await trang.close();
}

// 3) In hóa đơn: chiều cao cố định không được cắt bản in (hóa đơn nhiều món, nội dung dài hơn 720px)
{
  const trang = await moTrang(1360, 900);
  await moTrangCanDo(trang, TRANG[0]);
  await trang.locator('tbody tr').nth(5).hover(); await trang.waitForTimeout(TRE_API + 400); // hóa đơn 8 món
  const thuong = await trang.evaluate(() => { const e = document.querySelector('.panel-hoa-don'); return { cao: e.clientHeight, noiDung: e.scrollHeight }; });
  await trang.emulateMedia({ media: 'print' });
  const in_ = await trang.evaluate(() => { const e = document.querySelector('.panel-hoa-don'); return { cao: e.clientHeight, noiDung: e.scrollHeight }; });
  kiemTra(thuong.noiDung > thuong.cao && in_.noiDung <= in_.cao + 1, `Hóa đơn: trên màn hình cuộn trong panel (${thuong.cao}px), khi in hiện đủ nội dung không bị cắt (${in_.cao}px / cần ${in_.noiDung}px)`);
  await trang.close();
}

kiemTra(loiConsole.length === 0, `không có lỗi console (${loiConsole.join(' | ')})`);
if (chuaGiaLap.size) console.log('lưu ý: API chưa giả lập (không ảnh hưởng đo):', [...chuaGiaLap].join(', '));
await trinhDuyet.close();
console.log(loi === 0 ? `\nĐạt ${tong}/${tong} mục.` : `\nĐạt ${tong}/${tong + loi} mục, ${loi} mục FAIL.`);

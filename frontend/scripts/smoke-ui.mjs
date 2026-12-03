// Kiểm tra nhanh giao diện KHÔNG cần backend/MySQL: chặn mọi gọi /api bằng dữ liệu giả (lấy từ seed.sql),
// đăng nhập, mở màn Sản phẩm, mở panel sửa, chụp ảnh vào frontend/scripts/anh-smoke/.
// Chạy: cd frontend && npm run build && (npx vite preview --port 4173 &) && node scripts/smoke-ui.mjs
// Cần: npm i -D playwright (đã có chromium) hoặc NODE_PATH trỏ tới playwright.
import { chromium } from 'playwright';
import fs from 'node:fs';

const GOC = process.env.URL || 'http://localhost:4173/quan-ly';
const RA = new URL('./anh-smoke/', import.meta.url).pathname;
fs.mkdirSync(RA, { recursive: true });

const sp = [
  [1, 1, 'Cà phê', 'Cà phê đen', 25000, 'con_ban'], [2, 1, 'Cà phê', 'Cà phê sữa', 29000, 'con_ban'],
  [3, 1, 'Cà phê', 'Bạc xỉu', 32000, 'con_ban'], [4, 2, 'Trà', 'Trà đào cam sả', 39000, 'con_ban'],
  [5, 2, 'Trà', 'Trà sữa trân châu', 35000, 'con_ban'], [6, 3, 'Sinh tố', 'Sinh tố bơ', 42000, 'con_ban'],
  [7, 4, 'Bánh', 'Bánh tiramisu', 45000, 'con_ban'], [8, 4, 'Bánh', 'Croissant', 30000, 'ngung_ban'],
].map(([ma, dm, tdm, ten, gia, tt]) => ({ ma_san_pham: ma, ma_danh_muc: dm, ten_danh_muc: tdm, ten_san_pham: ten, gia_ban: String(gia) + '.00', trang_thai: tt }));
const nl = [[1, 'Cà phê bột', 'g'], [2, 'Sữa đặc', 'g'], [3, 'Trân châu', 'g']].map(([m, t, d]) => ({ ma_nguyen_lieu: m, ten_nguyen_lieu: t, don_vi_tinh: d, so_luong_ton: '5000', muc_ton_toi_thieu: '1000' }));
const nlKho = [[1, 'Trân châu', 'g', 800, 1000], [2, 'Trà đen', 'g', 2000, 500], [3, 'Sữa đặc', 'g', 4000, 1000], [4, 'Cà phê bột', 'g', 5000, 1000], [5, 'Đường', 'g', 6000, 1500], [6, 'Sữa tươi', 'ml', 8000, 2000]]
  .map(([m, t, d, ton, min]) => ({ ma_nguyen_lieu: m, ten_nguyen_lieu: t, don_vi_tinh: d, so_luong_ton: ton.toFixed(3), muc_ton_toi_thieu: min.toFixed(3), sap_het: ton <= min }));
const nccKho = [{ ma_ncc: 1, ten_ncc: 'Đại lý Sữa và Nguyên liệu Sài Gòn', so_dien_thoai: '0901234567', dia_chi: 'Quận 5' }, { ma_ncc: 2, ten_ncc: 'Công ty Cà phê Tây Nguyên', so_dien_thoai: null, dia_chi: null }];
const phieu = [{ ma_phieu_nhap: 4, ma_ncc: 1, ten_ncc: nccKho[0].ten_ncc, ma_nhan_vien: 2, ten_nhan_vien: 'Trần Thị Quản Lý', ngay_nhap: '2026-10-10T08:30:00.000Z', tong_tien_nhap: '2250000.00', so_dong: 2 }];
let phieuPost = null;
const ngayTu = n => new Date(Date.now() + n * 864e5).toISOString();
const kmDs = [
  { ma_khuyen_mai: 3, ten_khuyen_mai: 'Khuyến mãi đã hết hạn', loai_giam: 'phan_tram', gia_tri_giam: '20.00', ngay_bat_dau: ngayTu(-30), ngay_ket_thuc: ngayTu(-1), trang_thai: 'het_han', so_san_pham: 1, so_luot_dung: '0' },
  { ma_khuyen_mai: 2, ten_khuyen_mai: 'Giảm 5.000đ trà sữa', loai_giam: 'so_tien', gia_tri_giam: '5000.00', ngay_bat_dau: ngayTu(-1), ngay_ket_thuc: ngayTu(30), trang_thai: 'dang_chay', so_san_pham: 1, so_luot_dung: '4' },
  { ma_khuyen_mai: 1, ten_khuyen_mai: 'Giảm 10% cà phê', loai_giam: 'phan_tram', gia_tri_giam: '10.00', ngay_bat_dau: ngayTu(-1), ngay_ket_thuc: ngayTu(30), trang_thai: 'dang_chay', so_san_pham: 3, so_luot_dung: '12' },
];
let vcPost = null; let udUrl = {}; let kmPost = null;
const cong = (t, n) => { const d = new Date(`${t}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const bcReq = {};
const thuHaiNode = t => { const d = new Date(`${t}T12:00:00Z`); return cong(t, -((d.getUTCDay() + 6) % 7)); };
let caPost = null; let pcPost = null; let pcGo = null; let lichLoc = null; let nvPost = null; let nvPatch = null; let nvXoa = null;
const nvDs = [
  { ma_nhan_vien: 1, ho_ten: 'Lê Quản Trị', chuc_vu: 'Chủ quán', so_dien_thoai: '0900000001', trang_thai: 'dang_lam', ma_tai_khoan: 1, ten_dang_nhap: 'admin', quyen_truy_cap: 'admin' },
  { ma_nhan_vien: 2, ho_ten: 'Trần Thị Quản Lý', chuc_vu: 'Quản lý', so_dien_thoai: '0900000002', trang_thai: 'dang_lam', ma_tai_khoan: 2, ten_dang_nhap: 'quanly', quyen_truy_cap: 'quan_ly' },
  { ma_nhan_vien: 3, ho_ten: 'Phạm Văn Nhân Viên', chuc_vu: 'Pha chế', so_dien_thoai: null, trang_thai: 'dang_lam', ma_tai_khoan: 3, ten_dang_nhap: 'nhanvien', quyen_truy_cap: 'nhan_vien' },
  { ma_nhan_vien: 4, ho_ten: 'Đỗ Thị Thu Ngân', chuc_vu: 'Thu ngân', so_dien_thoai: '0900000004', trang_thai: 'dang_lam', ma_tai_khoan: null, ten_dang_nhap: null, quyen_truy_cap: null },
];
const caDs = [{ ma_ca: 1, ten_ca: 'Ca sáng', thoi_gian_bat_dau: '06:00:00', thoi_gian_ket_thuc: '12:00:00', so_phan_cong: 4 }, { ma_ca: 2, ten_ca: 'Ca chiều', thoi_gian_bat_dau: '12:00:00', thoi_gian_ket_thuc: '18:00:00', so_phan_cong: 0 }];
let hdLoc = null; let hdNgay = null; let hdMo = null; const hdLoi = [];
let khPost = null; let khPatch = null; let khLoc = null;
const khDs = [{ ma_khach_hang: 1, ten_khach_hang: 'Nguyễn Văn An', so_dien_thoai: '0901111111', diem_tich_luy: 18 }, { ma_khach_hang: 2, ten_khach_hang: 'Trần Thị Bích', so_dien_thoai: '0902222222', diem_tich_luy: 41 }];
const nguoi = { ma_tai_khoan: 1, ma_nhan_vien: 2, ho_ten: 'Trần Thị Quản Lý', quyen_truy_cap: 'quan_ly' };
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

const trinhDuyet = await chromium.launch();
const trang = await trinhDuyet.newPage({ viewport: { width: 1360, height: 900 } });
const loiConsole = [];
trang.on('pageerror', e => loiConsole.push(e.message));
// Bỏ qua: tải font Google bị chặn trong sandbox, và 401/409 do chính bài test cố ý gây ra
trang.on('console', m => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME|fonts\.g|401|409/.test(m.text())) loiConsole.push(m.text()); });

await trang.route('**/api/**', route => {
  const u = new URL(route.request().url());
  const p = u.pathname.replace(/^.*\/api/, ''); const pt = route.request().method();
  if (p === '/auth/dang-nhap') {
    const b = JSON.parse(route.request().postData() || '{}');
    return b.mat_khau === 'dung' ? json(route, { ok: true, data: { token: 't', nguoi_dung: nguoi } })
      : json(route, { ok: false, loi: 'SAI_THONG_TIN', thong_bao: 'Sai tên đăng nhập hoặc mật khẩu' }, 401);
  }
  if (p === '/auth/toi') return json(route, { ok: true, data: nguoi });
  if (p === '/he-thong/trang-an') return json(route, { ok: true, data: { trang_an: {} } }); // không ẩn trang nào (phần ẩn trang có smoke-trang-an.mjs riêng)
  if (p === '/danh-muc') return json(route, { ok: true, data: [['Cà phê', 3, 1], ['Trà', 2, 2], ['Sinh tố', 1, 3], ['Bánh', 2, 4]].map(([t, n, m]) => ({ ma_danh_muc: m, ten_danh_muc: t, so_san_pham: n })) });
  if (p === '/san-pham/menu') return json(route, { ok: true, data: sp.filter(s => s.trang_thai === 'con_ban').map(s => ({ ...s, so_ly_toi_da: s.ma_san_pham <= 3 ? 133 : null, khuyen_mai: s.ma_san_pham <= 3 ? [{ ma_khuyen_mai: 1, ten_khuyen_mai: 'Giảm 10%', muc_giam_moi_ly: 2900 }] : [] })) });
  if (p === '/san-pham' && pt === 'GET') {
    const q = u.searchParams.get('tu_khoa') || ''; const ds = sp.filter(s => s.ten_san_pham.toLowerCase().includes(q.toLowerCase()));
    return json(route, { ok: true, data: ds, tong_so_ban_ghi: ds.length, trang: 1, moi_trang: 10 });
  }
  if (p === '/kho/cong-thuc') return json(route, { ok: true, data: { da_du: true, cong_thuc: [{ ma_san_pham: 2, nguyen_lieu: [{ ma_nguyen_lieu: 1, ten_nguyen_lieu: 'Cà phê bột', don_vi_tinh: 'g', dinh_luong: '15.000' }, { ma_nguyen_lieu: 2, ten_nguyen_lieu: 'Sữa đặc', don_vi_tinh: 'g', dinh_luong: '30.000' }] }] } });   // Bước 5b: mọi công thức một lần
  if (p.startsWith('/kho/cong-thuc/')) return json(route, { ok: true, data: { ma_san_pham: 2, ten_san_pham: 'Cà phê sữa', nguyen_lieu: [{ ma_nguyen_lieu: 1, ten_nguyen_lieu: 'Cà phê bột', don_vi_tinh: 'g', dinh_luong: '15.000' }, { ma_nguyen_lieu: 2, ten_nguyen_lieu: 'Sữa đặc', don_vi_tinh: 'g', dinh_luong: '30.000' }] } });
  if (p === '/kho/nguyen-lieu') return json(route, { ok: true, data: nlKho, tong_so_ban_ghi: nlKho.length, trang: 1, moi_trang: 100 });
  if (p === '/kho/nha-cung-cap') return json(route, { ok: true, data: nccKho, tong_so_ban_ghi: nccKho.length, trang: 1, moi_trang: 100 });
  if (p === '/kho/ton-kho') {
    const chi = u.searchParams.get('chi_sap_het') === 'true';
    return json(route, { ok: true, data: [...nlKho].sort((a, b) => Number(b.sap_het) - Number(a.sap_het)).filter(x => !chi || x.sap_het) });
  }
  if (p === '/kho/phieu-nhap' && pt === 'POST') { phieuPost = JSON.parse(route.request().postData()); return json(route, { ok: true, data: { ma_phieu_nhap: 5, tong_tien_nhap: '450000.00', chi_tiet: [], ton_moi: [] } }, 201); }
  if (p === '/kho/phieu-nhap') return json(route, { ok: true, data: phieu, tong_tien_nhap: '2250000.00', tong_so_ban_ghi: 1, trang: 1, moi_trang: 10 });
  if (p === '/kho/phieu-nhap/4') return json(route, { ok: true, data: { ...phieu[0], chi_tiet: [{ ma_nguyen_lieu: 1, ten_nguyen_lieu: 'Trân châu', don_vi_tinh: 'g', so_luong_nhap: '5000.000', don_gia_nhap: '90.00', thanh_tien: '450000.00' }, { ma_nguyen_lieu: 4, ten_nguyen_lieu: 'Cà phê bột', don_vi_tinh: 'g', so_luong_nhap: '10000.000', don_gia_nhap: '180.00', thanh_tien: '1800000.00' }] } });
  const ud = { '/khuyen-mai-hoa-don': [{ ma: 1, ten_khuyen_mai: 'Hóa đơn từ 500.000đ giảm 5%', loai_giam: 'phan_tram', gia_tri_giam: 5, don_toi_thieu: 500000, giam_toi_da: 50000, ngay_bat_dau: ngayTu(-5), ngay_ket_thuc: ngayTu(30), trang_thai: 'dang_chay', so_luot_dung: 3, tong_da_giam: 40000 }],
    '/voucher': [{ ma: 1, ma_code: 'CHAOBAN', ten_voucher: 'Chào bạn mới', loai_giam: 'phan_tram', gia_tri_giam: 10, don_toi_thieu: 50000, giam_toi_da: 20000, ngay_bat_dau: ngayTu(-5), ngay_ket_thuc: ngayTu(30), so_luot_toi_da: 200, moi_khach_toi_da: 1, chu_ky_ngay: 30, trang_thai: 'dang_chay', so_luot_dung: 7, tong_da_giam: 98000 },
      { ma: 2, ma_code: 'HETHAN', ten_voucher: 'Voucher cũ', loai_giam: 'so_tien', gia_tri_giam: 10000, don_toi_thieu: 0, giam_toi_da: null, ngay_bat_dau: ngayTu(-30), ngay_ket_thuc: ngayTu(-1), so_luot_toi_da: null, moi_khach_toi_da: null, chu_ky_ngay: null, trang_thai: 'het_han', so_luot_dung: 0, tong_da_giam: 0 }] };
  if (ud[p] && pt === 'GET') { udUrl[p] = new URL(route.request().url()).searchParams; }
  if (ud[p] && pt === 'GET') return json(route, { ok: true, data: ud[p], tong_so_ban_ghi: ud[p].length, trang: 1, moi_trang: 10 });
  if (p === '/voucher' && pt === 'POST') { vcPost = JSON.parse(route.request().postData()); return json(route, { ok: true, data: { ...ud['/voucher'][0], ma: 3, ma_code: vcPost.ma_code, ten_voucher: vcPost.ten_voucher } }, 201); }
  if (p === '/voucher/1' && pt === 'DELETE') return json(route, { ok: false, loi: 'UU_DAI_DA_DUOC_DUNG', thong_bao: 'Voucher đã được dùng trong hóa đơn nên không xóa được' }, 409);
  if (p === '/khuyen-mai' && pt === 'POST') { kmPost = JSON.parse(route.request().postData()); return json(route, { ok: true, data: { ...kmDs[2], ma_khuyen_mai: 4, ten_khuyen_mai: kmPost.ten_khuyen_mai, san_pham: [] } }, 201); }
  if (p === '/khuyen-mai') return json(route, { ok: true, data: kmDs, tong_so_ban_ghi: 3, trang: 1, moi_trang: 10 });
  if (/^\/khuyen-mai\/\d+$/.test(p) && pt === 'GET') { const k = kmDs.find(x => `/khuyen-mai/${x.ma_khuyen_mai}` === p); return k ? json(route, { ok: true, data: { ...k, san_pham: k.ma_khuyen_mai === 1 ? sp.slice(0, 3) : sp.slice(3, 4) } }) : json(route, { ok: false, loi: 'KHONG_TIM_THAY', thong_bao: 'Không có' }, 404); }
  if (/^\/khuyen-mai\/\d+\/bao-cao$/.test(p)) return json(route, { ok: true, data: p === '/khuyen-mai/1/bao-cao' ? { so_hoa_don: 9, so_luong_ban: 12, tong_tien_giam: 34800, doanh_thu_sau_giam: 313200 } : { so_hoa_don: 0, so_luong_ban: 0, tong_tien_giam: 0, doanh_thu_sau_giam: 0 } });
  if (p === '/khuyen-mai/1' && pt === 'DELETE') return json(route, { ok: false, loi: 'KHUYEN_MAI_DA_DUOC_DUNG', thong_bao: 'Khuyến mãi đã được áp trong hóa đơn nên không xóa được; hãy đặt ngay_ket_thuc về thời điểm hiện tại để ngừng áp dụng' }, 409);
  if (p.startsWith('/bao-cao/')) {
    const q = Object.fromEntries(u.searchParams); bcReq[p] = q;
    if (q.den_ngay === '2000-01-01') return json(route, { ok: true, data: [] });
    const homN0 = new Date().toISOString().slice(0, 10); const homN = q.den_ngay && q.den_ngay < homN0 ? q.den_ngay : homN0; const t = q.tu_ngay || homN; // kỳ cuối không vượt quá den_ngay (như máy chủ thật)
    const kyDs = q.nhom === 'quy' ? [0, 1, 2, 3].map(i => `${t.slice(0, 4)}-Q${i + 1}`) : q.nhom === 'thang' ? [0, 1, 2, 3].map(i => `${t.slice(0, 4)}-0${i + 1}`) : q.nhom === 'tuan' ? [thuHaiNode(t), thuHaiNode(homN)] : [t, cong(t, 1), cong(t, 2), homN];
    if (p === '/bao-cao/doanh-thu') return json(route, { ok: true, data: [...new Set(kyDs)].map((ky, i) => ({ ky, so_don: 10 + i, doanh_thu: 1000000 + i * 250000 })) });
    if (p === '/bao-cao/san-pham-theo-ky') { // BC-02b: 10 sản phẩm giả; sản phẩm i (0-based) bán 10*(10-i)+k ly ở kỳ k, giá 30.000đ/ly
      const xem = q.xem || 'quy'; const nam = Number(q.nam || homNayStr.slice(0, 4));
      const cot = xem === 'thang' ? Array.from({ length: 12 }, (_, m) => `${nam}-${String(m + 1).padStart(2, '0')}`) : xem === 'quy' ? [1, 2, 3, 4].map(k => `${nam}-Q${k}`) : Array.from({ length: Number(q.den_nam || homNayStr.slice(0, 4)) - Number(q.tu_nam || Number(homNayStr.slice(0, 4)) - 1) + 1 }, (_, i) => String(Number(q.tu_nam || Number(homNayStr.slice(0, 4)) - 1) + i)); // Năm: theo khoảng tu_nam..den_nam (mặc định 2 năm gần nhất như trước)
      const du_lieu = Array.from({ length: Math.min(Number(q.top || 10), 10) }, (_, i) => {
        const theo_ky = cot.map((_, k) => ({ so_luong: 10 * (10 - i) + k, doanh_thu: (10 * (10 - i) + k) * 30000 }));
        return { ma_san_pham: 100 + i, ten_san_pham: i < sp.length ? sp[i].ten_san_pham : `Sản phẩm thử ${i + 1}`, theo_ky, tong: { so_luong: theo_ky.reduce((t, x) => t + x.so_luong, 0), doanh_thu: theo_ky.reduce((t, x) => t + x.doanh_thu, 0) } };
      });
      return json(route, { ok: true, data: { xem, nam: xem === 'nam' ? null : nam, cot, du_lieu } });
    }
    if (p === '/bao-cao/san-pham-ban-chay') return json(route, { ok: true, data: sp.slice(0, 6).map((s2, i) => ({ ma_san_pham: s2.ma_san_pham, ten_san_pham: s2.ten_san_pham, so_luong: 168 - i * 20, doanh_thu: (168 - i * 20) * 29000 })).slice(0, Number(q.top || 10)) });
    if (p === '/bao-cao/doanh-thu-theo-danh-muc') return json(route, { ok: true, data: [{ ma_danh_muc: 1, ten_danh_muc: 'Cà phê', doanh_thu: 6000000, ty_le: 60 }, { ma_danh_muc: 2, ten_danh_muc: 'Trà', doanh_thu: 3000000, ty_le: 30 }, { ma_danh_muc: 4, ten_danh_muc: 'Bánh', doanh_thu: 1000000, ty_le: 10 }] });
    if (p === '/bao-cao/phuong-thuc-thanh-toan') return json(route, { ok: true, data: [{ phuong_thuc: 'tien_mat', so_don: 30, tong_tien: 6000000 }, { phuong_thuc: 'chuyen_khoan', so_don: 15, tong_tien: 3000000 }, { phuong_thuc: 'vi', so_don: 5, tong_tien: 1000000 }] });
    if (p === '/bao-cao/chi-phi-vs-doanh-thu') return json(route, { ok: true, data: [...new Set(kyDs)].map((ky, i) => ({ ky, doanh_thu: 1000000 + i * 100000, chi_phi_nhap: i === 1 ? 2250000 : 0, chenh_lech: 1000000 + i * 100000 - (i === 1 ? 2250000 : 0) })) });
    if (p === '/bao-cao/doanh-thu-theo-nhan-vien') return json(route, { ok: true, data: [{ ma_nhan_vien: 3, ho_ten: 'Phạm Văn Nhân Viên', so_don: 40, doanh_thu: 7000000 }, { ma_nhan_vien: 2, ho_ten: 'Trần Thị Quản Lý', so_don: 10, doanh_thu: 3000000 }] });
  }
  if (p === '/nhan-su/ca-lam-viec' && pt === 'POST') { caPost = JSON.parse(route.request().postData()); return json(route, { ok: true, data: { ma_ca: 3, ...caPost, thoi_gian_bat_dau: caPost.thoi_gian_bat_dau + ':00', thoi_gian_ket_thuc: caPost.thoi_gian_ket_thuc + ':00' } }, 201); }
  if (p === '/nhan-su/ca-lam-viec') return json(route, { ok: true, data: caDs });
  if (p === '/nhan-su/ca-lam-viec/1' && pt === 'DELETE') return json(route, { ok: false, loi: 'CA_DA_CO_PHAN_CONG', thong_bao: 'Ca đã có phân công, không thể xóa' }, 409);
  if (p === '/nhan-su/phan-cong' && pt === 'POST') { pcPost = JSON.parse(route.request().postData()); return json(route, { ok: true, data: [] }, 201); }
  if (p === '/nhan-su/phan-cong' && pt === 'DELETE') { pcGo = Object.fromEntries(u.searchParams); return json(route, { ok: true, data: { da_xoa: true } }); }
  if (p === '/nhan-su/lich-tuan') { lichLoc = Object.fromEntries(u.searchParams); const t = u.searchParams.get('tu_ngay'); return json(route, { ok: true, tu_ngay: t, den_ngay: cong(t, 6), data: [{ ngay_lam: t, ma_ca: 1, ten_ca: 'Ca sáng', thoi_gian_bat_dau: '06:00:00', thoi_gian_ket_thuc: '12:00:00', ma_nhan_vien: 3, ho_ten: 'Phạm Văn Nhân Viên' }] }); }
  if (p === '/nhan-su' && pt === 'POST') { nvPost = JSON.parse(route.request().postData()); return nvPost.ten_dang_nhap === 'trung' ? json(route, { ok: false, loi: 'TRUNG_TEN_DANG_NHAP', thong_bao: 'Tên đăng nhập đã tồn tại' }, 409) : json(route, { ok: true, data: { ma_nhan_vien: 9, ...nvPost, chuc_vu: nvPost.chuc_vu, trang_thai: 'dang_lam', ma_tai_khoan: 9 } }, 201); }
  if (p === '/nhan-su') {
    const q = (u.searchParams.get('tu_khoa') || '').toLowerCase(); const tt = u.searchParams.get('trang_thai'); const qu = u.searchParams.get('quyen_truy_cap');
    const ds = nvDs.filter(n => (!q || n.ho_ten.toLowerCase().includes(q) || (n.ten_dang_nhap || '').includes(q)) && (!tt || n.trang_thai === tt) && (!qu || n.quyen_truy_cap === qu));
    return json(route, { ok: true, data: ds, tong_so_ban_ghi: ds.length, trang: 1, moi_trang: 10 });
  }
  if (/^\/nhan-su\/\d+$/.test(p) && pt === 'PATCH') { nvPatch = JSON.parse(route.request().postData()); return json(route, { ok: true, data: { ...nvDs.find(n => `/nhan-su/${n.ma_nhan_vien}` === p), ...nvPatch } }); }
  if (/^\/nhan-su\/\d+$/.test(p) && pt === 'DELETE') { nvXoa = p; return json(route, { ok: true, data: { da_xoa: false, trang_thai: 'nghi_viec' } }); }
  if (p === '/khach-hang' && pt === 'POST') { khPost = JSON.parse(route.request().postData()); return khPost.so_dien_thoai === '0901111111' ? json(route, { ok: false, loi: 'TRUNG_SDT', thong_bao: 'Số điện thoại đã tồn tại' }, 409) : json(route, { ok: true, data: { ma_khach_hang: 9, ...khPost, diem_tich_luy: 0 } }, 201); }
  if (p === '/khach-hang/top') bcReq['/khach-hang/top'] = Object.fromEntries(u.searchParams);
  if (p === '/khach-hang/top') return json(route, { ok: true, data: [{ ma_khach_hang: 2, ten: 'Trần Thị Bích', so_dien_thoai: '0902222222', so_don: 5, tong_chi_tieu: 410000 }, { ma_khach_hang: 1, ten: 'Nguyễn Văn An', so_dien_thoai: '0901111111', so_don: 3, tong_chi_tieu: 180000 }] });
  if (/^\/khach-hang\/\d+\/lich-su$/.test(p) && p !== '/khach-hang/1/lich-su') return json(route, { ok: true, data: [], khach_hang: khDs[0], tong_chi_tieu: 0, tong_so_ban_ghi: 0, trang: 1, moi_trang: 5 });
  if (p === '/khach-hang/1/lich-su') { khLoc = Object.fromEntries(u.searchParams); return json(route, { ok: true, data: [{ ma_hoa_don: 11, so_thu_tu: 3, thoi_gian_tao: ngayTu(-2), thoi_gian_thanh_toan: ngayTu(-2), phuong_thuc_thanh_toan: 'chuyen_khoan', tong_tien_hang: 70000, tong_giam_gia: 5000, tong_tien: 65000, diem_cong: 6 }], khach_hang: khDs[0], tong_chi_tieu: 180000, tong_so_ban_ghi: 3, trang: 1, moi_trang: 5 }); }
  if (p === '/khach-hang/1' && pt === 'PATCH') { khPatch = JSON.parse(route.request().postData()); return json(route, { ok: true, data: { ...khDs[0], ...khPatch } }); }
  if (p === '/khach-hang') { const q = (u.searchParams.get('tu_khoa') || '').toLowerCase(); return json(route, { ok: true, data: khDs.filter(k => k.ten_khach_hang.toLowerCase().includes(q) || k.so_dien_thoai.includes(q)) }); }
  if (p === '/hoa-don' || /^\/hoa-don\/\d+$/.test(p)) {
    const gio = h => `${hdNgay}T${h}:00`;
    if (p === '/hoa-don') {
      hdLoc = Object.fromEntries(u.searchParams); hdNgay = (hdLoc.tu_ngay && hdLoc.tu_ngay === hdLoc.den_ngay) ? hdLoc.tu_ngay : homNayStr;
      hdLoi.push(hdLoc);
      const ds = [
        { ma_hoa_don: 21, so_thu_tu: 1, thoi_gian_tao: gio('07:45'), trang_thai: 'da_thanh_toan', phuong_thuc_thanh_toan: 'tien_mat', ma_khach_hang: 1, ten_khach_hang: 'Nguyễn Văn An', ma_nhan_vien: 3, ten_nhan_vien: 'Phạm Văn Nhân Viên', so_mon: 3, tong_tien: 87000 },
        { ma_hoa_don: 22, so_thu_tu: 2, thoi_gian_tao: gio('08:10'), trang_thai: 'da_thanh_toan', phuong_thuc_thanh_toan: 'chuyen_khoan', ma_khach_hang: null, ten_khach_hang: null, ma_nhan_vien: 4, ten_nhan_vien: 'Đỗ Thị Thu Ngân', so_mon: 1, tong_tien: 35000 },
        { ma_hoa_don: 23, so_thu_tu: 3, thoi_gian_tao: gio('09:30'), trang_thai: 'dang_pha_che', phuong_thuc_thanh_toan: null, ma_khach_hang: null, ten_khach_hang: null, ma_nhan_vien: 3, ten_nhan_vien: 'Phạm Văn Nhân Viên', so_mon: 2, tong_tien: 64000 },
        { ma_hoa_don: 24, so_thu_tu: 4, thoi_gian_tao: gio('10:05'), trang_thai: 'huy', phuong_thuc_thanh_toan: null, ma_khach_hang: null, ten_khach_hang: null, ma_nhan_vien: 3, ten_nhan_vien: 'Phạm Văn Nhân Viên', so_mon: 1, tong_tien: 29000 },
      ].filter(d => (!hdLoc.trang_thai || d.trang_thai === hdLoc.trang_thai) && (!hdLoc.ma_nhan_vien || String(d.ma_nhan_vien) === hdLoc.ma_nhan_vien)
        && (!hdLoc.toan_tu || { gt: d.tong_tien > Number(hdLoc.so_tien), lt: d.tong_tien < Number(hdLoc.so_tien), gte: d.tong_tien >= Number(hdLoc.so_tien), lte: d.tong_tien <= Number(hdLoc.so_tien) }[hdLoc.toan_tu]));
      // Giả lập máy chủ: phân trang đúng và tong_hop tính trên TOÀN BỘ kết quả lọc. tu_ngay=2000-01-01 -> 18 hóa đơn (để thử sang trang 2)
      const tat = hdLoc.tu_ngay === '2000-01-01'
        ? Array.from({ length: 18 }, (_, i) => ({ ma_hoa_don: 100 + i, so_thu_tu: i + 1, thoi_gian_tao: gio('08:00'), trang_thai: 'da_thanh_toan', phuong_thuc_thanh_toan: 'tien_mat', ma_khach_hang: null, ten_khach_hang: null, ma_nhan_vien: 3, ten_nhan_vien: 'Phạm Văn Nhân Viên', so_mon: 1, tong_tien: 10000 }))
        : ds;
      const moi = Number(hdLoc.moi_trang || 50); const tr = Number(hdLoc.trang || 1);
      const dem = k => tat.filter(d => k.includes(d.trang_thai)).length;
      const tong_hop = { so_hoa_don: tat.length, so_da_thanh_toan: dem(['da_thanh_toan']), doanh_thu: tat.filter(d => d.trang_thai === 'da_thanh_toan').reduce((t, d) => t + d.tong_tien, 0), dang_xu_ly: dem(['dang_pha_che', 'da_phuc_vu']), da_huy: dem(['huy']) };
      return json(route, { ok: true, data: tat.slice((tr - 1) * moi, tr * moi), tong_so_ban_ghi: tat.length, trang: tr, moi_trang: moi, tong_hop });
    }
    hdMo = p;
    return json(route, { ok: true, data: { ma_hoa_don: 21, so_thu_tu: 1, thoi_gian_tao: gio('07:45'), trang_thai: 'da_thanh_toan', phuong_thuc_thanh_toan: 'tien_mat', ten_khach_hang: 'Nguyễn Văn An', ten_nhan_vien: 'Phạm Văn Nhân Viên',
      tong_tien_hang: 93000, tong_giam_gia: 6000, tong_tien_tam_tinh: 87000, tong_tien: 74650,
      uu_dai: { tien_sau_giam_san_pham: 87000, khuyen_mai_hoa_don: { ma: 1, ten: 'Hóa đơn từ 80.000đ giảm 5%', so_tien: 4350 }, voucher: { ma: 1, ma_code: 'CHAOBAN', ten: 'Chào bạn mới', so_tien: 8000 }, tong_giam: 12350, tong_phai_tra: 74650, canh_bao_voucher: null },
      chi_tiet: [{ ma_chi_tiet: 1, ma_san_pham: 2, ten_san_pham: 'Cà phê sữa', so_luong: 2, don_gia: 29000, giam_gia: 6000, ghi_chu: 'ít đường', thanh_tien: 52000, khuyen_mai: [{ ma_khuyen_mai: 1, ten_khuyen_mai: 'Giảm 10% cà phê', muc_giam_moi_ly: 3000 }] },
        { ma_chi_tiet: 2, ma_san_pham: 4, ten_san_pham: 'Trà đào cam sả', so_luong: 1, don_gia: 35000, giam_gia: 0, ghi_chu: null, thanh_tien: 35000, khuyen_mai: [] }] } });
  }
  return json(route, { ok: false, loi: 'KHONG_TIM_THAY', thong_bao: `chưa giả lập ${pt} ${p}` }, 404);
});

const kiemTra = (dieuKien, mota) => { if (!dieuKien) { console.error('FAIL:', mota); process.exitCode = 1; } else console.log('ok  :', mota); };

await trang.goto(GOC);
await trang.waitForURL('**/dang-nhap');
await trang.screenshot({ path: RA + '1-dang-nhap.png' });
await trang.fill('#ten', 'quanly'); await trang.fill('#mk', 'sai'); await trang.click('button[type=submit]');
await trang.getByRole('alert').filter({ hasText: 'Sai tên đăng nhập' }).waitFor(); // chờ phản hồi giả
kiemTra(true, 'đăng nhập sai hiện lỗi');
await trang.fill('#mk', 'dung'); await trang.click('button[type=submit]');
await trang.waitForURL('**/san-pham');
await trang.locator('tbody tr').first().waitFor();
kiemTra(await trang.locator('tbody tr').count() === 8, 'bảng có 8 sản phẩm');
kiemTra(await trang.getByText('Tài khoản và quyền').count() === 0, 'quản lý không thấy mục Tài khoản và quyền');
kiemTra(await trang.locator('tbody tr', { hasText: 'Croissant' }).getByText('Ngừng bán').count() === 1, 'Croissant ngừng bán');
// Main-Sub (hover): rê chuột vào dòng nào thì cột phải hiện chi tiết dòng đó; rời bảng thì ẩn xem nhanh
const xnSp = trang.getByRole('complementary', { name: 'Chi tiết sản phẩm (xem nhanh)' });
await trang.locator('tbody tr', { hasText: 'Cà phê sữa' }).hover();
await xnSp.getByText('Cà phê bột').waitFor();
const ndSp = await xnSp.innerText();
kiemTra(ndSp.includes('Cà phê sữa') && ndSp.includes('Giảm 10%') && ndSp.includes('133 ly') && ndSp.includes('15 g') && ndSp.includes('Sữa đặc'), 'Sản phẩm (hover): hiện tên, khuyến mãi, số ly pha được và công thức của đúng dòng');
await trang.locator('tbody tr', { hasText: 'Croissant' }).hover();
await xnSp.getByRole('heading', { name: 'Croissant' }).waitFor();
kiemTra((await xnSp.innerText()).includes('Ngừng bán') && await trang.locator('tbody tr.chon').count() === 1 && (await trang.locator('tbody tr.chon').innerText()).includes('Croissant'), 'Sản phẩm (hover): rê sang dòng khác thì đổi chi tiết, dòng đang rê được tô sáng');
{ const wc = (await trang.locator('.hai-cot-32 > .chinh').boundingBox()).width, wp = (await trang.locator('.hai-cot-32 > .cot-phai').boundingBox()).width;
  kiemTra(Math.abs(wc / wp - 1.5) < 0.05, `Sản phẩm: danh sách : chi tiết = 3 : 2 (đo ${(wc / wp).toFixed(2)})`); }
await xnSp.getByText('Không có').first().waitFor();
await trang.screenshot({ path: RA + '2b-san-pham-hover.png' });
await trang.mouse.move(5, 5);
await xnSp.waitFor({ state: 'detached' });
kiemTra(true, 'Sản phẩm (hover): rời bảng thì khung xem nhanh biến mất');
await trang.locator('tbody tr', { hasText: 'Cà phê sữa' }).click();
await trang.getByText('Cà phê bột').first().waitFor();
kiemTra(await trang.getByRole('complementary', { name: 'Sửa sản phẩm' }).count() === 1, 'mở panel sửa');
// Đang sửa (đã ghim) mà rê chuột qua dòng khác: chỉ ẩn panel sửa, KHÔNG mất chữ đang gõ
await trang.locator('#sp-ten_san_pham').fill('Cà phê sữa đang sửa dở');
await trang.locator('tbody tr', { hasText: 'Croissant' }).hover();
await xnSp.getByRole('heading', { name: 'Croissant' }).waitFor();
kiemTra(await trang.getByRole('complementary', { name: 'Sửa sản phẩm' }).isHidden(), 'Sản phẩm (hover): đang xem nhanh dòng khác thì panel sửa được ẩn');
await trang.mouse.move(5, 5);
await xnSp.waitFor({ state: 'detached' });
kiemTra(await trang.locator('#sp-ten_san_pham').inputValue() === 'Cà phê sữa đang sửa dở', 'Sản phẩm (hover): rời bảng thì panel sửa hiện lại, chữ đang gõ còn nguyên');
await trang.locator('#sp-ten_san_pham').fill('Cà phê sữa');
await trang.screenshot({ path: RA + '2-san-pham.png' });
await trang.fill('#tk', 'trà'); await trang.waitForTimeout(600);
kiemTra(await trang.locator('tbody tr').count() === 2, 'tìm "trà" còn 2 dòng');
// ---- Cụm Kho ----
await trang.getByRole('link', { name: 'Tồn kho' }).first().click();
await trang.waitForURL('**/kho');
await trang.locator('tbody tr').first().waitFor();
kiemTra(await trang.getByText('Trân châu còn 800 g').count() === 1, 'cảnh báo Trân châu còn 800 g');
kiemTra(await trang.locator('tbody tr').count() === 6, 'tồn kho có 6 nguyên liệu');
kiemTra((await trang.locator('tbody tr').first().innerText()).includes('Trân châu'), 'nguyên liệu sắp hết xếp đầu bảng');
await trang.getByRole('button', { name: 'Lập phiếu nhập' }).first().click();
await trang.getByLabel('Nguyên liệu dòng 1').locator('option[value="1"]').waitFor({ state: 'attached' }); // chờ danh sách nguyên liệu tải xong
kiemTra(await trang.getByLabel('Nguyên liệu dòng 1').inputValue() === '1', 'bấm cảnh báo điền sẵn Trân châu vào phiếu');
await trang.getByLabel('Nhà cung cấp').selectOption('1');
await trang.getByLabel('Số lượng dòng 1').fill('5000');
await trang.getByLabel('Đơn giá dòng 1').fill('90');
kiemTra((await trang.locator('.tong-tien').innerText()).includes('450.000đ'), 'tổng tiền phiếu 450.000đ');
await trang.screenshot({ path: RA + '4-ton-kho.png' });
await trang.getByRole('button', { name: 'Lưu phiếu nhập' }).click();
await trang.getByText('Đã lưu phiếu nhập #5').waitFor();
kiemTra(phieuPost?.ma_ncc === 1 && phieuPost.items[0].ma_nguyen_lieu === 1 && phieuPost.items[0].so_luong_nhap === 5000 && phieuPost.items[0].don_gia_nhap === 90, 'gửi đúng nội dung phiếu nhập');
await trang.getByRole('button', { name: 'Lưu phiếu nhập' }).click();
kiemTra(await trang.getByText('Chọn nhà cung cấp').count() >= 1, 'phiếu trống báo lỗi chọn nhà cung cấp');
await trang.getByRole('link', { name: 'Nguyên liệu', exact: true }).click();
await trang.locator('tbody tr', { hasText: 'Đường' }).click();
await trang.getByRole('complementary', { name: 'Sửa nguyên liệu' }).waitFor();
await trang.screenshot({ path: RA + '5-nguyen-lieu.png' });
await trang.getByRole('link', { name: 'Nhà cung cấp', exact: true }).click();
await trang.locator('tbody tr', { hasText: 'Tây Nguyên' }).waitFor();
kiemTra(await trang.locator('tbody tr').count() === 2, 'nhà cung cấp có 2 dòng');
await trang.getByRole('link', { name: 'Nhập hàng' }).click();
await trang.waitForURL('**/kho/lich-su-nhap');
await trang.locator('tbody tr', { hasText: '#4' }).click();
await trang.getByRole('dialog', { name: 'Phiếu nhập #4' }).getByText('1.800.000đ').waitFor();
kiemTra(true, 'chi tiết phiếu nhập #4 hiện đúng thành tiền');
await trang.screenshot({ path: RA + '6-lich-su-nhap.png' });
await trang.keyboard.press('Escape');
// ---- Khuyến mãi ----
await trang.getByRole('link', { name: 'Khuyến mãi' }).click();
await trang.waitForURL('**/khuyen-mai');
await trang.locator('tbody tr').first().waitFor();
kiemTra(await trang.locator('tbody tr').count() === 3, 'khuyến mãi có 3 dòng');
kiemTra(await trang.locator('tbody tr', { hasText: 'hết hạn' }).getByText('Hết hạn', { exact: true }).count() === 1, 'khuyến mãi cũ hiện chip Hết hạn');
// Main-Sub (hover): rê chuột vào dòng nào thì cột phải hiện chi tiết dòng đó (sản phẩm áp dụng + hiệu quả)
const xnKm = trang.getByRole('complementary', { name: 'Chi tiết khuyến mãi (xem nhanh)' });
await trang.locator('tbody tr', { hasText: 'Giảm 10% cà phê' }).hover();
await xnKm.getByText('313.200đ').waitFor();
const ndKm = await xnKm.innerText();
kiemTra(ndKm.includes('Giảm 10% cà phê') && ndKm.includes('Cà phê đen') && ndKm.includes('34.800đ') && ndKm.includes('Đang chạy') && ndKm.includes('10%'), 'Khuyến mãi (hover): hiện mức giảm, sản phẩm áp dụng và hiệu quả của đúng dòng');
await trang.locator('tbody tr', { hasText: 'hết hạn' }).hover();
await xnKm.getByRole('heading', { name: 'Khuyến mãi đã hết hạn' }).waitFor();
kiemTra((await xnKm.innerText()).includes('Hết hạn') && await trang.locator('tbody tr.chon').count() === 1, 'Khuyến mãi (hover): rê sang dòng khác thì đổi chi tiết');
{ const wc = (await trang.locator('.hai-cot-32 > .chinh').boundingBox()).width, wp = (await trang.locator('.hai-cot-32 > .cot-phai').boundingBox()).width;
  kiemTra(Math.abs(wc / wp - 1.5) < 0.05, `Khuyến mãi: danh sách : chi tiết = 3 : 2 (đo ${(wc / wp).toFixed(2)})`); }
await trang.screenshot({ path: RA + '7b-khuyen-mai-hover.png' });
await trang.mouse.move(5, 5);
await xnKm.waitFor({ state: 'detached' });
kiemTra(true, 'Khuyến mãi (hover): rời bảng thì khung xem nhanh biến mất');
await trang.locator('tbody tr', { hasText: 'Giảm 10% cà phê' }).click();
await trang.getByRole('complementary', { name: 'Sửa khuyến mãi' }).waitFor();
await trang.locator('.ds-doc').getByText('Cà phê đen').waitFor();
await trang.getByText('313.200đ').waitFor();
kiemTra(await trang.getByLabel('Gỡ Cà phê sữa').count() === 1, 'panel liệt kê sản phẩm áp dụng, có nút gỡ');
kiemTra(await trang.getByText('34.800đ').count() === 1, 'hiệu quả hiện tiền đã giảm 34.800đ');
await trang.getByLabel('Tên khuyến mãi').fill('Giảm 10% cà phê (đang sửa dở)');
await trang.locator('tbody tr', { hasText: 'hết hạn' }).hover();
await xnKm.getByRole('heading', { name: 'Khuyến mãi đã hết hạn' }).waitFor();
kiemTra(await trang.getByRole('complementary', { name: 'Sửa khuyến mãi' }).isHidden(), 'Khuyến mãi (hover): đang xem nhanh dòng khác thì panel sửa được ẩn');
await trang.mouse.move(5, 5);
await xnKm.waitFor({ state: 'detached' });
kiemTra(await trang.getByLabel('Tên khuyến mãi').inputValue() === 'Giảm 10% cà phê (đang sửa dở)', 'Khuyến mãi (hover): rời bảng thì panel sửa hiện lại, chữ đang gõ còn nguyên');
await trang.getByLabel('Tên khuyến mãi').fill('Giảm 10% cà phê');
await trang.screenshot({ path: RA + '7-khuyen-mai.png' });
await trang.getByRole('button', { name: 'Xóa khuyến mãi' }).click();
await trang.getByRole('dialog').getByRole('button', { name: 'Xóa' }).click();
await trang.getByRole('button', { name: 'Ngừng áp dụng ngay' }).waitFor();
kiemTra(true, 'xóa khuyến mãi đã dùng: báo 409 kèm nút Ngừng áp dụng ngay');
await trang.getByRole('button', { name: 'Thêm khuyến mãi' }).click();
await trang.getByRole('button', { name: 'Tạo khuyến mãi' }).click();
kiemTra(await trang.getByText('Nhập tên khuyến mãi').count() === 1, 'tạo khuyến mãi trống báo thiếu tên');
await trang.getByLabel('Tên khuyến mãi').fill('Giảm 3 món');
await trang.getByLabel('Giảm (%)').fill('15');
await trang.getByLabel('Bạc xỉu').check();
await trang.getByRole('button', { name: 'Tạo khuyến mãi' }).click();
await trang.getByText('Đã tạo khuyến mãi').waitFor();
kiemTra(kmPost?.loai_giam === 'phan_tram' && kmPost.gia_tri_giam === 15 && kmPost.ma_san_pham?.[0] === 3 && /Z$/.test(kmPost.ngay_bat_dau), 'gửi đúng nội dung khuyến mãi (có ngày giờ ISO)');
// ---- Khuyến mãi theo hóa đơn + Voucher (2 tab mới) ----
await trang.getByRole('navigation', { name: 'Các loại khuyến mãi' }).getByRole('link', { name: 'Theo hóa đơn' }).click();
await trang.waitForURL('**/khuyen-mai/theo-hoa-don');
await trang.locator('tbody tr', { hasText: 'Hóa đơn từ 500.000đ giảm 5%' }).waitFor();
{ const nd = await trang.locator('tbody tr').first().innerText();
  kiemTra(nd.includes('5%') && nd.includes('tối đa 50.000đ') && nd.includes('500.000đ') && nd.includes('Đang chạy') && nd.includes('40.000đ'), 'KM hóa đơn: bảng hiện mức giảm, đơn từ, tối đa, đã giảm, trạng thái'); }
await trang.getByRole('navigation', { name: 'Các loại khuyến mãi' }).getByRole('link', { name: 'Voucher' }).click();
await trang.waitForURL('**/khuyen-mai/voucher');
await trang.locator('tbody tr', { hasText: 'CHAOBAN' }).waitFor();
{ const nd = await trang.locator('tbody tr', { hasText: 'CHAOBAN' }).innerText();
  kiemTra(nd.includes('1 lần/khách mỗi 30 ngày') && nd.includes('tối đa 200 lượt') && nd.includes('7/200'), 'Voucher: cột Giới hạn và Lượt dùng 7/200'); }
kiemTra(await trang.locator('tbody tr').count() === 2 && await trang.locator('tbody tr', { hasText: 'Voucher cũ' }).getByText('Hết hạn', { exact: true }).count() === 1, 'Voucher: 2 dòng, voucher cũ hiện chip Hết hạn');
// tìm nâng cao
await trang.getByLabel('Từ khóa').fill('chao');
await trang.getByLabel('Loại giảm').selectOption('phan_tram');
await trang.getByLabel('Giới hạn lượt').selectOption('khach');
await trang.getByLabel('Toán tử của Giá trị giảm').selectOption('gt');
await trang.getByLabel('Giá trị giảm', { exact: true }).fill('5');
await trang.getByLabel('Toán tử của Lượt đã dùng').selectOption('eq');
await trang.getByLabel('Lượt đã dùng', { exact: true }).fill('7');
await trang.getByLabel('Từ ngày').fill('2026-11-01');
await trang.getByLabel('Đến ngày').fill('2026-10-01');
kiemTra(await trang.getByText('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc').count() === 1 && await trang.getByRole('button', { name: 'Tìm', exact: true }).isDisabled(), 'Tìm nâng cao: khoảng ngày ngược bị chặn, nút Tìm khóa');
await trang.getByLabel('Đến ngày').fill('2026-12-31');
await trang.getByRole('button', { name: 'Tìm', exact: true }).click();
await trang.getByText('Đang áp dụng 7 điều kiện').waitFor();
{ const q = udUrl['/voucher'];
  kiemTra(q.get('q') === 'chao' && q.get('loai_giam') === 'phan_tram' && q.get('gioi_han') === 'khach' && q.get('gia_tri_giam_toan_tu') === 'gt' && q.get('gia_tri_giam') === '5'
    && q.get('so_luot_dung_toan_tu') === 'eq' && q.get('so_luot_dung') === '7' && q.get('hieu_luc_tu') === '2026-11-01' && q.get('hieu_luc_den') === '2026-12-31' && !q.has('don_toi_thieu') && q.get('trang') === '1',
    'Tìm nâng cao: gửi đúng tham số (toán tử bằng tên, bỏ ô trống)'); }
await trang.getByRole('button', { name: 'Xóa bộ lọc' }).click();
await trang.getByText('Đang áp dụng').waitFor({ state: 'detached' });
await trang.waitForTimeout(500);
kiemTra(await trang.getByLabel('Từ khóa').inputValue() === '' && await trang.locator('tbody tr').count() === 2 && await trang.getByLabel('Loại giảm', { exact: true }).first().inputValue() === '', 'Tìm nâng cao: Xóa bộ lọc đưa ô nhập về mặc định và hiện lại đủ danh sách');
await trang.getByRole('button', { name: 'Thêm voucher' }).click();
await trang.getByRole('button', { name: 'Tạo voucher' }).click();
kiemTra(await trang.getByText('Mã gồm 3–30 ký tự').count() === 1 && await trang.getByText('Nhập tên voucher').count() === 1, 'Voucher: form trống báo thiếu mã và tên');
await trang.getByLabel('Mã voucher').fill('tet2027');
await trang.getByLabel('Tên voucher').fill('Tết 2027');
await trang.getByLabel('Giảm (%)').fill('15');
await trang.getByLabel('Hóa đơn từ (đồng)').fill('100000');
await trang.getByLabel('Tổng số lượt tối đa').fill('50');
await trang.getByLabel('Trong khoảng (ngày)').fill('30');
await trang.getByRole('button', { name: 'Tạo voucher' }).click();
await trang.getByText('Đã tạo voucher').waitFor();
kiemTra(vcPost?.ma_code === 'tet2027' && vcPost.ten_voucher === 'Tết 2027' && vcPost.gia_tri_giam === 15 && vcPost.don_toi_thieu === 100000 && vcPost.giam_toi_da === null && vcPost.so_luot_toi_da === 50 && vcPost.moi_khach_toi_da === 1 && vcPost.chu_ky_ngay === 30 && /Z$/.test(vcPost.ngay_bat_dau), 'Voucher: gửi đúng nội dung (giảm tối đa trống = null, ngày ISO)');
await trang.locator('tbody tr', { hasText: 'CHAOBAN' }).click();
kiemTra(await trang.getByLabel('Mã voucher').isEditable() === false, 'Voucher: sửa thì không đổi được mã code');
await trang.getByRole('button', { name: 'Xóa voucher' }).click();
await trang.getByRole('dialog').getByRole('button', { name: 'Xóa' }).click();
await trang.getByRole('button', { name: 'Ngừng áp dụng ngay' }).waitFor();
kiemTra(true, 'Voucher đã dùng: xóa báo 409 kèm nút Ngừng áp dụng ngay');
await trang.screenshot({ path: RA + '7c-voucher.png' });
// ---- Khách hàng ----
await trang.getByRole('link', { name: 'Khách hàng' }).first().click();
await trang.waitForURL('**/khach-hang');
kiemTra(await trang.getByText('Nhập tên hoặc số điện thoại để tìm khách').count() === 1, 'chưa nhập từ khóa: hiện hướng dẫn tìm');
await trang.getByLabel('Tìm khách theo tên hoặc số điện thoại').fill('0902');
await trang.locator('tbody tr', { hasText: 'Trần Thị Bích' }).waitFor();
kiemTra(await trang.locator('tbody tr').count() === 1, 'tìm theo SĐT ra 1 khách');
await trang.getByLabel('Tìm khách theo tên hoặc số điện thoại').fill('nguyễn');
await trang.locator('tbody tr', { hasText: 'Nguyễn Văn An' }).click();
await trang.getByRole('complementary', { name: 'Sửa khách hàng' }).waitFor();
await trang.getByText('Hóa đơn #3').waitFor();
kiemTra(await trang.getByText('180.000đ').count() === 1 && await trang.getByText('+6 điểm').count() === 1, 'lịch sử mua hiện tổng chi tiêu và điểm cộng');
await trang.getByLabel('Từ ngày').first().fill('2026-10-01');
await trang.waitForTimeout(400);
kiemTra(khLoc?.tu_ngay === '2026-10-01' && khLoc.trang === '1', 'lọc lịch sử theo ngày gửi tu_ngay, về trang 1');
await trang.screenshot({ path: RA + '8-khach-hang.png' });
await trang.getByLabel('Tên khách hàng').fill('Nguyễn Văn Anh');
await trang.getByRole('button', { name: 'Lưu thay đổi' }).click();
await trang.getByText('Đã lưu thay đổi').waitFor();
kiemTra(khPatch?.ten_khach_hang === 'Nguyễn Văn Anh' && khPatch.so_dien_thoai === '0901111111' && !('diem_tich_luy' in khPatch), 'sửa khách chỉ gửi tên và SĐT, không gửi điểm');
await trang.getByRole('button', { name: 'Thêm khách hàng' }).first().click();
await trang.getByRole('button', { name: 'Thêm khách hàng' }).last().click();
kiemTra(await trang.getByText('Nhập tên khách hàng').count() === 1 && await trang.getByText('Số điện thoại gồm 10 chữ số').count() === 1, 'thêm khách trống báo lỗi tên và SĐT');
await trang.getByLabel('Tên khách hàng').fill('Lê Văn C'); await trang.locator('#kh-sdt').fill('0901111111');
await trang.getByRole('button', { name: 'Thêm khách hàng' }).last().click();
await trang.getByText('Số điện thoại này đã có khách hàng khác').waitFor();
kiemTra(true, 'SĐT trùng (409) báo lỗi ngay ở ô SĐT');
await trang.locator('#kh-sdt').fill('0903333333');
await trang.getByRole('button', { name: 'Thêm khách hàng' }).last().click();
await trang.getByText('Đã thêm khách hàng').waitFor();
kiemTra(khPost?.ten_khach_hang === 'Lê Văn C' && khPost.so_dien_thoai === '0903333333', 'gửi đúng nội dung khách mới');
await trang.getByRole('link', { name: 'Khách thân thiết' }).click();
await trang.locator('tbody tr', { hasText: 'Trần Thị Bích' }).waitFor();
kiemTra((await trang.locator('tbody tr').first().innerText()).includes('410.000đ'), 'khách thân thiết: hạng 1 là Bích 410.000đ');
await trang.screenshot({ path: RA + '9-khach-than-thiet.png' });
// ---- Nhân sự ----
const homNayStr = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
const ngNgan = t => `${t.slice(8)}/${t.slice(5, 7)}`;
await trang.getByRole('link', { name: 'Nhân viên', exact: true }).click();
await trang.waitForURL('**/nhan-vien');
await trang.locator('tbody tr').first().waitFor();
kiemTra(await trang.locator('tbody tr').count() === 4, 'nhân viên có 4 dòng');
kiemTra(await trang.getByRole('button', { name: 'Thêm nhân viên' }).count() === 0, 'quản lý không thấy nút Thêm nhân viên');
await trang.locator('tbody tr', { hasText: 'Lê Quản Trị' }).click();
await trang.getByText('Quản lý không sửa được thông tin của tài khoản admin').waitFor();
kiemTra(await trang.getByRole('button', { name: 'Lưu thay đổi' }).count() === 0, 'quản lý xem admin: form bị khóa, không có nút lưu');
await trang.locator('tbody tr', { hasText: 'Phạm Văn' }).click();
await trang.locator('#nv-sdt').fill('0912345678');
await trang.getByRole('button', { name: 'Lưu thay đổi' }).click();
await trang.getByText('Đã lưu thay đổi').last().waitFor();
kiemTra(nvPatch?.so_dien_thoai === '0912345678' && nvPatch.ho_ten === 'Phạm Văn Nhân Viên' && !('quyen_truy_cap' in nvPatch) && !('mat_khau' in nvPatch), 'quản lý sửa nhân viên: chỉ gửi họ tên, chức vụ, SĐT');
await trang.screenshot({ path: RA + '10-nhan-vien.png' });
// chuyển sang admin
nguoi.quyen_truy_cap = 'admin'; nguoi.ma_nhan_vien = 1; await trang.reload();
await trang.getByRole('button', { name: 'Thêm nhân viên' }).waitFor();
await trang.getByRole('button', { name: 'Thêm nhân viên' }).click();
await trang.getByRole('button', { name: 'Thêm nhân viên' }).last().click();
kiemTra(await trang.getByText('Nhập họ tên').count() === 1 && await trang.getByText('Tên đăng nhập 3–50 ký tự').count() === 1, 'thêm nhân viên trống báo lỗi họ tên và tên đăng nhập');
await trang.locator('#nv-ten').fill('Vũ Thị Mới'); await trang.locator('#nv-cv').fill('Phục vụ'); await trang.locator('#nv-dn').fill('trung'); await trang.locator('#nv-mk').fill('abcdefgh');
await trang.getByRole('button', { name: 'Thêm nhân viên' }).last().click();
kiemTra(await trang.getByText('Mật khẩu cần ít nhất một chữ cái và một chữ số').count() === 1, 'mật khẩu thiếu chữ số bị chặn ở client');
await trang.locator('#nv-mk').fill('abcd1234');
await trang.getByRole('button', { name: 'Thêm nhân viên' }).last().click();
await trang.getByText('Tên đăng nhập này đã có người dùng').waitFor();
kiemTra(true, 'tên đăng nhập trùng (409) báo ngay ở ô tên đăng nhập');
await trang.locator('#nv-dn').fill('vumoi');
await trang.getByRole('button', { name: 'Thêm nhân viên' }).last().click();
await trang.getByText('Đã thêm nhân viên').waitFor();
kiemTra(nvPost?.ten_dang_nhap === 'vumoi' && nvPost.mat_khau === 'abcd1234' && nvPost.quyen_truy_cap === 'nhan_vien' && !('so_dien_thoai' in nvPost), 'gửi đúng nội dung nhân viên mới (SĐT bỏ trống thì không gửi)');
await trang.locator('tbody tr', { hasText: 'Trần Thị Quản Lý' }).click();
kiemTra(await trang.getByText('Bạn không thể tự xóa hoặc cho chính mình nghỉ việc').count() === 0, 'admin (mã 1) chọn quản lý: có nút xóa');
await trang.locator('tbody tr', { hasText: 'Phạm Văn' }).click();
await trang.getByRole('button', { name: 'Xóa hoặc cho nghỉ việc' }).click();
await trang.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
await trang.getByText('Nhân viên đã có lịch sử nên được chuyển sang nghỉ việc').waitFor();
kiemTra(nvXoa === '/nhan-su/3', 'xóa nhân viên đã có lịch sử: báo đã chuyển sang nghỉ việc');
// ---- Tài khoản và quyền ----
await trang.getByRole('link', { name: 'Tài khoản và quyền' }).click();
await trang.waitForURL('**/tai-khoan');
await trang.locator('tbody tr').first().waitFor();
await trang.locator('tbody tr', { hasText: 'nhanvien' }).click();
await trang.getByRole('complementary', { name: 'Sửa tài khoản' }).waitFor();
kiemTra(await trang.getByRole('button', { name: 'Lưu quyền' }).isDisabled(), 'chưa đổi quyền thì nút Lưu quyền bị khóa');
await trang.getByRole('radio', { name: 'Quản lý' }).check();
await trang.getByRole('button', { name: 'Lưu quyền' }).click();
await trang.getByText('Đã đổi quyền').waitFor();
kiemTra(nvPatch?.quyen_truy_cap === 'quan_ly' && Object.keys(nvPatch).length === 1, 'đổi quyền chỉ gửi quyen_truy_cap');
await trang.locator('#tk-mk').fill('12345678');
await trang.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
kiemTra(await trang.getByText('Mật khẩu cần ít nhất một chữ cái và một chữ số').count() === 1, 'đặt lại mật khẩu yếu bị chặn');
await trang.locator('#tk-mk').fill('matkhau123');
await trang.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
await trang.getByText('Đã đặt lại mật khẩu').waitFor();
kiemTra(nvPatch?.mat_khau === 'matkhau123' && Object.keys(nvPatch).length === 1, 'đặt lại mật khẩu chỉ gửi mat_khau');
await trang.screenshot({ path: RA + '11-tai-khoan.png' });
// ---- Lịch làm việc ----
await trang.getByRole('link', { name: 'Lịch làm việc' }).click();
await trang.waitForURL('**/lich-lam-viec');
await trang.locator('.the-nv').first().waitFor();
kiemTra(await trang.locator('table.lich tbody tr').count() === 2, 'lịch tuần có 2 hàng ca');
kiemTra(lichLoc?.tu_ngay && new Date(`${lichLoc.tu_ngay}T12:00:00Z`).getUTCDay() === 1, 'gửi tu_ngay là thứ Hai');
const tuan1 = lichLoc.tu_ngay;
await trang.getByRole('button', { name: 'Tuần sau' }).click();
await trang.waitForTimeout(300);
kiemTra(lichLoc.tu_ngay === cong(tuan1, 7), 'bấm Tuần sau gửi tu_ngay cộng 7 ngày');
await trang.getByRole('button', { name: 'Tuần này' }).click();
await trang.waitForTimeout(300);
await trang.getByRole('button', { name: `Xếp người vào Ca sáng ngày ${ngNgan(homNayStr)}` }).click();
await trang.getByRole('button', { name: 'Xếp lịch' }).last().click();
kiemTra(await trang.locator('.loi-truong', { hasText: 'Chọn nhân viên' }).count() === 1, 'xếp lịch chưa chọn nhân viên báo lỗi');
await trang.getByLabel('Nhân viên', { exact: true }).selectOption('3');
await trang.getByLabel('Lặp lại').selectOption('2');
kiemTra(await trang.getByText(/Sẽ xếp 2 ngày/).count() === 1, 'lặp 2 tuần từ ô hôm nay: 2 ngày');
await trang.screenshot({ path: RA + '12-xep-lich.png' });
await trang.getByRole('button', { name: 'Xếp lịch' }).last().click();
await trang.getByText('Đã xếp 2 ngày').waitFor();
kiemTra(pcPost?.ma_nhan_vien === 3 && pcPost.ma_ca === 1 && pcPost.ngay_lam[0] === homNayStr && pcPost.ngay_lam[1] === cong(homNayStr, 7), 'gửi đúng nhân viên, ca, 2 ngày cách nhau 7 ngày');
await trang.getByRole('button', { name: /^Gỡ Phạm Văn Nhân Viên khỏi Ca sáng/ }).first().click();
await trang.getByRole('dialog').getByRole('button', { name: 'Gỡ' }).click();
await trang.getByText('Đã gỡ khỏi ca').waitFor();
kiemTra(pcGo?.ma_nhan_vien === '3' && pcGo.ma_ca === '1' && /^\d{4}-\d{2}-\d{2}$/.test(pcGo.ngay_lam), 'gỡ phân công gửi đủ nhân viên, ca, ngày qua query');
await trang.screenshot({ path: RA + '13-lich-tuan.png' });
await trang.getByRole('link', { name: 'Ca làm việc' }).click();
await trang.locator('tbody tr', { hasText: 'Ca chiều' }).waitFor();
kiemTra(await trang.locator('tbody tr').count() === 2, 'tab ca có 2 ca');
await trang.getByRole('button', { name: 'Thêm ca' }).first().click();
await trang.locator('#ca-ten').fill('Ca đêm'); await trang.locator('#ca-bd').fill('20:00'); await trang.locator('#ca-kt').fill('18:00');
await trang.getByRole('button', { name: 'Thêm ca' }).last().click();
kiemTra(await trang.getByText(/Giờ kết thúc phải sau giờ bắt đầu/).count() === 1, 'ca có giờ kết thúc trước giờ bắt đầu bị chặn');
await trang.locator('#ca-kt').fill('23:00');
await trang.getByRole('button', { name: 'Thêm ca' }).last().click();
await trang.getByText('Đã thêm ca').waitFor();
kiemTra(caPost?.thoi_gian_bat_dau === '20:00' && caPost.thoi_gian_ket_thuc === '23:00', 'gửi đúng giờ ca dạng HH:mm');
await trang.locator('tbody tr', { hasText: 'Ca sáng' }).click();
await trang.getByRole('button', { name: 'Xóa ca' }).click();
await trang.getByRole('dialog').getByRole('button', { name: 'Xóa' }).click();
await trang.getByText('Ca đã có phân công, không thể xóa').waitFor();
kiemTra(true, 'xóa ca đã có phân công: hiện thông báo 409');
// ---- Báo cáo ----
await trang.getByRole('link', { name: 'Báo cáo', exact: true }).first().click();
await trang.waitForURL('**/bao-cao');
await trang.locator('.chi-so').waitFor();
await trang.getByText('Bán chạy nhất').waitFor();
await trang.locator('.chi-so', { hasText: '5.500.000đ' }).waitFor(); // chờ dữ liệu giả tải xong
const soNgayThang = Number(homNayStr.slice(8));
kiemTra(bcReq['/bao-cao/doanh-thu']?.tu_ngay === homNayStr.slice(0, 4) + '-01-01' && bcReq['/bao-cao/doanh-thu'].den_ngay === homNayStr.slice(0, 4) + '-12-31' && bcReq['/bao-cao/doanh-thu'].nhom === 'thang', 'Báo cáo: mặc định NĂM HIỆN HÀNH (dùng bộ lọc chung), gom theo tháng');
kiemTra((await trang.locator('.chi-so').innerText()).includes('5.500.000đ') && (await trang.locator('.chi-so').innerText()).includes('46'), 'dải số liệu: doanh thu 5.500.000đ, 46 đơn');
kiemTra((await trang.locator('.chi-so').innerText()).includes('119.565đ'), 'trung bình mỗi đơn 119.565đ');
// các kiểm tra biểu đồ theo NGÀY: chuyển bộ lọc chung sang "Từ ngày – đến ngày" (đầu tháng -> hôm nay) và gom theo Ngày
await trang.getByRole('button', { name: 'Từ ngày – đến ngày' }).click();
await trang.locator('#bc-tu').fill(homNayStr.slice(0, 8) + '01'); await trang.locator('#bc-den').fill(homNayStr);
await trang.getByLabel('Ngày', { exact: true }).check();
await trang.getByRole('button', { name: 'Xem báo cáo' }).click();
await trang.locator('.bd-khung svg rect[fill="transparent"]').first().waitFor();
await trang.waitForTimeout(400);
kiemTra(await trang.locator('.bd-khung svg rect[fill="transparent"]').count() === soNgayThang, `biểu đồ có đủ ${soNgayThang} cột ngày (kỳ không có đơn điền 0)`);
await trang.locator('.bd-khung svg rect[fill="transparent"]').last().focus();
await trang.locator('.bd-tip').waitFor();
kiemTra((await trang.locator('.bd-tip').innerText()).includes('chưa hết') && (await trang.locator('.bd-tip').innerText()).includes('1.750.000đ'), 'rê/focus cột hôm nay: chú giải ghi "chưa hết" và doanh thu');
kiemTra(await trang.locator('.bd-khung svg path[fill-opacity="0.45"]').count() === 1, 'chỉ cột hôm nay được vẽ nhạt');
await trang.screenshot({ path: RA + '14-bao-cao.png' });
await trang.getByRole('button', { name: 'Bảng', exact: true }).click();
kiemTra(await trang.getByRole('table', { name: 'Doanh thu theo kỳ' }).locator('tbody tr').count() === soNgayThang && await trang.getByText('Trung bình mỗi đơn').count() >= 2, 'chuyển sang Bảng: đủ dòng và có cột trung bình mỗi đơn');
await trang.getByRole('button', { name: 'Biểu đồ', exact: true }).click();
kiemTra(await trang.getByRole('table', { name: 'Top 5 sản phẩm bán chạy' }).locator('tbody tr').count() === 5 && bcReq['/bao-cao/san-pham-ban-chay'].top === '5', 'khung Bán chạy nhất lấy top 5 cùng khoảng ngày');
// bộ lọc chung: 3/6/9/12 tháng đầu năm
await trang.getByRole('button', { name: '3/6/9/12 tháng' }).click();
await trang.locator('#bc-sothang').selectOption('3'); await trang.locator('#bc-nam').selectOption(String(Number(homNayStr.slice(0, 4)) - 1));
await trang.getByRole('button', { name: 'Xem báo cáo' }).click(); await trang.waitForTimeout(400);
{ const y = Number(homNayStr.slice(0, 4)) - 1; kiemTra(bcReq['/bao-cao/doanh-thu'].tu_ngay === `${y}-01-01` && bcReq['/bao-cao/doanh-thu'].den_ngay === `${y}-03-31`, 'Báo cáo: "3 tháng đầu năm" của năm đã chọn -> 01/01 đến 31/03'); }
await trang.getByRole('button', { name: 'Từ ngày – đến ngày' }).click();
// bộ lọc
await trang.locator('#bc-tu').fill('2026-10-01'); await trang.locator('#bc-den').fill('2026-09-01');
kiemTra(await trang.getByText('“Từ ngày” đang sau “Đến ngày”').count() === 1 && await trang.getByRole('button', { name: 'Xem báo cáo' }).isDisabled(), 'từ ngày sau đến ngày: báo lỗi và khóa nút');
await trang.locator('#bc-den').fill(homNayStr); await trang.locator('#bc-tu').fill('2026-10-05');
await trang.getByLabel('Tuần', { exact: true }).check();
await trang.getByRole('button', { name: 'Xem báo cáo' }).click();
await trang.waitForTimeout(400);
kiemTra(bcReq['/bao-cao/doanh-thu'].tu_ngay === '2026-10-05' && bcReq['/bao-cao/doanh-thu'].nhom === 'tuan', 'bấm Xem báo cáo: gửi khoảng ngày mới và nhom=tuan');
kiemTra(await trang.getByRole('heading', { name: 'Doanh thu theo tuần' }).count() === 1, 'tiêu đề đổi theo tuần');
// gom theo QUÝ (tab Doanh thu)
await trang.locator('input[name="bc-nhom"][value="quy"]').check();
await trang.getByRole('button', { name: 'Xem báo cáo' }).click(); await trang.waitForTimeout(450);
kiemTra(bcReq['/bao-cao/doanh-thu'].nhom === 'quy' && await trang.getByRole('heading', { name: 'Doanh thu theo quý' }).count() === 1, 'tab Doanh thu: chọn Quý -> gửi nhom=quy, tiêu đề "Doanh thu theo quý"');
await trang.getByRole('button', { name: 'Bảng', exact: true }).click();
{ const bq = await trang.getByRole('table', { name: 'Doanh thu theo kỳ' }).innerText(); kiemTra(bq.includes('Quý 4/') && bq.split('\n')[0].includes('Quý'), 'tab Doanh thu (quý): bảng có cột Quý và dòng Quý 4 (khoảng 05/10 đến hôm nay chỉ nằm trong Q4)'); }
await trang.getByRole('button', { name: 'Biểu đồ', exact: true }).click();
await trang.getByLabel('Tuần', { exact: true }).check();
await trang.getByRole('button', { name: 'Xem báo cáo' }).click(); await trang.waitForTimeout(450);
// các tab
await trang.getByRole('link', { name: 'Xem tất cả sản phẩm' }).click();
await trang.waitForURL('**/bao-cao/san-pham');
const namNayS = homNayStr.slice(0, 4);
const bangSp = trang.getByRole('table', { name: /^Top 10 sản phẩm theo quý/ });
await bangSp.locator('tbody tr').first().waitFor();
{
  const r = bcReq['/bao-cao/san-pham-theo-ky'];
  kiemTra(r.xem === 'quy' && r.nam === namNayS && r.top === '10' && r.xep_theo === 'doanh_thu', 'tab Sản phẩm: mặc định gọi xem=quy, năm hiện hành, top 10, xếp theo doanh thu');
  kiemTra(await trang.locator('#bc-nam').count() === 0 && await trang.locator('#sp-nam').count() === 1, 'tab Sản phẩm: có bộ lọc riêng (ô Năm riêng), không hiện bộ lọc ngày chung');
  const dau = await bangSp.locator('thead').innerText();
  kiemTra(['Hạng', 'Sản phẩm', 'Q1', 'Q2', 'Q3', 'Q4', 'Tổng cộng'].every(x => dau.includes(x)), 'tab Sản phẩm: bảng có Hạng, Sản phẩm, Q1..Q4, Tổng cộng');
  kiemTra(await bangSp.locator('tbody tr').count() === 10 && (await bangSp.locator('tbody tr').first().innerText()).includes('12.180'), 'tab Sản phẩm: 10 dòng; hạng 1 có tổng 12.180 (nghìn đồng)');
  kiemTra((await bangSp.locator('tfoot').innerText()).includes('Tổng cộng'), 'tab Sản phẩm: có dòng Tổng cộng');
  kiemTra(await trang.locator('.bc-sp svg path').count() === 40, 'tab Sản phẩm: biểu đồ có 40 cột (10 sản phẩm x 4 quý)');
  // rê một cột: hiện tên sản phẩm + kỳ + số liệu, các cột sản phẩm khác mờ đi
  await trang.locator('.bc-sp svg path').first().hover();
  const tip = await trang.locator('.bd-tip').innerText();
  kiemTra(tip.includes('1. ') && tip.includes('Quý 1/') && tip.includes('3.000.000đ'), 'tab Sản phẩm: rê cột Q1 của hạng 1 ra tên, "Quý 1/..." và 3.000.000đ');
  kiemTra(await trang.locator('.bc-sp svg path').nth(1).getAttribute('opacity') === '0.22' && await trang.locator('.bc-sp svg path').first().getAttribute('opacity') === '1', 'tab Sản phẩm: rê cột -> sản phẩm khác mờ đi, sản phẩm đang rê giữ nguyên');
  await trang.mouse.move(0, 0);
  // rê dòng bảng làm nổi bật cột cùng sản phẩm
  await bangSp.locator('tbody tr').nth(2).hover();
  kiemTra((await bangSp.locator('tbody tr.bc-re').count()) === 1 && await trang.locator('.bc-sp svg path').first().getAttribute('opacity') === '0.22', 'tab Sản phẩm: rê dòng bảng làm nổi bật sản phẩm đó trên biểu đồ');
  await trang.mouse.move(0, 0);
  await trang.screenshot({ path: RA + '16b-bao-cao-san-pham.png', fullPage: true });
}
// Tháng: 12 cột, bảng và biểu đồ xếp dọc
await trang.getByRole('button', { name: 'Tháng', exact: true }).click();
await trang.getByRole('table', { name: /^Top 10 sản phẩm theo tháng/ }).locator('tbody tr').first().waitFor();
{
  const dau = await trang.getByRole('table', { name: /^Top 10 sản phẩm theo tháng/ }).locator('thead').innerText();
  kiemTra(bcReq['/bao-cao/san-pham-theo-ky'].xem === 'thang' && dau.includes('T1') && dau.includes('T12'), 'tab Sản phẩm: chọn Tháng -> xem=thang, bảng có T1..T12');
  kiemTra(await trang.locator('.bc-sp.bc-sp-doc').count() === 1 && await trang.locator('.bc-sp svg path').count() === 120, 'tab Sản phẩm (tháng): bố cục xếp dọc, biểu đồ 120 cột (10 x 12)');
  await trang.screenshot({ path: RA + '16c-bao-cao-san-pham-thang.png', fullPage: true });
}
// Năm: các năm có dữ liệu, ô Năm ẩn
await trang.getByRole('button', { name: 'Năm', exact: true }).click();
await trang.getByRole('table', { name: /^Top 10 sản phẩm theo năm/ }).locator('tbody tr').first().waitFor();
{
  const r = bcReq['/bao-cao/san-pham-theo-ky']; const dau = await trang.getByRole('table', { name: /^Top 10 sản phẩm theo năm/ }).locator('thead').innerText();
  kiemTra(r.xem === 'nam' && r.nam === undefined && dau.includes(String(Number(namNayS) - 1)) && dau.includes(`${namNayS}*`) && await trang.locator('#sp-nam').count() === 0, 'tab Sản phẩm: chọn Năm -> xem=nam không gửi nam, cột 2 năm (năm nay có *), ẩn ô Năm');
}
// Năm: ô Từ năm – Đến năm (mặc định Từ đầu → năm nay; chọn khoảng thì gửi tu_nam/den_nam, cột đúng khoảng; Từ năm sau Đến năm thì báo lỗi, không gọi máy chủ)
{
  kiemTra(await trang.locator('#sp-tu-nam').count() === 1 && await trang.locator('#sp-den-nam').count() === 1 && bcReq['/bao-cao/san-pham-theo-ky'].tu_nam === undefined && bcReq['/bao-cao/san-pham-theo-ky'].den_nam === namNayS, 'tab Sản phẩm (Năm): có ô Từ năm / Đến năm, mặc định Từ đầu → năm nay');
  await trang.locator('#sp-tu-nam').selectOption(String(Number(namNayS) - 3));
  await trang.getByRole('table', { name: /^Top 10 sản phẩm theo năm/ }).locator('thead').filter({ hasText: String(Number(namNayS) - 3) }).waitFor();
  const r = bcReq['/bao-cao/san-pham-theo-ky']; const dau = await trang.getByRole('table', { name: /^Top 10 sản phẩm theo năm/ }).locator('thead th').allInnerTexts();
  kiemTra(r.tu_nam === String(Number(namNayS) - 3) && r.den_nam === namNayS && dau.filter(t => /^\d{4}\*?$/.test(t.trim())).length === 4, 'tab Sản phẩm (Năm): chọn Từ năm -> gửi tu_nam + den_nam, bảng có đủ 4 cột năm');
  await trang.locator('#sp-den-nam').selectOption(String(Number(namNayS) - 5));
  kiemTra(await trang.getByText('“Từ năm” đang sau “Đến năm”.').count() === 1 && await trang.getByRole('button', { name: 'Xem báo cáo' }).isDisabled(), 'tab Sản phẩm (Năm): Từ năm sau Đến năm -> báo lỗi và khóa nút Xem báo cáo');
  await trang.locator('#sp-tu-nam').selectOption('');
  await trang.locator('#sp-den-nam').selectOption(namNayS);
}
// Số ly + Top 5
await trang.getByRole('button', { name: 'Quý', exact: true }).click();
await trang.getByRole('button', { name: 'Số ly', exact: true }).click();
await trang.locator('#sp-top').selectOption('5');
await trang.getByRole('table', { name: /^Top 5 sản phẩm theo quý/ }).locator('tbody tr').first().waitFor();
{
  const r = bcReq['/bao-cao/san-pham-theo-ky']; const b5 = trang.getByRole('table', { name: /^Top 5 sản phẩm theo quý/ });
  kiemTra(r.xep_theo === 'so_luong' && r.top === '5' && await b5.locator('tbody tr').count() === 5 && (await b5.locator('tbody tr').first().innerText()).includes('406'), 'tab Sản phẩm: Số ly + Top 5 -> xep_theo=so_luong, top=5, 5 dòng, hạng 1 có 406 ly');
  await trang.locator('#sp-nam').selectOption(String(Number(namNayS) - 1));
  await trang.getByRole('table', { name: /^Top 5 sản phẩm theo quý/ }).locator('tbody tr').first().waitFor();
  kiemTra(bcReq['/bao-cao/san-pham-theo-ky'].nam === String(Number(namNayS) - 1), 'tab Sản phẩm: đổi ô Năm -> gửi năm mới');
}
const kiemTraHaiCot = async (ten, soDong, dongDau, tongCong) => {
  const b = trang.locator('.bc-sp table'); await b.locator('tbody tr').first().waitFor();
  const n = await b.locator('tbody tr').count();
  kiemTra(n === soDong && (await b.locator('tbody tr').first().innerText()).includes(dongDau) && (await b.locator('tfoot').innerText()).includes(tongCong), `tab ${ten}: bảng trái ${soDong} dòng, dòng đầu có "${dongDau}", Tổng cộng có "${tongCong}"`);
  kiemTra(await trang.locator('.bc-sp svg rect[fill="transparent"]').count() === n && await trang.locator('.bc-sp svg path[fill="#1B6B63"]').count() === n, `tab ${ten}: biểu đồ cột phải có đúng ${n} cột như bảng trái`);
};
await trang.getByRole('link', { name: 'Theo danh mục' }).click();
// bộ lọc chung (các tab khác tab Sản phẩm): chọn Quý 2 của năm hiện hành
await trang.getByRole('button', { name: 'Quý', exact: true }).click();
await trang.locator('#bc-quy').selectOption('2'); await trang.locator('#bc-nam').selectOption(namNayS);
await trang.getByRole('button', { name: 'Xem báo cáo' }).click(); await trang.waitForTimeout(450);
kiemTra(bcReq['/bao-cao/doanh-thu-theo-danh-muc'].tu_ngay === `${namNayS}-04-01` && bcReq['/bao-cao/doanh-thu-theo-danh-muc'].den_ngay === `${namNayS}-06-30`, 'tab Danh mục: bộ lọc chung Quý 2 -> 01/04 đến 30/06');
await kiemTraHaiCot('Danh mục', 3, '6.000.000đ', '10.000.000đ');
kiemTra(!(await trang.locator('.bc-sp table thead').innerText()).includes('Tỷ lệ') && !(await trang.locator('.bc-sp tbody').innerText()).includes('%'), 'tab Danh mục: không còn cột Tỷ lệ, chỉ hiển thị doanh thu');
await trang.screenshot({ path: RA + '15-bao-cao-danh-muc.png' });
await trang.getByRole('link', { name: 'Phương thức thanh toán' }).click();
await kiemTraHaiCot('Phương thức', 3, '6.000.000đ', '10.000.000đ');
kiemTra((await trang.locator('.bc-sp tbody').innerText()).includes('Chuyển khoản') && (await trang.locator('.bc-sp tfoot').innerText()).includes('50'), 'tab Phương thức: có Chuyển khoản, tổng 50 đơn');
await trang.getByRole('link', { name: 'Chi phí nhập và doanh thu' }).click();
await trang.locator('.bd-chu-giai').waitFor();
await trang.locator('.chi-so', { hasText: /nhiều hơn/ }).waitFor();
kiemTra(await trang.locator('.bd-chu-giai li').count() === 2 && bcReq['/bao-cao/chi-phi-vs-doanh-thu'].nhom === 'tuan', 'tab Chi phí: chú giải 2 chuỗi, giữ cách gom theo tuần');
kiemTra((await trang.locator('.chi-so').innerText()).includes('Chi nhiều hơn thu') || (await trang.locator('.chi-so').innerText()).includes('Thu nhiều hơn chi'), 'tab Chi phí: dải số liệu nói rõ thu hay chi nhiều hơn');
await trang.getByRole('button', { name: 'Bảng', exact: true }).click();
await trang.getByRole('table', { name: 'Chi phí nhập và doanh thu theo kỳ' }).locator('tbody tr').nth(1).waitFor();
kiemTra((await trang.getByRole('table', { name: 'Chi phí nhập và doanh thu theo kỳ' }).innerText()).includes('−'), 'bảng chi phí có chênh lệch âm hiện dấu trừ');
await trang.getByRole('button', { name: 'Biểu đồ', exact: true }).click();
await trang.screenshot({ path: RA + '16-bao-cao-chi-phi.png' });
// gom theo QUÝ (tab Chi phí nhập và doanh thu)
await trang.locator('input[name="bc-nhom"][value="quy"]').check();
await trang.getByRole('button', { name: 'Xem báo cáo' }).click(); await trang.waitForTimeout(450);
kiemTra(bcReq['/bao-cao/chi-phi-vs-doanh-thu'].nhom === 'quy' && await trang.getByRole('heading', { name: /theo quý/ }).count() === 1 && await trang.locator('.bd-chu-giai li').count() === 2, 'tab Chi phí: chọn Quý -> gửi nhom=quy, tiêu đề theo quý, vẫn 2 chuỗi thu/chi');
await trang.getByRole('link', { name: 'Theo nhân viên' }).click();
await kiemTraHaiCot('Nhân viên', 2, 'Phạm Văn Nhân Viên', '10.000.000đ');
kiemTra((await trang.locator('.bc-sp tfoot').innerText()).includes('200.000đ'), 'tab Nhân viên: trung bình mỗi đơn ở Tổng cộng = 10.000.000 / 50 = 200.000đ');
await trang.screenshot({ path: RA + '16c-bao-cao-nhan-vien.png', fullPage: true });
// không có dữ liệu
await trang.getByRole('button', { name: 'Từ ngày – đến ngày' }).click();
await trang.locator('#bc-tu').fill('2000-01-01'); await trang.locator('#bc-den').fill('2000-01-01');
await trang.getByRole('button', { name: 'Xem báo cáo' }).click();
await trang.getByText(/Chưa có hóa đơn đã thanh toán trong khoảng này/).waitFor();
kiemTra(true, 'khoảng không có dữ liệu: hiện thông báo rỗng, không vẽ biểu đồ trống');
// tab Khách hàng (dùng khoảng thời gian chung hiện tại)
await trang.locator('nav[aria-label="Các báo cáo"]').getByRole('link', { name: 'Khách hàng' }).click();
await kiemTraHaiCot('Khách hàng', 2, 'Trần Thị Bích', '590.000đ');
kiemTra(bcReq['/khach-hang/top'].top === '10' && !!bcReq['/khach-hang/top'].tu_ngay && (await trang.locator('.bc-sp tbody').innerText()).includes('0902222222'), 'tab Khách hàng: gọi KH-05 với top 10 + khoảng ngày chung, có số điện thoại');
await trang.screenshot({ path: RA + '16d-bao-cao-khach-hang.png', fullPage: true });
// ---- Hóa đơn (quản lý) ----
await trang.getByRole('link', { name: 'Hóa đơn', exact: true }).click();
await trang.waitForURL('**/hoa-don');
await trang.getByRole('table', { name: 'Danh sách hóa đơn' }).locator('tbody tr').first().waitFor();
const bangHd = trang.getByRole('table', { name: 'Danh sách hóa đơn' });
const [namNay, thangNay] = homNayStr.split('-').map(Number); const quyNay = Math.ceil(thangNay / 3);
kiemTra(hdLoc.tu_ngay === `${namNay}-01-01` && hdLoc.den_ngay === `${namNay}-12-31` && !hdLoc.ngay && hdLoc.trang === '1' && hdLoc.moi_trang === '15', 'Hóa đơn: mặc định NĂM HIỆN HÀNH (tu_ngay 01/01, den_ngay 31/12), phân trang ở máy chủ 15 dòng');
kiemTra(await trang.getByRole('button', { name: 'Năm', exact: true }).getAttribute('aria-pressed') === 'true' && (await trang.locator('.dau-trang').innerText()).includes(`Năm ${namNay}`), 'Hóa đơn: nút Năm đang chọn, tiêu đề ghi "Năm hiện hành"');
kiemTra(await bangHd.locator('tbody tr').count() === 4, 'Hóa đơn: bảng 4 hóa đơn');
// Tìm nâng cao theo tổng tiền (>, <, >=, <=), giữ nguyên khoảng năm hiện hành
{
  const tim = async (tt, tien) => { await trang.locator('#hd-toan-tu').selectOption(tt); await trang.locator('#hd-so-tien').fill(String(tien)); await trang.getByRole('button', { name: 'Tìm', exact: true }).click(); await trang.waitForTimeout(450); };
  kiemTra(await trang.getByRole('button', { name: 'Tìm', exact: true }).isDisabled(), 'Tìm nâng cao: ô số tiền trống thì khóa nút Tìm');
  await tim('gt', 64000);
  kiemTra(hdLoc.toan_tu === 'gt' && hdLoc.so_tien === '64000' && hdLoc.tu_ngay === `${namNay}-01-01` && await bangHd.locator('tbody tr').count() === 1, 'Tìm nâng cao: tổng tiền > 64.000 gửi đúng toan_tu/so_tien kèm năm hiện hành, 1 hóa đơn (không gồm đúng 64.000)');
  await tim('gte', 64000);
  kiemTra(await bangHd.locator('tbody tr').count() === 2, 'Tìm nâng cao: >= 64.000 lấy thêm hóa đơn đúng 64.000 (2 hóa đơn)');
  await tim('lt', 64000);
  kiemTra(await bangHd.locator('tbody tr').count() === 2 && hdLoc.toan_tu === 'lt', 'Tìm nâng cao: < 64.000 chỉ còn 2 hóa đơn nhỏ hơn (không gồm đúng 64.000)');
  await tim('lte', 64000);
  kiemTra(await bangHd.locator('tbody tr').count() === 3, 'Tìm nâng cao: <= 64.000 gồm cả hóa đơn đúng 64.000 (3 hóa đơn)');
  await trang.getByRole('button', { name: /Bỏ lọc tổng tiền/ }).click(); await trang.waitForTimeout(450);
  kiemTra(await trang.getByRole('button', { name: /Bỏ lọc tổng tiền/ }).count() === 0 && await bangHd.locator('tbody tr').count() === 4, 'Tìm nâng cao: bỏ lọc -> nút biến mất, về đủ 4 hóa đơn (dữ liệu có thể lấy từ cache nên không dựa vào request cuối)');
}
// Main-Sub: chưa bấm gì mà chi tiết đã hiện bên phải (tự chọn hóa đơn đầu trang), có cột Mã HĐ, không có nút "Chi tiết"
await trang.getByRole('complementary', { name: 'Chi tiết hóa đơn' }).getByText('Mã hóa đơn: 21').waitFor();
kiemTra((await bangHd.locator('thead').innerText()).includes('Mã hóa đơn') && await bangHd.locator('tbody tr.chon').count() === 1, 'Hóa đơn (Main-Sub): có cột Mã hóa đơn, hóa đơn đầu trang được chọn sẵn, sub form hiện ngay');
kiemTra(await trang.getByRole('button', { name: /chi tiết/i }).count() === 0, 'Hóa đơn (Main-Sub): không có nút Chi tiết');
const chiSoHd = await trang.locator('.chi-so').innerText();
kiemTra(chiSoHd.includes('122.000đ') && chiSoHd.includes('2 hóa đơn'), 'Hóa đơn: doanh thu chỉ cộng hóa đơn đã thanh toán (87.000 + 35.000)');
// Bảng chỉ có 4 cột, đúng thứ tự: Mã hóa đơn, Ngày tạo, Tổng tiền, Trạng thái
kiemTra(JSON.stringify(await bangHd.locator('thead th').allInnerTexts()) === JSON.stringify(['Mã hóa đơn', 'Ngày tạo', 'Tổng tiền', 'Trạng thái']) && (await bangHd.innerText()).includes('07:45') && (await bangHd.innerText()).includes('87.000đ'), 'Hóa đơn: 4 cột đúng thứ tự (Mã hóa đơn, Ngày tạo, Tổng tiền, Trạng thái), ngày tạo có giờ')
// Sub form: thông tin sản phẩm đứng trước thông tin chung; tỷ lệ chiều rộng danh sách : chi tiết = 3 : 2
{ const pn = trang.getByRole('complementary', { name: 'Chi tiết hóa đơn' });
  const viTri = async t => (await pn.innerText()).indexOf(t);
  const [iMon, iTong, iNv, iTt] = [await viTri('Cà phê sữa'), await viTri('Tiền hàng'), await viTri('Nhân viên'), await viTri('Thanh toán')];
  kiemTra(iMon > 0 && iMon < iTong && iTong < iNv && iMon < iTt, 'Hóa đơn (Main-Sub): sub form hiện món trước, rồi tiền, rồi thông tin chung');
  const wc = (await trang.locator('.hai-cot-hd > .chinh').boundingBox()).width, wp = (await pn.boundingBox()).width;
  kiemTra(Math.abs(wc / wp - 1.5) < 0.05, `Hóa đơn (Main-Sub): danh sách : chi tiết = 3 : 2 (đo ${(wc / wp).toFixed(2)})`); };
await trang.getByLabel('Trạng thái').selectOption('huy');
await trang.waitForTimeout(300);
kiemTra(hdLoc.trang_thai === 'huy' && await bangHd.locator('tbody tr').count() === 1, 'Hóa đơn: lọc trạng thái Đã hủy gửi trang_thai=huy');
await trang.getByLabel('Trạng thái').selectOption('');
await trang.getByLabel('Nhân viên').selectOption('4');
await trang.waitForTimeout(300);
kiemTra(hdLoc.ma_nhan_vien === '4' && await bangHd.locator('tbody tr').count() === 1, 'Hóa đơn: lọc nhân viên gửi ma_nhan_vien=4');
await trang.getByLabel('Nhân viên').selectOption('');
await trang.getByLabel('Nhân viên').selectOption('');
// ---- Bộ lọc thời gian: Quý / Tháng / Năm / Từ ngày–đến ngày
const hai = n => String(n).padStart(2, '0');
const cuoiThang = (y, m) => new Date(y, m, 0).getDate();
await trang.getByRole('button', { name: 'Quý', exact: true }).click();
await trang.waitForTimeout(300);
const m1 = (quyNay - 1) * 3 + 1, m3 = m1 + 2;
kiemTra(hdLoc.tu_ngay === `${namNay}-${hai(m1)}-01` && hdLoc.den_ngay === `${namNay}-${hai(m3)}-${hai(cuoiThang(namNay, m3))}` && hdLoc.trang === '1', `Hóa đơn: bấm Quý -> quý hiện hành (Quý ${quyNay}) gửi đúng tu_ngay/den_ngay`);
await trang.getByLabel('Quý', { exact: true }).selectOption(quyNay === 1 ? '2' : '1');
await trang.waitForTimeout(300);
const qd = quyNay === 1 ? 2 : 1;
kiemTra(hdLoc.tu_ngay === `${namNay}-${hai((qd - 1) * 3 + 1)}-01` && hdLoc.den_ngay === `${namNay}-${hai(qd * 3)}-${hai(cuoiThang(namNay, qd * 3))}`, 'Hóa đơn: chọn quý khác gửi đúng khoảng ngày');
await trang.getByRole('button', { name: 'Tháng', exact: true }).click();
await trang.getByLabel('Tháng', { exact: true }).selectOption('2');
await trang.getByLabel('Năm', { exact: true }).selectOption('2024');
await trang.waitForTimeout(300);
kiemTra(hdLoc.tu_ngay === '2024-02-01' && hdLoc.den_ngay === '2024-02-29' && (await trang.locator('.dau-trang').innerText()).includes('Tháng 2/2024'), 'Hóa đơn: Tháng 2 năm 2024 (nhuận) -> 01/02 đến 29/02');
await trang.getByRole('button', { name: 'Năm', exact: true }).click();
await trang.getByLabel('Năm', { exact: true }).selectOption(String(namNay - 1));
await trang.waitForTimeout(300);
kiemTra(hdLoc.tu_ngay === `${namNay - 1}-01-01` && hdLoc.den_ngay === `${namNay - 1}-12-31`, 'Hóa đơn: chọn năm trước gửi cả năm đó');
await trang.getByRole('button', { name: 'Từ ngày – đến ngày' }).click();
await trang.getByLabel('Từ ngày').fill('2026-03-05');
await trang.getByLabel('Đến ngày').fill('2026-03-20');
await trang.waitForTimeout(300);
kiemTra(hdLoc.tu_ngay === '2026-03-05' && hdLoc.den_ngay === '2026-03-20', 'Hóa đơn: Từ ngày – đến ngày gửi đúng hai đầu');
const soYC = hdLoi.length;
await trang.getByLabel('Từ ngày').fill('2026-04-01');
await trang.waitForTimeout(400);
kiemTra((await trang.getByRole('alert').innerText()).includes('Từ ngày không được sau đến ngày') && hdLoi.length === soYC, 'Hóa đơn: từ ngày sau đến ngày thì báo lỗi và KHÔNG gọi API');
// Phân trang ở máy chủ: 18 hóa đơn -> trang 1 có 15, bấm Sau sang trang 2 có 3, tong_hop vẫn tính trên cả 18
await trang.getByLabel('Từ ngày').fill('2000-01-01');
await trang.waitForTimeout(400);
kiemTra(await bangHd.locator('tbody tr').count() === 15 && (await trang.locator('.phan-trang').innerText()).includes('Trang 1 / 2'), 'Hóa đơn: 18 hóa đơn -> trang 1 hiện 15 dòng, "Trang 1 / 2"');
kiemTra((await trang.locator('.chi-so').innerText()).includes('180.000đ') && (await trang.locator('.chi-so').innerText()).includes('18 hóa đơn'), 'Hóa đơn: dải số liệu tính trên TOÀN BỘ 18 hóa đơn (180.000đ), không chỉ trang đang xem');
await trang.getByRole('button', { name: 'Sau' }).click();
await trang.waitForTimeout(300);
kiemTra(hdLoc.trang === '2' && await bangHd.locator('tbody tr').count() === 3, 'Hóa đơn: bấm Sau gửi trang=2, hiện 3 dòng còn lại');
// Quay về mặc định: năm hiện hành
await trang.getByRole('button', { name: 'Năm', exact: true }).click();
await trang.getByLabel('Năm', { exact: true }).selectOption(String(namNay));
await trang.waitForTimeout(300);
// Năm hiện hành đã xem trong TTL nên được dùng lại từ cache (không gửi request mới) -> kiểm theo nội dung hiển thị, không theo request cuối
kiemTra((await trang.locator('.dau-trang').innerText()).includes(`Năm ${namNay}`) && (await trang.locator('.phan-trang').count()) === 1 && (await trang.locator('.phan-trang').innerText()).includes('Trang 1 / 1') && await bangHd.locator('tbody tr').count() === 4, 'Hóa đơn: về lại năm hiện hành, trở về trang 1 (4 hóa đơn)');
await bangHd.locator('tbody tr').first().click();
await trang.getByRole('complementary', { name: 'Chi tiết hóa đơn' }).getByText('Hóa đơn #1').waitFor();
const pnHd = await trang.getByRole('complementary', { name: 'Chi tiết hóa đơn' }).innerText();
// Main-Sub: chi tiết được tự chọn/lấy từ cache nên không còn dựa vào request cuối (hdMo); kiểm theo mã hóa đơn đang hiển thị
kiemTra(pnHd.includes('Mã hóa đơn: 21') && pnHd.includes('2 × Cà phê sữa') && pnHd.includes('Giảm 10% cà phê') && pnHd.includes('ít đường') && pnHd.includes('74.650đ') && pnHd.includes('Hóa đơn từ 80.000đ giảm 5%') && pnHd.includes('−4.350đ') && pnHd.includes('Voucher CHAOBAN') && pnHd.includes('−8.000đ') && pnHd.includes('Tiền mặt'), 'Hóa đơn: panel chi tiết có món, khuyến mãi, ghi chú, tổng tiền, phương thức');
kiemTra(await trang.getByRole('button', { name: 'In hóa đơn' }).count() === 1, 'Hóa đơn: có nút In hóa đơn');
// Main-Sub: bấm bất kỳ ô nào của hàng (kể cả cột Nhân viên) và phím ↑/↓ đều đổi sub form
await bangHd.locator('tbody tr').nth(2).locator('td').nth(3).click();
await trang.getByRole('complementary', { name: 'Chi tiết hóa đơn' }).getByText('Mã hóa đơn: 23').waitFor();
kiemTra(await bangHd.locator('tbody tr.chon').count() === 1 && (await bangHd.locator('tbody tr.chon').innerText()).includes('23'), 'Hóa đơn (Main-Sub): bấm vào một ô bất kỳ của hàng thì sub form đổi sang hóa đơn đó');
await trang.keyboard.press('ArrowUp');
await trang.getByRole('complementary', { name: 'Chi tiết hóa đơn' }).getByText('Mã hóa đơn: 22').waitFor();
await trang.keyboard.press('ArrowDown');
await trang.getByRole('complementary', { name: 'Chi tiết hóa đơn' }).getByText('Mã hóa đơn: 23').waitFor();
kiemTra(true, 'Hóa đơn (Main-Sub): phím ↑/↓ chuyển hóa đơn và đổi sub form');
// Rê chuột (hover) vào hàng nào là sub form hiện hóa đơn đó; rời bảng thì về hóa đơn đã bấm chọn (23)
await bangHd.locator('tbody tr').nth(1).hover();
await trang.getByRole('complementary', { name: 'Chi tiết hóa đơn' }).getByText('Mã hóa đơn: 22').waitFor();
await bangHd.locator('tbody tr').nth(3).hover();
await trang.getByRole('complementary', { name: 'Chi tiết hóa đơn' }).getByText('Mã hóa đơn: 24').waitFor();
kiemTra(await bangHd.locator('tbody tr.chon').count() === 1 && (await bangHd.locator('tbody tr.chon').innerText()).includes('24'), 'Hóa đơn (Main-Sub): rê chuột vào dòng nào cũng hiện chi tiết dòng đó');
await trang.mouse.move(5, 5);
await trang.getByRole('complementary', { name: 'Chi tiết hóa đơn' }).getByText('Mã hóa đơn: 23').waitFor();
kiemTra(true, 'Hóa đơn (Main-Sub): rời bảng thì sub form về hóa đơn đã bấm chọn');
await trang.waitForTimeout(300);
await trang.screenshot({ path: RA + '18-hoa-don.png' });
await trang.setViewportSize({ width: 390, height: 900 });
await trang.waitForTimeout(400);
await trang.screenshot({ path: RA + '19-hoa-don-di-dong.png', fullPage: true });
kiemTra(await trang.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'điện thoại: trang Hóa đơn không bị cuộn ngang');
await trang.setViewportSize({ width: 1360, height: 900 });
await trang.getByRole('link', { name: 'Báo cáo', exact: true }).click();
await trang.waitForURL('**/bao-cao**');

await trang.setViewportSize({ width: 390, height: 900 });
await trang.getByRole('link', { name: 'Doanh thu', exact: true }).click();
await trang.getByRole('button', { name: 'Từ ngày – đến ngày' }).click();
await trang.locator('#bc-tu').fill(homNayStr.slice(0, 8) + '01'); await trang.locator('#bc-den').fill(homNayStr);
await trang.getByRole('button', { name: 'Xem báo cáo' }).click();
await trang.locator('.bd-khung svg').waitFor();
await trang.waitForTimeout(400);
await trang.screenshot({ path: RA + '17-bao-cao-di-dong.png', fullPage: true });
kiemTra(await trang.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'điện thoại: trang Báo cáo không bị cuộn ngang');
await trang.setViewportSize({ width: 1360, height: 900 });
await trang.getByRole('link', { name: 'Sản phẩm', exact: true }).first().click();
await trang.setViewportSize({ width: 390, height: 800 });
await trang.waitForTimeout(500); // chờ hiệu ứng trượt của menu
await trang.screenshot({ path: RA + '3-di-dong.png' });
kiemTra(loiConsole.length === 0, `không có lỗi console (${loiConsole.join(' | ')})`);
await trinhDuyet.close();

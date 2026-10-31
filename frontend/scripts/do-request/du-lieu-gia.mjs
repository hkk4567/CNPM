// Backend giả cho bộ đo request: chặn mọi gọi /api bằng dữ liệu nhỏ có lọc/phân trang giống backend thật.
// Mục đích: đếm số request frontend gửi đi (mỗi request GET = 1 lần chạm backend rồi xuống MySQL), KHÔNG cần MySQL/backend.
// Tìm kiếm không phân biệt dấu/hoa thường (mô phỏng collation của MySQL mà backend đang dựa vào).
export const chuanHoa = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/đ/g, 'd');   // giống backend thật (utils/tim-kiem.js đổi đ -> d); hạ chữ thường TRƯỚC khi đổi (Đ hoa)

const nguoi = { ma_tai_khoan: 1, ma_nhan_vien: 2, ho_ten: 'Trần Thị Quản Lý', quyen_truy_cap: 'quan_ly' };

const danhMuc = [['Cà phê', 3, 1], ['Trà', 2, 2], ['Sinh tố', 1, 3], ['Bánh', 2, 4]]
  .map(([t, n, m]) => ({ ma_danh_muc: m, ten_danh_muc: t, so_san_pham: n }));
const sanPham = [
  [1, 1, 'Cà phê', 'Cà phê đen', 25000, 'con_ban'], [2, 1, 'Cà phê', 'Cà phê sữa', 29000, 'con_ban'],
  [3, 1, 'Cà phê', 'Bạc xỉu', 32000, 'con_ban'], [4, 2, 'Trà', 'Trà đào cam sả', 39000, 'con_ban'],
  [5, 2, 'Trà', 'Trà sữa trân châu', 35000, 'con_ban'], [6, 3, 'Sinh tố', 'Sinh tố bơ', 42000, 'con_ban'],
  [7, 4, 'Bánh', 'Bánh tiramisu', 45000, 'con_ban'], [8, 4, 'Bánh', 'Croissant', 30000, 'ngung_ban'],
].map(([ma, dm, tdm, ten, gia, tt]) => ({ ma_san_pham: ma, ma_danh_muc: dm, ten_danh_muc: tdm, ten_san_pham: ten, gia_ban: `${gia}.00`, trang_thai: tt }));
const nguyenLieu = [
  [1, 'Trân châu', 'g', 800, 1000], [2, 'Trà đen', 'g', 2000, 500], [3, 'Sữa đặc', 'g', 4000, 1000], [4, 'Cà phê bột', 'g', 5000, 1000],
  [5, 'Đường', 'g', 6000, 1500], [6, 'Sữa tươi', 'ml', 8000, 2000], [7, 'Cà phê hạt', 'g', 3000, 800], [8, 'Bột kem béo', 'g', 900, 900],
  [9, 'Trà xanh', 'g', 1500, 500], [10, 'Đào ngâm', 'g', 2500, 600], [11, 'Cam tươi', 'g', 700, 800], [12, 'Cacao', 'g', 1800, 400],
].map(([m, t, d, ton, min]) => ({ ma_nguyen_lieu: m, ten_nguyen_lieu: t, don_vi_tinh: d, so_luong_ton: ton.toFixed(3), muc_ton_toi_thieu: min.toFixed(3), sap_het: ton <= min }));
// Công thức: mã sản phẩm -> [[mã nguyên liệu, định lượng]]; sản phẩm 3, 5 và 8 chưa có công thức. Có trạng thái: PUT đổi được.
const congThuc = { 1: [[4, 18]], 2: [[4, 18], [3, 20]], 4: [[2, 10], [10, 80], [11, 30]], 6: [[6, 100]], 7: [[3, 40], [12, 5]] };
const dongCongThuc = ma => (congThuc[ma] ?? []).map(([n, dl]) => { const x = nguyenLieu.find(k => k.ma_nguyen_lieu === n); return { ma_nguyen_lieu: n, ten_nguyen_lieu: x.ten_nguyen_lieu, don_vi_tinh: x.don_vi_tinh, dinh_luong: dl.toFixed(3) }; });
const ncc = [
  { ma_ncc: 1, ten_ncc: 'Đại lý Sữa và Nguyên liệu Sài Gòn', so_dien_thoai: '0901234567', dia_chi: 'Quận 5' },
  { ma_ncc: 2, ten_ncc: 'Công ty Cà phê Tây Nguyên', so_dien_thoai: null, dia_chi: null },
  { ma_ncc: 3, ten_ncc: 'Cửa hàng Trà Thái Nguyên', so_dien_thoai: '0903334444', dia_chi: 'Quận 10' },
];
const nhanVien = [
  { ma_nhan_vien: 1, ho_ten: 'Lê Quản Trị', chuc_vu: 'Chủ quán', so_dien_thoai: '0900000001', trang_thai: 'dang_lam', ma_tai_khoan: 1, ten_dang_nhap: 'admin', quyen_truy_cap: 'admin' },
  { ma_nhan_vien: 2, ho_ten: 'Trần Thị Quản Lý', chuc_vu: 'Quản lý', so_dien_thoai: '0900000002', trang_thai: 'dang_lam', ma_tai_khoan: 2, ten_dang_nhap: 'quanly', quyen_truy_cap: 'quan_ly' },
  { ma_nhan_vien: 3, ho_ten: 'Phạm Văn Nhân Viên', chuc_vu: 'Pha chế', so_dien_thoai: null, trang_thai: 'dang_lam', ma_tai_khoan: 3, ten_dang_nhap: 'nhanvien', quyen_truy_cap: 'nhan_vien' },
  { ma_nhan_vien: 4, ho_ten: 'Đỗ Thị Thu Ngân', chuc_vu: 'Thu ngân', so_dien_thoai: '0900000004', trang_thai: 'dang_lam', ma_tai_khoan: null, ten_dang_nhap: null, quyen_truy_cap: null },
];
const ca = [
  { ma_ca: 1, ten_ca: 'Ca sáng', thoi_gian_bat_dau: '06:00:00', thoi_gian_ket_thuc: '12:00:00', so_phan_cong: 4 },
  { ma_ca: 2, ten_ca: 'Ca chiều', thoi_gian_bat_dau: '12:00:00', thoi_gian_ket_thuc: '18:00:00', so_phan_cong: 0 },
];
const ngayTu = n => new Date(Date.now() + n * 864e5).toISOString();
const khuyenMai = [
  { ma_khuyen_mai: 2, ten_khuyen_mai: 'Giảm 5.000đ trà sữa', loai_giam: 'so_tien', gia_tri_giam: '5000.00', ngay_bat_dau: ngayTu(-1), ngay_ket_thuc: ngayTu(30), trang_thai: 'dang_chay', so_san_pham: 1, so_luot_dung: '4' },
  { ma_khuyen_mai: 1, ten_khuyen_mai: 'Giảm 10% cà phê', loai_giam: 'phan_tram', gia_tri_giam: '10.00', ngay_bat_dau: ngayTu(-1), ngay_ket_thuc: ngayTu(30), trang_thai: 'dang_chay', so_san_pham: 3, so_luot_dung: '12' },
];
const phieuNhap = [{ ma_phieu_nhap: 4, ma_ncc: 1, ten_ncc: ncc[0].ten_ncc, ma_nhan_vien: 2, ten_nhan_vien: 'Trần Thị Quản Lý', ngay_nhap: '2026-10-10T08:30:00.000Z', tong_tien_nhap: '2250000.00', so_dong: 2 }];

const khachHang = [
  { ma_khach_hang: 1, ten_khach_hang: 'Nguyễn Văn An', so_dien_thoai: '0911000001', diem_tich_luy: 12 },
  { ma_khach_hang: 2, ten_khach_hang: 'Lê Thị Bình', so_dien_thoai: '0911000002', diem_tich_luy: 3 },
];
const hoaDon = [
  { ma_hoa_don: 11, so_thu_tu: 1, thoi_gian_tao: new Date().toISOString(), ma_nhan_vien: 2, ten_nhan_vien: 'Trần Thị Quản Lý', ten_khach_hang: null, trang_thai: 'da_thanh_toan', phuong_thuc_thanh_toan: 'tien_mat', tong_tien: '54000.00' },
  { ma_hoa_don: 12, so_thu_tu: 2, thoi_gian_tao: new Date().toISOString(), ma_nhan_vien: 3, ten_nhan_vien: 'Phạm Văn Nhân Viên', ten_khach_hang: 'Nguyễn Văn An', trang_thai: 'huy', phuong_thuc_thanh_toan: null, tong_tien: '29000.00' },
  { ma_hoa_don: 13, so_thu_tu: 3, thoi_gian_tao: new Date().toISOString(), ma_nhan_vien: 2, ten_nhan_vien: 'Trần Thị Quản Lý', ten_khach_hang: null, trang_thai: 'dang_pha_che', phuong_thuc_thanh_toan: null, tong_tien: '35000.00' },
];

const json = (route, body, status = 200, headers = {}) => route.fulfill({ status, contentType: 'application/json', headers, body: JSON.stringify(body) });

// Mô phỏng bộ đếm phiên bản của backend thật (backend/src/utils/phien-ban.js): mỗi lần ghi thành công tăng bộ đếm của nhóm, header X-Phien-Ban cho client vừa ghi.
const MAY_CHU = 'mock1';
const bo = { 'hoa-don': 0, kho: 0, 'san-pham': 0, 'nhan-su': 0, 'khuyen-mai': 0, 'khach-hang': 0 };
const tang = nhom => { const n = ++bo[nhom]; return { 'x-phien-ban': `${MAY_CHU};${nhom};${n}` }; };
const phanTrang = (ds, q) => {
  const moi = Math.min(100, Number(q.get('moi_trang') || 50));   // backend thật giới hạn 100 dòng/trang (layPhanTrang)
   const trang = Number(q.get('trang') || 1);
  return { ok: true, data: ds.slice((trang - 1) * moi, trang * moi), tong_so_ban_ghi: ds.length, trang, moi_trang: moi };
};
const khop = (tuKhoa, ...truong) => { const k = chuanHoa(tuKhoa); return !k || truong.some(t => chuanHoa(t).includes(k)); };

// Cài bộ chặn /api. doTre = ms trễ mỗi phản hồi (mô phỏng mạng). Trả về mảng `chuaGiaLap` ghi các đường dẫn chưa có.
export async function caiBackendGia(trang, { doTre = 40, nguyenLieuLon = 0, khongPhienBan = false, congThucQuaLon = false } = {}) {   // congThucQuaLon: backend báo bảng công thức quá lớn (da_du = false)
  // khongPhienBan: giả lập backend CŨ (không có phien_ban)
  // nguyenLieuLon = N: thêm dòng tổng hợp cho đủ N nguyên liệu (kiểm tra chế độ quay về tìm ở máy chủ khi bảng quá lớn)
  while (nguyenLieu.length < nguyenLieuLon) { const m = nguyenLieu.length + 1; nguyenLieu.push({ ma_nguyen_lieu: m, ten_nguyen_lieu: `Nguyên liệu mẫu ${m}`, don_vi_tinh: 'g', so_luong_ton: (5000).toFixed(3), muc_ton_toi_thieu: (100).toFixed(3), sap_het: false }); }
  const chuaGiaLap = [];
  await trang.route('**/api/**', async route => {
    const u = new URL(route.request().url());
    const p = u.pathname.replace(/^.*\/api/, ''); const pt = route.request().method(); const q = u.searchParams;
    if (doTre) await new Promise(r => setTimeout(r, doTre));
    if (pt === 'GET' && p === '/__test/ghi-tu-may-khac') {            // giả lập người khác (app mobile) ghi: thêm hóa đơn, tăng bộ đếm, KHÔNG có header cho client này
      bo['hoa-don']++;
      hoaDon.push({ ma_hoa_don: 20 + hoaDon.length, so_thu_tu: hoaDon.length + 1, thoi_gian_tao: new Date().toISOString(), ma_nhan_vien: 2, ten_nhan_vien: 'Trần Thị Quản Lý', ten_khach_hang: null, trang_thai: 'da_thanh_toan', phuong_thuc_thanh_toan: 'tien_mat', tong_tien: '10000.00' });
      return json(route, { ok: true, data: {} });
    }
    if (pt === 'PUT' && /^\/kho\/cong-thuc\/\d+$/.test(p)) {          // có trạng thái: GET công thức sau đó thấy bản mới
      const ma = Number(p.split('/').pop()); const b = JSON.parse(route.request().postData() || '{}');
      if (b.nguyen_lieu.length) congThuc[ma] = b.nguyen_lieu.map(d => [d.ma_nguyen_lieu, d.dinh_luong]); else delete congThuc[ma];
      return json(route, { ok: true, data: { ma_san_pham: ma, nguyen_lieu: dongCongThuc(ma) } }, 200, tang('kho'));
    }
    if (pt === 'POST' && p === '/auth/dang-nhap') return json(route, { ok: true, data: { token: 't', nguoi_dung: nguoi } });
    if (pt === 'POST' && p === '/kho/nguyen-lieu') {                // có trạng thái: thấy ngay ở GET nguyên liệu / tồn kho
      const b = JSON.parse(route.request().postData() || '{}'); const min = Number(b.muc_ton_toi_thieu ?? 0);
      const moi = { ma_nguyen_lieu: nguyenLieu.length + 1, ten_nguyen_lieu: b.ten_nguyen_lieu, don_vi_tinh: b.don_vi_tinh, so_luong_ton: (0).toFixed(3), muc_ton_toi_thieu: min.toFixed(3), sap_het: 0 <= min };
      nguyenLieu.push(moi);
      return json(route, { ok: true, data: moi }, 201, tang('kho'));
    }
    if (pt === 'POST' && p === '/nhan-su/ca-lam-viec') {            // có trạng thái: GET sau đó thấy ca mới (để test làm mới sau khi ghi)
      const b = JSON.parse(route.request().postData() || '{}');
      const moi = { ma_ca: ca.length + 1, ten_ca: b.ten_ca, thoi_gian_bat_dau: `${b.thoi_gian_bat_dau}:00`, thoi_gian_ket_thuc: `${b.thoi_gian_ket_thuc}:00`, so_phan_cong: 0 };
      ca.push(moi);
      return json(route, { ok: true, data: moi }, 201, tang('nhan-su'));
    }
    if (pt === 'POST' && p === '/khach-hang') {                      // có trạng thái: GET tìm khách sau đó thấy khách mới
      const b = JSON.parse(route.request().postData() || '{}');
      const moi = { ma_khach_hang: khachHang.length + 1, ten_khach_hang: b.ten_khach_hang, so_dien_thoai: b.so_dien_thoai, diem_tich_luy: 0 };
      khachHang.push(moi);
      return json(route, { ok: true, data: moi }, 201, tang('khach-hang'));
    }
    if (pt === 'GET') {
      if (p === '/kho/cong-thuc') return json(route, { ok: true, data: congThucQuaLon ? { da_du: false, cong_thuc: [] } : { da_du: true, cong_thuc: Object.keys(congThuc).map(Number).sort((a, b) => a - b).map(ma => ({ ma_san_pham: ma, nguyen_lieu: dongCongThuc(ma).map(({ ma_nguyen_lieu, ten_nguyen_lieu, don_vi_tinh, dinh_luong }) => ({ ma_nguyen_lieu, ten_nguyen_lieu, don_vi_tinh, dinh_luong })) })) } });
      if (/^\/kho\/cong-thuc\/\d+$/.test(p)) { const ma = Number(p.split('/').pop()); const sp = sanPham.find(s => s.ma_san_pham === ma); return json(route, { ok: true, data: { ma_san_pham: ma, ten_san_pham: sp.ten_san_pham, nguyen_lieu: dongCongThuc(ma) } }); }
      if (p === '/auth/toi') return json(route, { ok: true, data: nguoi });
      if (p === '/he-thong/trang-an') return json(route, { ok: true, data: { trang_an: {}, ...(khongPhienBan ? {} : { phien_ban: { may_chu: MAY_CHU, nhom: { ...bo } } }) } });
      if (p === '/danh-muc') return json(route, { ok: true, data: danhMuc });
      if (p === '/san-pham/menu') return json(route, { ok: true, data: sanPham.filter(s => s.trang_thai === 'con_ban').map(s => ({ ...s, so_ly_toi_da: 100, khuyen_mai: [] })) });
      if (p === '/san-pham') return json(route, phanTrang(sanPham.filter(s => khop(q.get('tu_khoa'), s.ten_san_pham) && (!q.get('ma_danh_muc') || String(s.ma_danh_muc) === q.get('ma_danh_muc')) && (!q.get('trang_thai') || s.trang_thai === q.get('trang_thai'))), q));
      if (p === '/kho/nguyen-lieu') return json(route, phanTrang(nguyenLieu.filter(n => khop(q.get('tu_khoa'), n.ten_nguyen_lieu)), q));
      if (p === '/kho/nha-cung-cap') return json(route, phanTrang(ncc.filter(n => khop(q.get('tu_khoa'), n.ten_ncc, n.so_dien_thoai)), q));
      if (p === '/kho/ton-kho') return json(route, { ok: true, data: nguyenLieu.filter(n => khop(q.get('tu_khoa'), n.ten_nguyen_lieu) && (q.get('chi_sap_het') !== 'true' || n.sap_het)) });
      if (p === '/kho/phieu-nhap') return json(route, { ...phanTrang(phieuNhap, q), tong_tien_nhap: '2250000.00' });
      if (p === '/khuyen-mai') return json(route, phanTrang(khuyenMai, q));
      if (p === '/nhan-su') return json(route, phanTrang(nhanVien.filter(n => khop(q.get('tu_khoa'), n.ho_ten, n.so_dien_thoai, n.ten_dang_nhap) && (!q.get('trang_thai') || n.trang_thai === q.get('trang_thai')) && (!q.get('quyen_truy_cap') || n.quyen_truy_cap === q.get('quyen_truy_cap'))), q));
      if (p === '/hoa-don') return json(route, phanTrang(hoaDon.filter(h => (!q.get('trang_thai') || h.trang_thai === q.get('trang_thai')) && (!q.get('ma_nhan_vien') || String(h.ma_nhan_vien) === q.get('ma_nhan_vien'))), q));
      if (p.startsWith('/bao-cao/')) {                                 // báo cáo: dữ liệu nhỏ cố định, chỉ để đếm request
        const ky = (q.get('tu_ngay') || '2026-10-01').slice(0, 10);
        const bang = { 'doanh-thu': [{ ky, so_don: 3, doanh_thu: 100000 }], 'chi-phi-vs-doanh-thu': [{ ky, doanh_thu: 100000, chi_phi_nhap: 40000, chenh_lech: 60000 }],
          'san-pham-ban-chay': [{ ma_san_pham: 1, ten_san_pham: 'Cà phê đen', so_luong: 5, doanh_thu: 125000 }],
          'doanh-thu-theo-danh-muc': [{ ma_danh_muc: 1, ten_danh_muc: 'Cà phê', doanh_thu: 125000, ty_le: 100 }],
          'phuong-thuc-thanh-toan': [{ phuong_thuc: 'tien_mat', so_don: 3, tong_tien: 100000 }],
          'doanh-thu-theo-nhan-vien': [{ ma_nhan_vien: 2, ho_ten: 'Trần Thị Quản Lý', so_don: 3, doanh_thu: 100000 }] };
        const d = bang[p.replace('/bao-cao/', '')];
        if (d) return json(route, { ok: true, data: d });
      }
      let m;
      if ((m = p.match(/^\/hoa-don\/(\d+)$/))) return json(route, { ok: true, data: { ...hoaDon.find(h => h.ma_hoa_don === Number(m[1])), chi_tiet: [] } });
      if ((m = p.match(/^\/kho\/phieu-nhap\/(\d+)$/))) return json(route, { ok: true, data: { ...phieuNhap[0], chi_tiet: [] } });
      if (p.match(/^\/khuyen-mai\/\d+\/bao-cao$/)) return json(route, { ok: true, data: { so_hoa_don: 9, so_luong_ban: 12, tong_tien_giam: 34800, doanh_thu_sau_giam: 313200 } });
      if ((m = p.match(/^\/khuyen-mai\/(\d+)$/))) return json(route, { ok: true, data: { ...khuyenMai.find(k => k.ma_khuyen_mai === Number(m[1])), san_pham: [] } });
      if (p === '/khach-hang') return json(route, { ok: true, data: khachHang.filter(k => khop(q.get('tu_khoa'), k.ten_khach_hang, k.so_dien_thoai)).slice(0, 20) });
      if (p === '/khach-hang/top') return json(route, { ok: true, data: [] });
      if ((m = p.match(/^\/khach-hang\/(\d+)\/lich-su$/))) return json(route, { ...phanTrang([], q), khach_hang: khachHang[0], tong_chi_tieu: '0.00', so_don: 0 });
      if (p === '/nhan-su/ca-lam-viec') return json(route, { ok: true, data: ca });
      if (p === '/nhan-su/lich-tuan') { const t = q.get('tu_ngay'); return json(route, { ok: true, tu_ngay: t, den_ngay: t, data: [], tong_so_ban_ghi: 0, trang: 1, moi_trang: 200 }); }
    }
    chuaGiaLap.push(`${pt} ${p}`);
    return json(route, { ok: false, loi: 'KHONG_TIM_THAY', thong_bao: `chưa giả lập ${pt} ${p}` }, 404);
  });
  return chuaGiaLap;
}
export const nguoiGia = nguoi;

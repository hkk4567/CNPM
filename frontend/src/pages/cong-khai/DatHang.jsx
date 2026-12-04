// Trang khách "Brewvie" – trang mặc định (/): xem menu tự do; thêm giỏ, đặt hàng, dùng voucher cần đăng nhập khách.
// Hero dựng đúng bố cục hình thiết kế 735x550 (xem dat-hang.css). Dữ liệu menu/giá lấy từ CSDL qua /api/cong-khai.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { urlAnh, dangKyKhiHetPhienKhach, datHang, layMenuCongKhai, layToi, tokenKhach, xemTruoc } from '../../api/cong-khai.api.js';
import KhachAuthModal from './KhachAuthModal.jsx';
import { PhanTrang } from './chung.jsx';
import './dat-hang.css';

const ANH = n => `/brewvie/${n}.webp`;
const MOI_TRANG_MENU = 8;                                // số món mỗi trang ở mục Thực đơn (lưới 4 cột x 2 hàng trên máy tính)
const soTien = n => new Intl.NumberFormat('vi-VN').format(Math.round(n));
const tien = n => `${soTien(n)}₫`;                       // dạng chuỗi (aria-label, văn bản)
// Hiển thị: số bằng font hiện tại, ký hiệu ₫ luôn bằng Montserrat (Cormorant không có glyph ₫ nên trình duyệt sẽ tự thay font xấu)
const Tien = ({ v }) => <>{soTien(v)}<i className="vnd">₫</i></>;
// cỡ chữ tự thu nhỏ khi tên dài để không đè sang phần tử bên cạnh (rong: bề rộng cho phép, he: độ rộng ký tự theo em)
const coChu = (ten, toiDa, rong, he) => Math.min(toiDa, rong / (Math.max(String(ten).length, 1) * he));
const khongDau = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().trim();
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// 5 ly nổi bật đúng vị trí trong hình thiết kế. box = [trái, trên, rộng, cao] của ảnh; nhan = [tâm x, y tên]; gia = y của giá.
// tim = tên sản phẩm (không dấu) được ghép với menu thật; không có trong menu thì ô đó được ẩn.
const LY = [
  { key: 'mocha', tim: ['mocha'], anh: 'cup-mocha', box: [78, 298, 86, 96], x: 112, yTen: 399, yGia: 418,
    mota: ['Espresso đậm đà hòa cùng', 'sô cô la, sữa nóng và', 'lớp kem béo mịn.'] },
  { key: 'cappuccino', tim: ['cappuccino'], anh: 'cup-cappuccino', box: [190, 350, 94, 80], x: 236, yTen: 436, yGia: 455,
    mota: ['Espresso, sữa nóng và lớp', 'bọt sữa dày mịn, rắc', 'thêm một chút ca cao.'] },
  { key: 'latte', tim: ['latte'], anh: 'cup-latte', box: [314, 364, 90, 70], x: 360, yTen: 440, yGia: 460,
    mota: ['Espresso êm dịu quyện sữa', 'nóng mềm mượt, hoàn thiện', 'bằng nghệ thuật latte art.'] },
  { key: 'espresso', tim: ['espresso', 'ca phe den'], anh: 'cup-espresso', box: [464, 346, 82, 74], x: 502, yTen: 433, yGia: 453,
    mota: ['Một shot espresso đậm, xay', 'tươi, phủ lớp crema', 'vàng óng.'] },
  { key: 'coldbrew', tim: ['cold brew'], anh: 'cup-coldbrew', box: [592, 312, 66, 80], x: 631, yTen: 400, yGia: 418,
    mota: ['Ủ lạnh chậm, dùng cùng đá,', 'vị êm, ít chua và', 'hậu vị mượt.'] },
];
// [nhãn, tâm x, mã mục, đường dẫn trang khác (nếu có)]
const NAV = [['Trang chủ', 231, 'top'], ['Thực đơn', 289, 'menu'], ['Sản phẩm', 344, 'san-pham', '/san-pham'], ['Câu chuyện', 404, 'story'], ['Ưu đãi', 459, 'rewards'], ['Liên hệ', 508, 'contact']];

// ảnh cho thẻ menu (khớp theo tên); không khớp thì dùng biểu tượng theo nhóm
function anhChoSanPham(sp) {
  const t = khongDau(sp.ten_san_pham);
  if (t.includes('mocha')) return 'cup-mocha';
  if (t.includes('cappuccino') || t === 'ca phe sua') return 'cup-cappuccino';
  if (t.includes('latte') && !t.includes('matcha')) return 'cup-latte';
  if (t.includes('bac xiu')) return 'cup-latte';
  if (t.includes('espresso') || t === 'ca phe den' || t.includes('americano')) return 'cup-espresso';
  if (t.includes('cold brew')) return 'cup-coldbrew';
  return null;
}

// ---------------- biểu tượng ----------------
const I = {
  cup: <svg viewBox="0 0 24 28" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 12.5h13.5v5a5.6 5.6 0 0 1-5.6 5.6h-2.3a5.6 5.6 0 0 1-5.6-5.6v-5z" /><path d="M18 14h1.4a2.3 2.3 0 0 1 0 4.6H17.6" /><path d="M2.5 26h19" /><path d="M8.5 3c-1.4 1.7 1.4 2.8 0 4.7M13 3c-1.4 1.7 1.4 2.8 0 4.7" /></svg>,
  search: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>,
  bag: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M5.5 8h13l-1 12h-11z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></svg>,
  plus: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>,
  minus: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M5 12h14" /></svg>,
  x: <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>,
  tick: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>,
  tea: <svg className="bw-ico" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 24h34v10a14 14 0 0 1-14 14h-6A14 14 0 0 1 12 34z" /><path d="M46 28h4a6 6 0 0 1 0 12h-5" /><path d="M8 54h42" /><path d="M24 8c-3 4 3 6 0 10M34 8c-3 4 3 6 0 10" /></svg>,
  glass: <svg className="bw-ico" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 10h32l-4 44a4 4 0 0 1-4 3H24a4 4 0 0 1-4-3z" /><path d="M18 24h28" /><path d="M36 6l6-2" /><circle cx="30" cy="38" r="3" /><circle cx="38" cy="44" r="2.4" /></svg>,
  cake: <svg className="bw-ico" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 34h44v18H10z" /><path d="M10 34c4 0 4 5 8 5s4-5 8 5M26 39c4 0 4-5 8-5s4 5 8 5 4-5 8-5" /><path d="M32 22v8M32 14c-2 2-2 4 0 5 2-1 2-3 0-5z" /></svg>,
  coffee: <svg className="bw-ico" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 26h34v10a14 14 0 0 1-14 14h-6A14 14 0 0 1 12 36z" /><path d="M46 30h4a6 6 0 0 1 0 12h-5" /><path d="M8 56h42" /></svg>,
};
function bieuTuongNhom(ten) {
  const t = khongDau(ten);
  if (/tra/.test(t)) return I.tea;
  if (/nuoc ep|sinh to|da xay|ep/.test(t)) return I.glass;
  if (/an nhe|banh|do an/.test(t)) return I.cake;
  return I.coffee;
}

// Mô tả thật của món (cột mo_ta) chia tối đa 3 dòng ~30 ký tự cho khối "Current Pick"; dài hơn thì cắt và thêm "…"
function chiaDong(text, soDong = 3, rong = 30) {
  const tu = String(text).trim().split(/\s+/);
  const dong = [''];
  for (const t of tu) {
    const cuoi = dong.length - 1;
    if (!dong[cuoi]) dong[cuoi] = t;
    else if ((dong[cuoi] + ' ' + t).length <= rong) dong[cuoi] += ' ' + t;
    else if (dong.length < soDong) dong.push(t);
    else { dong[cuoi] = dong[cuoi].replace(/[\s,.;:]+$/, '') + '…'; break; }
  }
  return dong;
}
const ANH_MAT_DINH = ANH('cup-hero');
const MOTA_CHUNG = ['Pha theo từng đơn từ nguyên', 'liệu tươi, đúng vị bạn thích', 'và sẵn sàng nhận tại quầy.'];
const laAnhTai = u => /\/uploads\//.test(u || '');       // ảnh chụp do quản lý tải lên (khung chữ nhật), khác ảnh ly cắt nền của Brewvie
function luuTam(khoa, giaTri) { try { sessionStorage.setItem(khoa, JSON.stringify(giaTri)); } catch { /* bỏ qua */ } }
function docTam(khoa, macDinh) { try { const v = sessionStorage.getItem(khoa); return v ? JSON.parse(v) : macDinh; } catch { return macDinh; } }

export default function DatHang() {
  const [menu, setMenu] = useState([]);
  const [dangTai, setDangTai] = useState(true);
  const [loiMenu, setLoiMenu] = useState('');
  const [gio, setGio] = useState(() => docTam('bw_gio', {}));         // { ma_san_pham: so_luong }
  const [ghiChu, setGhiChu] = useState(() => docTam('bw_gio_ghichu', {}));   // { ma_san_pham: "ghi chú" } (chung khóa với gio.js)
  const [chon, setChon] = useState(null);                              // key ly đang "Current Pick"
  const [daTuongTac, setDaTuongTac] = useState(false);
  const [doiAnh, setDoiAnh] = useState({ cur: ANH_MAT_DINH, truoc: null, lan: 0 });
  const [lech, setLech] = useState(0);                              // desktop: cửa sổ 5 ô trượt qua toàn bộ sản phẩm
  const [tab, setTab] = useState('Tất cả');
  const [trangMenu, setTrangMenu] = useState(1);                   // trang hiện tại của mục Thực đơn
  const [q, setQ] = useState('');
  const [moTim, setMoTim] = useState(false);
  const [moGio, setMoGio] = useState(false);
  const [dongGio, setDongGio] = useState(false);
  const [khach, setKhach] = useState(null);                         // khách đang đăng nhập (null = chưa)
  const [auth, setAuth] = useState(null);                           // { cheDo, nhac } khi hộp thoại mở
  const [moMenuKhach, setMoMenuKhach] = useState(false);
  const [maNhap, setMaNhap] = useState('');
  const [maApDung, setMaApDung] = useState('');
  const [uuDai, setUuDai] = useState(null);                         // kết quả xem trước từ máy chủ
  const [loiVoucher, setLoiVoucher] = useState('');
  const [dangGui, setDangGui] = useState(false);
  const [loiGui, setLoiGui] = useState('');
  const [ketQua, setKetQua] = useState(null);
  const [cuon, setCuon] = useState(false);
  const [muc, setMuc] = useState('top');
  const heroRef = useRef(null);
  const fabRef = useRef(null);

  // ---------- nạp font + nền trang ----------
  useEffect(() => {
    const id = 'bw-fonts';
    if (!document.getElementById(id)) {
      const l = document.createElement('link');
      l.id = id; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Montserrat:wght@400;500;600;700&display=swap';
      document.head.appendChild(l);
    }
    document.body.classList.add('bw-body');
    const tieuDe = document.title; document.title = 'Brewvie – Dành cho người yêu cà phê';
    return () => { document.body.classList.remove('bw-body'); document.title = tieuDe; };
  }, []);

  // ---------- nạp menu ----------
  const taiMenu = useCallback(async () => {
    try { setMenu(await layMenuCongKhai()); setLoiMenu(''); }
    catch (e) { setLoiMenu(e.message || 'Không tải được menu'); }
    finally { setDangTai(false); }
  }, []);
  useEffect(() => { taiMenu(); }, [taiMenu]);
  useEffect(() => { luuTam('bw_gio', gio); }, [gio]);
  useEffect(() => { luuTam('bw_gio_ghichu', ghiChu); }, [ghiChu]);
  // món rời giỏ thì bỏ ghi chú của nó (thêm lại món đó sau này không dính ghi chú cũ)
  useEffect(() => { setGhiChu(g => (Object.keys(g).every(ma => gio[ma]) ? g : Object.fromEntries(Object.entries(g).filter(([ma]) => gio[ma])))); }, [gio]);
  // Từ trang Sản phẩm / Chi tiết bấm biểu tượng giỏ -> về đây với ?gio=1: mở ngăn kéo giỏ một lần rồi bỏ tham số khỏi địa chỉ
  const yeuCauMoGio = useRef(new URLSearchParams(window.location.search).get('gio') === '1');
  useEffect(() => {
    if (!yeuCauMoGio.current) return;
    yeuCauMoGio.current = false;
    window.history.replaceState(null, '', window.location.pathname);
    if (Object.keys(docTam('bw_gio', {})).length) setMoGio(true);
  }, []);

  // ---------- phiên khách ----------
  useEffect(() => {
    dangKyKhiHetPhienKhach(() => { setKhach(null); setUuDai(null); setMaApDung(''); setAuth({ cheDo: 'dang-nhap', nhac: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' }); });
    if (tokenKhach.lay()) layToi().then(setKhach).catch(() => { /* 401 đã được xử lý trong api */ });
    return () => dangKyKhiHetPhienKhach(null);
  }, []);
  const dangXuat = () => { tokenKhach.xoa(); setKhach(null); setMoMenuKhach(false); setUuDai(null); setMaApDung(''); setMaNhap(''); setMoGio(false); };
  const moDangNhap = nhac => setAuth({ cheDo: 'dang-nhap', nhac });

  const theoMa = useMemo(() => new Map(menu.map(s => [s.ma_san_pham, s])), [menu]);
  // Sản phẩm nổi bật = MỌI món còn hàng (tối đa 15); món có ảnh tải lên xếp trước, rồi món có ảnh Brewvie, còn lại giữ thứ tự menu.
  // Ảnh: ảnh quản lý tải lên > ảnh ly Brewvie ghép theo tên > ảnh mặc định.
  const tatCa = useMemo(() => {
    const diem = sp => (sp.hinh_anh ? 2 : 0) + (anhChoSanPham(sp) ? 1 : 0);
    return menu.filter(sp => sp.con_hang).map((sp, i) => ({ sp, i })).sort((x, y) => diem(y.sp) - diem(x.sp) || x.i - y.i).slice(0, 15).map(({ sp }) => {
      const ten = khongDau(sp.ten_san_pham);
      const ly = LY.find(l => l.tim.includes(ten));
      const a = anhChoSanPham(sp);
      const src = sp.hinh_anh ? urlAnh(sp.hinh_anh) : a ? ANH(a) : ANH_MAT_DINH;
      return { key: `sp${sp.ma_san_pham}`, sp, mota: sp.mo_ta ? chiaDong(sp.mo_ta) : ly ? ly.mota : MOTA_CHUNG, src, anhHero: a === 'cup-mocha' && !sp.hinh_anh ? ANH('cup-hero') : src };
    });
  }, [menu]);
  // desktop: 5 ô theo đúng toạ độ hình thiết kế, trượt bằng hai mũi tên khi có hơn 5 món
  const noiBat = useMemo(() => {
    const n = tatCa.length;
    return Array.from({ length: Math.min(5, n) }, (_, k) => {
      const { box, x, yTen, yGia } = LY[k];
      return { ...tatCa[(((lech + k) % n) + n) % n], box, x, yTen, yGia };
    });
  }, [tatCa, lech]);
  const pick = tatCa.find(l => l.key === chon) || tatCa[0] || null;

  // ảnh hero: đổi mượt khi chọn ly khác
  const anhPick = pick ? pick.anhHero : ANH_MAT_DINH;
  useEffect(() => {
    setDoiAnh(d => (d.cur === anhPick ? d : { cur: anhPick, truoc: d.cur, lan: d.lan + 1 }));
  }, [anhPick]);
  useEffect(() => {
    if (!doiAnh.truoc) return undefined;
    const t = setTimeout(() => setDoiAnh(d => ({ ...d, truoc: null })), 480);
    return () => clearTimeout(t);
  }, [doiAnh.lan, doiAnh.truoc]);

  // ---------- cuộn: header mờ + mục đang xem + hiện dần ----------
  useEffect(() => {
    const ids = ['menu', 'story', 'rewards', 'contact'];
    const khiCuon = () => {
      setCuon(window.scrollY > 24);
      let hien = 'top';
      for (const id of ids) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) hien = id; }
      setMuc(hien);
    };
    khiCuon();
    window.addEventListener('scroll', khiCuon, { passive: true });
    return () => window.removeEventListener('scroll', khiCuon);
  }, []);
  const danhSachHien = useMemo(() => {
    const k = khongDau(q);
    return menu.filter(s => (tab === 'Tất cả' || s.ten_danh_muc === tab) && (!k || khongDau(s.ten_san_pham).includes(k) || khongDau(s.ten_danh_muc).includes(k)));
  }, [menu, tab, q]);
  // Phân trang mục Thực đơn (cắt ở trình duyệt vì menu đã tải đủ). Đổi nhóm/từ khóa thì về trang 1; trang vượt quá số trang (món bị ẩn/hết) thì lùi về trang cuối.
  const tongTrangMenu = Math.max(1, Math.ceil(danhSachHien.length / MOI_TRANG_MENU));
  const trangMenuHT = Math.min(trangMenu, tongTrangMenu);
  const danhSachTrang = useMemo(() => danhSachHien.slice((trangMenuHT - 1) * MOI_TRANG_MENU, trangMenuHT * MOI_TRANG_MENU), [danhSachHien, trangMenuHT]);
  useEffect(() => { setTrangMenu(1); }, [tab, q]);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) { document.querySelectorAll('.bw-reveal').forEach(e => e.classList.add('in')); return undefined; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
    document.querySelectorAll('.bw-reveal:not(.in)').forEach(e => io.observe(e));
    return () => io.disconnect();
  }, [danhSachTrang, dangTai]);

  // ---------- nghiêng nhẹ theo chuột ----------
  const khiRaChuot = e => {
    if (reduceMotion() || !heroRef.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5; const y = (e.clientY - r.top) / r.height - 0.5;
    heroRef.current.style.transform = `translate3d(${(x * -14).toFixed(1)}px, ${(y * -10).toFixed(1)}px, 0) rotate(${(x * 1.6).toFixed(2)}deg)`;
  };
  const roiChuot = () => { if (heroRef.current) heroRef.current.style.transform = ''; };

  // ---------- giỏ hàng ----------
  const dong = useMemo(() => Object.entries(gio).map(([ma, sl]) => ({ sp: theoMa.get(Number(ma)), sl })).filter(d => d.sp), [gio, theoMa]);
  const soMon = dong.reduce((s, d) => s + d.sl, 0);
  const tamTinh = dong.reduce((s, d) => s + d.sl * d.sp.gia_sau_giam, 0);
  const tienGoc = dong.reduce((s, d) => s + d.sl * d.sp.gia_ban, 0);

  const bay = (nguon, tenAnh) => {
    if (reduceMotion() || !nguon) return;
    const a = nguon.getBoundingClientRect();
    const dich = fabRef.current ? fabRef.current.getBoundingClientRect() : { left: window.innerWidth - 70, top: window.innerHeight - 70, width: 40, height: 40 };
    const el = document.createElement('div');
    el.className = 'bw-fly';
    if (tenAnh) el.style.backgroundImage = `url(${tenAnh})`;
    document.body.appendChild(el);
    const x0 = a.left + a.width / 2 - 27, y0 = a.top + a.height / 2 - 27;
    const x1 = dich.left + dich.width / 2 - 27, y1 = dich.top + dich.height / 2 - 27;
    const anim = el.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 1 },
      { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 70}px) scale(.8)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${x1}px, ${y1}px) scale(.25)`, opacity: .3 },
    ], { duration: 780, easing: 'cubic-bezier(.45,.05,.55,.95)' });
    anim.onfinish = () => {
      el.remove();
      fabRef.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease' });
    };
  };
  const them = (sp, nguon) => {
    if (!sp || !sp.con_hang) return;
    if (!khach) return moDangNhap('Vui lòng đăng nhập để thêm món vào giỏ hàng.');
    setGio(g => ({ ...g, [sp.ma_san_pham]: Math.min(99, (g[sp.ma_san_pham] || 0) + 1) }));
    const a = anhChoSanPham(sp);
    bay(nguon, sp.hinh_anh ? urlAnh(sp.hinh_anh) : a ? ANH(a) : null);
  };
  const doiSl = (ma, d) => setGio(g => {
    if (d > 0 && !khach) return g;
    const m = (g[ma] || 0) + d;
    const n = { ...g };
    if (m <= 0) delete n[ma]; else n[ma] = Math.min(99, m);
    return n;
  });
  const xoaDong = ma => setGio(g => { const n = { ...g }; delete n[ma]; return n; });

  const mo = () => { setDongGio(false); setMoGio(true); };
  const dongNgan = () => { setDongGio(true); setTimeout(() => { setMoGio(false); setDongGio(false); setKetQua(null); }, 280); };
  useEffect(() => {
    const phim = e => { if (e.key === 'Escape' && !auth) { if (moTim) setMoTim(false); else if (moGio) dongNgan(); } };
    window.addEventListener('keydown', phim);
    return () => window.removeEventListener('keydown', phim);
  });

  const muaNgay = nut => {
    if (!pick || !pick.sp.con_hang) return;
    if (!khach) return moDangNhap('Vui lòng đăng nhập để đặt hàng.');
    them(pick.sp, nut);
    setTimeout(mo, 700);
  };

  const di = id => {
    if (id === 'top') window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
    else document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  };
  const chonLy = l => { setDaTuongTac(true); setChon(l.key); };

  // ---------- xem trước tiền (khuyến mãi hóa đơn + voucher) từ máy chủ ----------
  const dsItems = useMemo(() => dong.map(d => ({ ma_san_pham: d.sp.ma_san_pham, so_luong: d.sl })), [dong]);   // xem trước tiền: không cần ghi chú
  const dsGui = dong.map(d => ({ ma_san_pham: d.sp.ma_san_pham, so_luong: d.sl, ...(ghiChu[d.sp.ma_san_pham]?.trim() ? { ghi_chu: ghiChu[d.sp.ma_san_pham].trim() } : {}) }));
  const khoaGio = JSON.stringify(dsItems);
  useEffect(() => {
    if (!moGio || !khach || !dsItems.length || ketQua) { setUuDai(null); return undefined; }
    let huy = false;
    xemTruoc({ items: dsItems, ma_code: maApDung || undefined })
      .then(r => { if (!huy) { setUuDai(r.uu_dai); setLoiVoucher(''); } })
      .catch(er => {
        if (huy) return;
        setUuDai(null);
        if (maApDung) setLoiVoucher(er.message); else setLoiGui(er.message);
      });
    return () => { huy = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moGio, khach, khoaGio, maApDung, ketQua]);
  const apDungVoucher = e => {
    e.preventDefault();
    setLoiVoucher(''); setLoiGui('');
    const m = maNhap.trim().toUpperCase();
    setMaNhap(m);
    if (m === maApDung) { setMaApDung(''); setTimeout(() => setMaApDung(m), 0); } else setMaApDung(m);
  };
  const boVoucher = () => { setMaApDung(''); setMaNhap(''); setLoiVoucher(''); };
  const giamHd = uuDai ? uuDai.tong_giam : 0;
  const phaiTra = tamTinh - giamHd;
  const coVoucher = !!(uuDai && uuDai.voucher && maApDung);

  const gui = async e => {
    e.preventDefault();
    setLoiGui('');
    if (!khach) return moDangNhap('Vui lòng đăng nhập để đặt hàng.');
    setDangGui(true);
    try {
      const kq = await datHang({ items: dsGui, ma_code: coVoucher ? maApDung : undefined });
      setKetQua(kq); setGio({}); setGhiChu({}); boVoucher();
    } catch (er) {
      const chiTiet = Array.isArray(er.chiTiet) && er.chiTiet[0]?.thong_bao && er.ma === 'DU_LIEU_SAI' ? ` ${er.chiTiet[0].thong_bao}` : '';
      setLoiGui(`${er.message}${chiTiet}`);
      if (er.ma === 'HET_HANG' || er.ma === 'SAN_PHAM_NGUNG_BAN') taiMenu();
    } finally { setDangGui(false); }
  };

  const nhom = useMemo(() => ['Tất cả', ...Array.from(new Set(menu.map(s => s.ten_danh_muc)))], [menu]);
  const giaPick = pick ? pick.sp.gia_sau_giam : 0;

  // ---------- phần hero dùng chung (desktop: bố cục tuyệt đối; mobile: xếp dọc) ----------
  const khoiPick = pick && (
    <div className="bw-pick-body is-swap" key={pick.key + (daTuongTac ? 'x' : '')}>
      <div className="bw-pick-k">Món đang chọn</div>
      <div className="bw-pick-n" style={{ fontSize: `calc(var(--s) * ${coChu(pick.sp.ten_san_pham, 24.5, 168, 0.72).toFixed(2)})` }}>{pick.sp.ten_san_pham}</div>
      <div className="bw-pick-d">{pick.mota.map((d, i) => <span key={i}>{d}{i < pick.mota.length - 1 && <br />}</span>)}</div>
      <div className="bw-pick-p"><Tien v={giaPick} />{pick.sp.co_giam_gia && <s><Tien v={pick.sp.gia_ban} /></s>}</div>
    </div>
  );

  return (
    <div className="bw">
      <div className="bw-wrap">
        {/* ============ HEADER ============ */}
        <header className={`bw-head${cuon ? ' is-scrolled' : ''}`}>
          <a className="bw-abs bw-logo" href="#top" onClick={e => { e.preventDefault(); di('top'); }} aria-label="Brewvie">
            <span className="bw-logo-ico">{I.cup}</span>
            <span className="bw-logo-name">Brewvie</span>
            <span className="bw-logo-sub">DÀNH CHO NGƯỜI YÊU CÀ PHÊ</span>
          </a>
          <nav className="bw-nav" aria-label="Chính">
            {NAV.map(([ten, x, id, to]) => (to
              ? <Link key={id} to={to} style={{ left: `calc(var(--s) * ${x})` }}>{ten}</Link>
              : <a key={id} href={`#${id}`} className={cuon && muc === id ? 'is-on' : ''} style={{ left: `calc(var(--s) * ${x})` }} onClick={e => { e.preventDefault(); di(id); }}>{ten}</a>
            ))}
          </nav>
          <button className="bw-abs bw-search-btn" aria-label="Tìm món" onClick={() => setMoTim(true)}>{I.search}</button>
          {khach ? (
            <div className="bw-abs bw-user" style={{ left: `calc(var(--s) * 562)`, width: `calc(var(--s) * 132)`, top: `calc(var(--s) * 14)`, height: `calc(var(--s) * 21)` }}>
              <button className="bw-pill bw-login" style={{ position: 'static', width: '100%', height: '100%', cursor: 'pointer', background: 'transparent', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '0 8px' }} onClick={() => setMoMenuKhach(v => !v)}>{khach.ten_khach_hang}</button>
              {moMenuKhach && <div className="bw-user-menu"><small>{khach.so_dien_thoai} · {khach.diem_tich_luy} điểm</small><Link to="/don-hang">Đơn hàng của tôi</Link><button onClick={() => { setMoMenuKhach(false); setAuth({ cheDo: 'doi-mat-khau' }); }}>Đổi mật khẩu</button><button onClick={dangXuat}>Đăng xuất</button></div>}
            </div>
          ) : (
            <>
              <button className="bw-abs bw-pill bw-login" onClick={() => setAuth({ cheDo: 'dang-nhap' })}>Đăng nhập</button>
              <button className="bw-abs bw-pill bw-signup" onClick={() => setAuth({ cheDo: 'dang-ky' })}>Đăng ký</button>
            </>
          )}
        </header>

        {/* ============ HERO (bố cục theo hình thiết kế) ============ */}
        <section className="bw-stage" id="top" onMouseMove={khiRaChuot} onMouseLeave={roiChuot} aria-label="Brewvie">
          <div className="bw-glow" />
          <svg className="bw-title" viewBox="0 0 190 100" aria-label="Khoảnh khắc tuyệt vời.">
            <text className="l1" x="0" y="38" fontSize="30" textLength="168" lengthAdjust="spacing">Khoảnh khắc</text>
            <text className="l2" x="0" y="82" fontSize="30" textLength="140" lengthAdjust="spacing">tuyệt vời.</text>
          </svg>
          <div className="bw-abs bw-tag">Pha chế để ngày của bạn tươi đẹp hơn một chút.</div>

          <div className="bw-hero-cup" ref={heroRef}>
            <div className="bw-hero-float"><div className="bw-hero-in">
              {doiAnh.truoc && <img key={`o${doiAnh.lan}`} src={doiAnh.truoc} alt="" className={`is-out${laAnhTai(doiAnh.truoc) ? ' is-photo' : ''}`} />}
              <img key={`i${doiAnh.lan}`} className={`${doiAnh.lan ? 'is-in' : ''}${laAnhTai(doiAnh.cur) ? ' is-photo' : ''}`} src={doiAnh.cur} alt={pick ? pick.sp.ten_san_pham : 'Mocha'} />
            </div></div>
          </div>
          {!laAnhTai(doiAnh.cur) && <div className="bw-steam" aria-hidden="true"><i /><i /><i /></div>}

          {pick && <div className="bw-pick"><div style={{ position: 'relative' }}>{khoiPick}</div></div>}

          {tatCa.length > 5 && (
            <>
              <button className="bw-abs bw-arrow" style={{ left: `calc(var(--s) * 22)`, top: `calc(var(--s) * 372)` }} aria-label="Món trước" onClick={() => setLech(v => v - 1)}>‹</button>
              <button className="bw-abs bw-arrow" style={{ left: `calc(var(--s) * 685)`, top: `calc(var(--s) * 372)` }} aria-label="Món tiếp theo" onClick={() => setLech(v => v + 1)}>›</button>
            </>
          )}
          {noiBat.map((l, i) => {
            const [bx, by, bw, bh] = l.box;
            const trai = l.x - 52;
            return (
              <button key={l.key} className={`bw-drink${daTuongTac && pick?.key === l.key ? ' is-on' : ''}`} onClick={() => chonLy(l)}
                style={{ left: `calc(var(--s) * ${trai})`, top: `calc(var(--s) * ${by})`, width: `calc(var(--s) * 104)`, height: `calc(var(--s) * ${l.yGia + 8 - by})`, animationDelay: `${1 + i * 0.12}s` }}
                aria-label={`${l.sp.ten_san_pham} – ${tien(l.sp.gia_sau_giam)}`} aria-pressed={pick?.key === l.key}>
                <span className="bw-drink-img" style={{ left: `calc(var(--s) * ${bx - trai})`, top: 0, width: `calc(var(--s) * ${bw})`, height: `calc(var(--s) * ${bh})` }}><img className={laAnhTai(l.src) ? 'is-photo' : ''} src={l.src} alt="" /></span>
                <span className="bw-drink-name" style={{ top: `calc(var(--s) * ${l.yTen - by - 6})`, fontSize: `calc(var(--s) * ${coChu(l.sp.ten_san_pham, 13.8, 104, 0.64).toFixed(2)})` }}>{l.sp.ten_san_pham}</span>
                <span className="bw-drink-price" style={{ top: `calc(var(--s) * ${l.yGia - by - 6})` }}><Tien v={l.sp.gia_sau_giam} /></span>
              </button>
            );
          })}

          {pick && (
            <button className="bw-buy" onClick={e => muaNgay(e.currentTarget)} disabled={!pick.sp.con_hang}>
              {I.bag}<span>{pick.sp.con_hang ? 'MUA NGAY' : 'HẾT HÀNG'}</span>
            </button>
          )}
          {!pick && !dangTai && <div className="bw-abs" style={{ left: 0, right: 0, top: `calc(var(--s) * 470)`, textAlign: 'center', color: '#9b8f83', fontSize: 'calc(var(--s) * 9)' }}>{loiMenu || 'Menu đang được cập nhật.'}</div>}
        </section>

        {/* ============ HERO MOBILE ============ */}
        <div className="bw-m">
          <div className="bw-m-head">
            <a className="bw-logo" href="#top" onClick={e => { e.preventDefault(); di('top'); }}><span className="bw-logo-ico">{I.cup}</span><span className="bw-logo-name">Brewvie</span></a>
            <div className="bw-m-act">
              <button className="bw-search-btn" style={{ position: 'static', width: 22, height: 22 }} aria-label="Tìm món" onClick={() => setMoTim(true)}>{I.search}</button>
              {khach ? (
                <div className="bw-user"><button className="bw-pill bw-login" style={{ position: 'static', width: 'auto', padding: '0 12px' }} onClick={() => setMoMenuKhach(v => !v)}>{khach.ten_khach_hang}</button>
                  {moMenuKhach && <div className="bw-user-menu"><small>{khach.so_dien_thoai} · {khach.diem_tich_luy} điểm</small><Link to="/don-hang">Đơn hàng của tôi</Link><button onClick={() => { setMoMenuKhach(false); setAuth({ cheDo: 'doi-mat-khau' }); }}>Đổi mật khẩu</button><button onClick={dangXuat}>Đăng xuất</button></div>}</div>
              ) : <button className="bw-pill bw-login" style={{ position: 'static' }} onClick={() => setAuth({ cheDo: 'dang-nhap' })}>Đăng nhập</button>}
            </div>
          </div>
          <div className="bw-m-hero">
            <h1>Khoảnh khắc<br />tuyệt vời.</h1>
            <p className="tag">Pha chế để ngày của bạn tươi đẹp hơn một chút.</p>
            <div className="bw-m-cup"><div className="bw-glow" /><img className={laAnhTai(anhPick) ? 'is-photo' : ''} src={anhPick} alt={pick ? pick.sp.ten_san_pham : ''} /></div>
            {pick && (
              <div className="bw-m-pick" key={pick.key}>
                <div className="k">Món đang chọn</div>
                <div className="n">{pick.sp.ten_san_pham}</div>
                <div className="d">{pick.mota.join(' ')}</div>
                <div className="p"><Tien v={giaPick} /></div>
              </div>
            )}
            <div className="bw-m-row">
              {tatCa.map(l => (
                <button key={l.key} className={`bw-m-dr${pick?.key === l.key ? ' is-on' : ''}`} onClick={() => chonLy(l)}>
                  <img className={laAnhTai(l.src) ? 'is-photo' : ''} src={l.src} alt="" /><span>{l.sp.ten_san_pham}</span><span style={{ color: '#c79a5d' }}><Tien v={l.sp.gia_sau_giam} /></span>
                </button>
              ))}
            </div>
            {pick && <button className="bw-buy bw-m-buy" onClick={e => muaNgay(e.currentTarget)} disabled={!pick.sp.con_hang}>{I.bag}<span>{pick.sp.con_hang ? 'MUA NGAY' : 'HẾT HÀNG'}</span></button>}
          </div>
        </div>

        {/* ============ MENU ============ */}
        <section className="bw-section" id="menu">
          <p className="bw-eyebrow bw-reveal">Đặt hàng trực tuyến</p>
          <h2 className="bw-h2 bw-reveal">Thực đơn</h2>
          <div className="bw-tools bw-reveal">
            <div className="bw-tabs">{nhom.map(n => <button key={n} className={`bw-tab${tab === n ? ' is-on' : ''}`} onClick={() => setTab(n)}>{n}</button>)}</div>
            <label className="bw-find">{I.search}<input value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm món…" aria-label="Tìm món" /></label>
          </div>
          {dangTai && <div className="bw-empty">Đang tải menu…</div>}
          {!dangTai && loiMenu && <div className="bw-empty">{loiMenu} <button className="bw-tab" style={{ marginLeft: 10 }} onClick={taiMenu}>Thử lại</button></div>}
          {!dangTai && !loiMenu && !danhSachHien.length && <div className="bw-empty">Không tìm thấy món phù hợp.</div>}
          <div className="bw-grid">
            {danhSachTrang.map((sp, i) => {
              const anh = anhChoSanPham(sp);
              const sl = gio[sp.ma_san_pham] || 0;
              return (
                <article key={sp.ma_san_pham} className={`bw-card bw-reveal${sp.con_hang ? '' : ' is-het'}`} style={{ '--d': `${(i % 6) * 70}ms` }}>
                  {sp.co_giam_gia && <span className="bw-badge">GIẢM GIÁ</span>}
                  <Link to={`/san-pham/${sp.ma_san_pham}`} className="kt-the-lk" aria-label={`Xem chi tiết ${sp.ten_san_pham}`}>
                    <div className="bw-card-pic">{sp.hinh_anh ? <img className="bw-up" src={urlAnh(sp.hinh_anh)} alt={sp.ten_san_pham} loading="lazy" /> : anh ? <img src={ANH(anh)} alt={sp.ten_san_pham} loading="lazy" /> : bieuTuongNhom(sp.ten_danh_muc)}</div>
                    <div><div className="bw-card-cat">{sp.ten_danh_muc}</div><h3 className="bw-card-name">{sp.ten_san_pham}</h3></div>
                    {sp.mo_ta && <p className="kt-mota">{sp.mo_ta}</p>}
                  </Link>
                  <div className="bw-card-foot">
                    <div className="bw-price"><Tien v={sp.gia_sau_giam} />{sp.co_giam_gia && <s><Tien v={sp.gia_ban} /></s>}</div>
                    {!sp.con_hang ? <span className="bw-card-cat">Hết hàng</span>
                      : sl ? (
                        <div className="bw-qty"><button aria-label="Giảm" onClick={() => doiSl(sp.ma_san_pham, -1)}>{I.minus}</button><span>{sl}</span><button aria-label="Tăng" onClick={e => { doiSl(sp.ma_san_pham, 1); bay(e.currentTarget, anh); }}>{I.plus}</button></div>
                      ) : <button className="bw-add" aria-label={`Thêm ${sp.ten_san_pham}`} onClick={e => them(sp, e.currentTarget)}>{I.plus}</button>}
                  </div>
                </article>
              );
            })}
          </div>
          <PhanTrang trang={trangMenuHT} moiTrang={MOI_TRANG_MENU} tong={danhSachHien.length} onDoi={n => { setTrangMenu(n); di('menu'); }} />
          <p className="kt-xem-het bw-reveal"><Link className="bw-tab" to="/san-pham">Tìm kiếm nâng cao và xem tất cả sản phẩm</Link><Link className="bw-tab" to="/don-hang">Đơn hàng của tôi</Link></p>
        </section>

        {/* ============ OUR STORY ============ */}
        <section className="bw-section" id="story">
          <div className="bw-story">
            <div>
              <p className="bw-eyebrow bw-reveal">Câu chuyện của chúng tôi</p>
              <h2 className="bw-h2 bw-reveal">Dành cho<br />người yêu cà phê</h2>
              <p className="bw-reveal">Mỗi ly tại Brewvie được pha theo từng đơn: từ lúc xay hạt cho tới nhành kem cuối cùng. Chúng tôi chọn nguyên liệu cẩn thận và pha đúng công thức, để mỗi lần ghé quán là một khoảnh khắc đáng nhớ.</p>
              <p className="bw-reveal">Bạn có thể chọn món ngay trên trang này, gửi đơn và nhận đồ uống tại quầy khi được gọi số.</p>
            </div>
            <div className="bw-story-art bw-reveal" aria-hidden="true" />
          </div>
        </section>

        {/* ============ REWARDS ============ */}
        <section className="bw-section bw-rew" id="rewards">
          <p className="bw-eyebrow bw-reveal">Ưu đãi thành viên</p>
          <h2 className="bw-h2 bw-reveal">Mỗi ly đều tích điểm</h2>
          <p className="bw-reveal">Thành viên được cộng điểm trên mỗi hóa đơn đã thanh toán (cứ 10.000₫ được 1 điểm). Hãy tạo tài khoản bằng số điện thoại của bạn; nếu số này đã đăng ký thành viên tại quán, thẻ và điểm cũ sẽ được nhận lại ngay. Đăng nhập cũng là cách để dùng mã voucher khi đặt hàng.</p>
          <div className="bw-steps">
            {[['01', 'Đăng nhập, chọn món và gửi đơn (nhập voucher nếu có).'], ['02', 'Nhận số thứ tự, thanh toán tại quầy.'], ['03', 'Nhận đồ uống và tích điểm cho lần sau.']].map(([n, t], i) => (
              <div className="bw-step bw-reveal" style={{ '--d': `${i * 90}ms` }} key={n}><b>{n}</b><span>{t}</span></div>
            ))}
          </div>
        </section>

        {/* ============ CONTACT ============ */}
        <section className="bw-section" id="contact">
          <p className="bw-eyebrow bw-reveal">Liên hệ</p>
          <h2 className="bw-h2 bw-reveal">Ghé quán hoặc đặt ngay</h2>
          <p className="bw-reveal">Đơn gửi từ trang này sẽ hiện ngay trên màn hình của nhân viên pha chế. Thanh toán (tiền mặt, chuyển khoản hoặc ví điện tử) được thực hiện tại quầy. Cần hỗ trợ, bạn cứ báo nhân viên theo số thứ tự của đơn.</p>
        </section>
        <footer className="bw-foot">© Brewvie · Dành cho người yêu cà phê</footer>
      </div>

      {/* ============ GIỎ HÀNG ============ */}
      {soMon > 0 && !moGio && (
        <button className="bw-fab" ref={fabRef} onClick={mo} aria-label="Mở giỏ hàng">
          {I.bag}<span><Tien v={tamTinh} /></span><span className="n">{soMon}</span>
        </button>
      )}
      {moTim && (
        <div className="bw-searchbar">
          <label className="bw-find">{I.search}
            <input autoFocus value={q} onChange={e => { setQ(e.target.value); setTab('Tất cả'); }} placeholder="Tìm món…" aria-label="Tìm món"
              onKeyDown={e => { if (e.key === 'Enter') { setMoTim(false); di('menu'); } }} />
            <button aria-label="Đóng" onClick={() => { setMoTim(false); if (q) di('menu'); }}>{I.x}</button>
          </label>
        </div>
      )}
      {moGio && (
        <>
          <div className="bw-scrim" onClick={dongNgan} />
          <aside className={`bw-drawer${dongGio ? ' is-out' : ''}`} role="dialog" aria-label="Giỏ hàng">
            <div className="bw-dr-head"><h3>{ketQua ? 'Đã gửi đơn' : 'Đơn của bạn'}</h3><button className="bw-x" aria-label="Đóng" onClick={dongNgan}>{I.x}</button></div>
            {ketQua ? (
              <div className="bw-ok">
                <div className="tick">{I.tick}</div>
                <h3>Cảm ơn bạn!</h3>
                <div className="so">#{ketQua.so_thu_tu}</div>
                <p>Đơn của bạn đã được gửi cho quầy pha chế. Vui lòng nhớ số thứ tự này, thanh toán <b><Tien v={ketQua.uu_dai ? ketQua.uu_dai.tong_phai_tra : ketQua.tong_tien_tam_tinh} /></b> tại quầy và nhận đồ uống khi được gọi số.</p>
                <p style={{ color: '#d9a95f' }}>Điểm thành viên sẽ được cộng khi thanh toán.</p>
                <button className="bw-cta" style={{ width: '100%', marginTop: 8 }} onClick={dongNgan}>Tiếp tục xem menu</button>
              </div>
            ) : (
              <>
                <div className="bw-dr-body">
                  {!dong.length && <div className="bw-empty">Giỏ hàng đang trống.</div>}
                  {dong.map(({ sp, sl }) => {
                    const a = anhChoSanPham(sp);
                    return (
                      <div className="bw-line" key={sp.ma_san_pham}>
                        <div className="bw-line-pic">{sp.hinh_anh ? <img src={urlAnh(sp.hinh_anh)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }} /> : a ? <img src={ANH(a)} alt="" /> : <span style={{ width: 30, height: 30, display: 'grid', color: '#d9a95f' }}>{bieuTuongNhom(sp.ten_danh_muc)}</span>}</div>
                        <div><b>{sp.ten_san_pham}</b><small><Tien v={sp.gia_sau_giam} />{sp.co_giam_gia && ' (đã giảm)'}</small>
                          <input className="bw-line-note" value={ghiChu[sp.ma_san_pham] || ''} maxLength={100} placeholder="Ghi chú (ít đường…)" aria-label={`Ghi chú cho ${sp.ten_san_pham}`} onChange={e => setGhiChu(g => ({ ...g, [sp.ma_san_pham]: e.target.value }))} /></div>
                        <div style={{ display: 'grid', gap: 6, justifyItems: 'end' }}>
                          <div className="bw-qty"><button aria-label="Giảm" onClick={() => doiSl(sp.ma_san_pham, -1)}>{I.minus}</button><span>{sl}</span><button aria-label="Tăng" onClick={() => doiSl(sp.ma_san_pham, 1)}>{I.plus}</button></div>
                          <button className="bw-card-cat" style={{ textTransform: 'none', letterSpacing: 0 }} onClick={() => xoaDong(sp.ma_san_pham)}>Xóa</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {dong.length > 0 && (
                  <form className="bw-form" onSubmit={gui} noValidate>
                    <div className="bw-field">
                      <label htmlFor="bw-vc">Mã voucher</label>
                      <div className="bw-vc">
                        <input id="bw-vc" value={maNhap} maxLength={30} onChange={e => setMaNhap(e.target.value.toUpperCase())} placeholder="Nhập mã nếu có" />
                        <button type="button" className="bw-tab" disabled={!maNhap.trim()} onClick={apDungVoucher}>Áp dụng</button>
                      </div>
                      {loiVoucher && <div className="bw-err" role="alert" style={{ marginTop: 6 }}>{loiVoucher}</div>}
                      {coVoucher && <div className="bw-vc-ok">Đã áp dụng {uuDai.voucher.ma_code}: -<Tien v={uuDai.voucher.so_tien} /> <button type="button" className="bw-link" onClick={boVoucher}>Bỏ</button></div>}
                    </div>
                    <div className="bw-sum">
                      {tienGoc > tamTinh && <div><span>Giá gốc</span><span style={{ textDecoration: 'line-through' }}><Tien v={tienGoc} /></span></div>}
                      {tienGoc > tamTinh && <div><span>Khuyến mãi</span><span>-<Tien v={tienGoc - tamTinh} /></span></div>}
                      {uuDai?.khuyen_mai_hoa_don && <div><span>{uuDai.khuyen_mai_hoa_don.ten || 'Khuyến mãi hóa đơn'}</span><span>-<Tien v={uuDai.khuyen_mai_hoa_don.so_tien} /></span></div>}
                      {coVoucher && <div><span>Voucher {uuDai.voucher.ma_code}</span><span>-<Tien v={uuDai.voucher.so_tien} /></span></div>}
                      <div className="tot"><span>Tạm tính</span><span><Tien v={phaiTra} /></span></div>
                    </div>
                    {loiGui && <div className="bw-err" role="alert">{loiGui}</div>}
                    <button className="bw-cta" disabled={dangGui}>{dangGui ? 'Đang gửi…' : 'Gửi đơn'}</button>
                    <div className="bw-note">Thanh toán tại quầy. Giá cuối cùng do hệ thống tính khi gửi đơn.</div>
                  </form>
                )}
              </>
            )}
          </aside>
        </>
      )}
      {auth && (
        <KhachAuthModal cheDo={auth.cheDo} loiNhac={auth.nhac} onDong={() => setAuth(null)} onDoiCheDo={c => setAuth({ cheDo: c, nhac: auth.nhac })}
          onThanhCong={k2 => { setKhach(k2); setAuth(null); }} />
      )}
    </div>
  );
}

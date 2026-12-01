// Khung chung cho các trang khách ngoài trang chủ: đầu trang (menu, giỏ, tài khoản), hộp thoại đăng nhập, chân trang.
// Trang con nhận { khach, moDangNhap } qua useOutletContext(). Trang chủ (DatHang) có đầu trang riêng nên không dùng khung này.
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { dangKyKhiHetPhienKhach, layToi, tokenKhach } from '../../api/cong-khai.api.js';
import KhachAuthModal from './KhachAuthModal.jsx';
import { tongSoMon } from './gio.js';
import GioHang from './GioHang.jsx';
import { useNapPhong } from './chung.jsx';
import './dat-hang.css';
import './khach-trang.css';

export default function KhachKhung() {
  useNapPhong();
  const nav = useNavigate();
  const [khach, setKhach] = useState(null);
  const [daBiet, setDaBiet] = useState(() => !tokenKhach.lay());   // đã biết khách có đăng nhập không (tránh nháy "Đăng nhập" khi F5)
  const [auth, setAuth] = useState(null);
  const [moMenu, setMoMenu] = useState(false);
  const [soMon, setSoMon] = useState(() => tongSoMon());
  const [moGio, setMoGio] = useState(false);          // ngăn kéo giỏ mở ngay tại trang đang xem
  const [lanDat, setLanDat] = useState(0);            // tăng sau mỗi lần gửi đơn để trang Đơn hàng tải lại

  useEffect(() => {
    dangKyKhiHetPhienKhach(() => { setKhach(null); setAuth({ cheDo: 'dang-nhap', nhac: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.' }); });
    if (tokenKhach.lay()) layToi().then(setKhach).catch(() => { /* 401 đã xử lý trong api */ }).finally(() => setDaBiet(true));
    return () => dangKyKhiHetPhienKhach(null);
  }, []);
  useEffect(() => {
    const capNhat = () => setSoMon(tongSoMon());
    window.addEventListener('bw-gio', capNhat);
    return () => window.removeEventListener('bw-gio', capNhat);
  }, []);
  const moDangNhap = useCallback(nhac => setAuth({ cheDo: 'dang-nhap', nhac }), []);
  const dangXuat = () => { tokenKhach.xoa(); setKhach(null); setMoMenu(false); setMoGio(false); nav('/'); };

  return (
    <div className="bw kt">
      <header className="kt-head">
        <Link className="kt-logo" to="/" aria-label="Brewvie, về trang chủ">Brewvie</Link>
        <nav className="kt-nav" aria-label="Chính">
          <NavLink to="/" end>Trang chủ</NavLink>
          <NavLink to="/san-pham">Sản phẩm</NavLink>
          <NavLink to="/don-hang">Đơn hàng của tôi</NavLink>
        </nav>
        <div className="kt-phai">
          <button type="button" className="kt-gio" aria-haspopup="dialog" aria-label={`Giỏ hàng, ${soMon} món`} onClick={() => setMoGio(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5.5 8h13l-1 12h-11z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></svg>
            {soMon > 0 && <span className="n">{soMon}</span>}
          </button>
          {khach ? (
            <div className="bw-user">
              <button type="button" className="kt-nut kt-nut-vien" aria-expanded={moMenu} onClick={() => setMoMenu(v => !v)}>{khach.ten_khach_hang}</button>
              {moMenu && <div className="bw-user-menu"><small>{khach.so_dien_thoai} · {khach.diem_tich_luy} điểm</small>
                <button type="button" onClick={() => { setMoMenu(false); nav('/don-hang'); }}>Đơn hàng của tôi</button>
                <button type="button" onClick={() => { setMoMenu(false); setAuth({ cheDo: 'doi-mat-khau' }); }}>Đổi mật khẩu</button>
                <button type="button" onClick={dangXuat}>Đăng xuất</button></div>}
            </div>
          ) : daBiet && (
            <>
              <button type="button" className="kt-nut kt-nut-vien" onClick={() => setAuth({ cheDo: 'dang-nhap' })}>Đăng nhập</button>
              <button type="button" className="kt-nut kt-nut-dac kt-an-nho" onClick={() => setAuth({ cheDo: 'dang-ky' })}>Tạo tài khoản</button>
            </>
          )}
        </div>
      </header>
      <main className="kt-main"><Outlet context={{ khach, daBiet, moDangNhap, lanDat, moGioHang: () => setMoGio(true) }} /></main>
      <footer className="bw-foot" style={{ paddingBottom: 34 }}>© Brewvie · Dành cho người yêu cà phê</footer>
      {moGio && <GioHang khach={khach} moDangNhap={moDangNhap} onDong={() => setMoGio(false)} onDatXong={() => setLanDat(n => n + 1)} />}
      {auth && (
        <KhachAuthModal cheDo={auth.cheDo} loiNhac={auth.nhac} onDong={() => setAuth(null)} onDoiCheDo={c => setAuth({ cheDo: c, nhac: auth.nhac })}
          onThanhCong={k => { setKhach(k); setAuth(null); }} />
      )}
    </div>
  );
}

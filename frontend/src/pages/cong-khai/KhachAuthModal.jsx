// Hộp thoại đăng nhập / đăng ký / đổi mật khẩu của khách (trang chủ). Token khách lưu bởi cong-khai.api.js.
import { useEffect, useState } from 'react';
import { dangKy, dangNhap, doiMatKhau, tokenKhach } from '../../api/cong-khai.api.js';

const TIEU_DE = { 'dang-nhap': 'Đăng nhập', 'dang-ky': 'Tạo tài khoản', 'doi-mat-khau': 'Đổi mật khẩu' };

export default function KhachAuthModal({ cheDo, loiNhac, onDoiCheDo, onDong, onThanhCong }) {
  const [f, setF] = useState({ ten: '', sdt: '', mk: '', mkCu: '', mkMoi: '', mk2: '' });
  const [loi, setLoi] = useState('');
  const [thongBao, setThongBao] = useState('');
  const [dang, setDang] = useState(false);
  useEffect(() => {
    const phim = e => { if (e.key === 'Escape') onDong(); };
    window.addEventListener('keydown', phim);
    return () => window.removeEventListener('keydown', phim);
  }, [onDong]);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const chiTiet = er => (er.ma === 'DU_LIEU_SAI' && Array.isArray(er.chiTiet) && er.chiTiet[0]?.thong_bao ? ` ${er.chiTiet[0].thong_bao}` : '');

  const gui = async e => {
    e.preventDefault();
    setLoi(''); setThongBao('');
    const sdt = f.sdt.trim();
    if (cheDo !== 'doi-mat-khau' && !/^0\d{9}$/.test(sdt)) return setLoi('Số điện thoại gồm 10 chữ số và bắt đầu bằng 0.');
    if (cheDo === 'dang-ky' && !f.ten.trim()) return setLoi('Vui lòng nhập tên của bạn.');
    if (cheDo === 'dang-ky' && f.mk.length < 6) return setLoi('Mật khẩu cần ít nhất 6 ký tự.');
    if (cheDo === 'doi-mat-khau') {
      if (f.mkMoi.length < 6) return setLoi('Mật khẩu mới cần ít nhất 6 ký tự.');
      if (f.mkMoi !== f.mk2) return setLoi('Nhập lại mật khẩu mới chưa khớp.');
    }
    setDang(true);
    try {
      if (cheDo === 'dang-nhap') {
        const r = await dangNhap({ so_dien_thoai: sdt, mat_khau: f.mk });
        tokenKhach.dat(r.token); onThanhCong(r.khach_hang);
      } else if (cheDo === 'dang-ky') {
        const r = await dangKy({ ten_khach_hang: f.ten.trim(), so_dien_thoai: sdt, mat_khau: f.mk });
        tokenKhach.dat(r.token); onThanhCong(r.khach_hang, r.da_co_the_thanh_vien);
      } else {
        const r = await doiMatKhau({ mat_khau_cu: f.mkCu, mat_khau_moi: f.mkMoi });
        tokenKhach.dat(r.token);            // token cũ đã mất hiệu lực, dùng token mới
        setThongBao('Đã đổi mật khẩu.'); setF({ ...f, mkCu: '', mkMoi: '', mk2: '' });
      }
    } catch (er) { setLoi(`${er.message}${chiTiet(er)}`); } finally { setDang(false); }
  };

  return (
    <>
      <div className="bw-scrim" onClick={onDong} />
      <div className="bw-modal" role="dialog" aria-label={TIEU_DE[cheDo]}>
        <div className="bw-dr-head"><h3>{TIEU_DE[cheDo]}</h3><button className="bw-x" aria-label="Đóng" onClick={onDong}>×</button></div>
        <form className="bw-form" onSubmit={gui} noValidate>
          {loiNhac && cheDo !== 'doi-mat-khau' && <div className="bw-note" style={{ textAlign: 'left' }}>{loiNhac}</div>}
          {cheDo === 'dang-ky' && <div className="bw-field"><label htmlFor="bw-a-ten">Tên của bạn</label><input id="bw-a-ten" value={f.ten} maxLength={60} autoComplete="name" onChange={set('ten')} /></div>}
          {cheDo !== 'doi-mat-khau' && <div className="bw-field"><label htmlFor="bw-a-sdt">Số điện thoại</label><input id="bw-a-sdt" inputMode="numeric" maxLength={10} autoComplete="tel" value={f.sdt} onChange={e => setF({ ...f, sdt: e.target.value.replace(/\D/g, '') })} /></div>}
          {cheDo !== 'doi-mat-khau' && <div className="bw-field"><label htmlFor="bw-a-mk">Mật khẩu</label><input id="bw-a-mk" type="password" autoComplete={cheDo === 'dang-ky' ? 'new-password' : 'current-password'} value={f.mk} onChange={set('mk')} /></div>}
          {cheDo === 'doi-mat-khau' && (
            <>
              <div className="bw-field"><label htmlFor="bw-a-cu">Mật khẩu hiện tại</label><input id="bw-a-cu" type="password" autoComplete="current-password" value={f.mkCu} onChange={set('mkCu')} /></div>
              <div className="bw-field"><label htmlFor="bw-a-moi">Mật khẩu mới</label><input id="bw-a-moi" type="password" autoComplete="new-password" value={f.mkMoi} onChange={set('mkMoi')} /></div>
              <div className="bw-field"><label htmlFor="bw-a-2">Nhập lại mật khẩu mới</label><input id="bw-a-2" type="password" autoComplete="new-password" value={f.mk2} onChange={set('mk2')} /></div>
            </>
          )}
          {loi && <div className="bw-err" role="alert">{loi}</div>}
          {thongBao && <div className="bw-note" role="status" style={{ color: '#d9a95f' }}>{thongBao}</div>}
          <button className="bw-cta" disabled={dang}>{dang ? 'Đang xử lý…' : TIEU_DE[cheDo]}</button>
          {cheDo === 'dang-nhap' && <div className="bw-note">Chưa có tài khoản? <button type="button" className="bw-link" onClick={() => onDoiCheDo('dang-ky')}>Tạo tài khoản</button></div>}
          {cheDo === 'dang-ky' && <div className="bw-note">Đã có tài khoản? <button type="button" className="bw-link" onClick={() => onDoiCheDo('dang-nhap')}>Đăng nhập</button><br />Số điện thoại đã từng mua tại quầy sẽ được nhận lại thẻ thành viên và điểm tích lũy.</div>}
        </form>
      </div>
    </>
  );
}

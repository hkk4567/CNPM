// Ngăn kéo giỏ hàng dùng ở các trang khách ngoài trang chủ (Sản phẩm, Chi tiết, Đơn hàng): bấm biểu tượng giỏ ở đầu trang là mở ngay tại trang đang xem.
// Giỏ lưu chung với trang chủ qua gio.js (sessionStorage 'bw_gio'). Giao diện dùng lại lớp .bw-drawer... của dat-hang.css.
import { useEffect, useMemo, useState } from 'react';
import { datHang, layMenuCongKhai, xemTruoc } from '../../api/cong-khai.api.js';
import { Tien, anhSanPham } from './chung.jsx';
import { GHI_CHU_TOI_DA, datGhiChu, docGhiChu, docGio, doiSoLuong, lamTrongGio, xoaMon } from './gio.js';

const bieuTuong = {
  x: <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>,
  plus: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>,
  minus: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M5 12h14" /></svg>,
  tick: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>,
};

// Ảnh nhỏ của dòng trong giỏ (56px): ảnh tải lên phủ kín ô, ảnh ly Brewvie nằm giữa, không có ảnh thì dùng biểu tượng ly
function AnhNho({ sp }) {
  const { src, anhTai } = anhSanPham(sp);
  if (!src) return <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 26h34v10a14 14 0 0 1-14 14h-6A14 14 0 0 1 12 36z" /><path d="M46 30h4a6 6 0 0 1 0 12h-5" /><path d="M24 10c-3 4 3 6 0 10M34 10c-3 4 3 6 0 10" /></svg>;
  return <img src={src} alt="" style={anhTai ? { width: '100%', height: '100%', objectFit: 'cover' } : undefined} />;
}

export default function GioHang({ khach, moDangNhap, onDong, onDatXong }) {
  const [menu, setMenu] = useState([]);
  const [gio, setGio] = useState(() => docGio());
  const [ghiChu, setGhiChu] = useState(() => docGhiChu());
  const [dongGio, setDongGio] = useState(false);
  const [maNhap, setMaNhap] = useState('');
  const [maApDung, setMaApDung] = useState('');
  const [uuDai, setUuDai] = useState(null);
  const [loiVoucher, setLoiVoucher] = useState('');
  const [loiGui, setLoiGui] = useState('');
  const [dangGui, setDangGui] = useState(false);
  const [ketQua, setKetQua] = useState(null);

  const taiMenu = () => layMenuCongKhai().then(setMenu).catch(e => setLoiGui(e.message || 'Không tải được menu'));
  useEffect(() => { taiMenu(); }, []);
  useEffect(() => {
    const capNhat = () => { setGio(docGio()); setGhiChu(docGhiChu()); };
    window.addEventListener('bw-gio', capNhat);
    return () => window.removeEventListener('bw-gio', capNhat);
  }, []);

  const dongNgan = () => { setDongGio(true); setTimeout(onDong, 280); };
  useEffect(() => {
    const phim = e => { if (e.key === 'Escape') dongNgan(); };
    window.addEventListener('keydown', phim);
    return () => window.removeEventListener('keydown', phim);
  });

  const theoMa = useMemo(() => new Map(menu.map(s => [s.ma_san_pham, s])), [menu]);
  const dong = useMemo(() => Object.entries(gio).map(([ma, sl]) => ({ sp: theoMa.get(Number(ma)), sl })).filter(d => d.sp), [gio, theoMa]);
  const tamTinh = dong.reduce((s, d) => s + d.sl * d.sp.gia_sau_giam, 0);
  const tienGoc = dong.reduce((s, d) => s + d.sl * d.sp.gia_ban, 0);
  const dsItems = useMemo(() => dong.map(d => ({ ma_san_pham: d.sp.ma_san_pham, so_luong: d.sl })), [dong]);   // dùng để xem trước tiền (không cần ghi chú)
  const dsGui = dong.map(d => ({ ma_san_pham: d.sp.ma_san_pham, so_luong: d.sl, ...(ghiChu[d.sp.ma_san_pham]?.trim() ? { ghi_chu: ghiChu[d.sp.ma_san_pham].trim() } : {}) }));
  const khoaGio = JSON.stringify(dsItems);

  // xem trước tiền (khuyến mãi hóa đơn + voucher) từ máy chủ
  useEffect(() => {
    if (!khach || !dsItems.length || ketQua) { setUuDai(null); return undefined; }
    let huy = false;
    xemTruoc({ items: dsItems, ma_code: maApDung || undefined })
      .then(r => { if (!huy) { setUuDai(r.uu_dai); setLoiVoucher(''); } })
      .catch(er => { if (huy) return; setUuDai(null); if (maApDung) setLoiVoucher(er.message); else setLoiGui(er.message); });
    return () => { huy = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [khach, khoaGio, maApDung, ketQua]);

  const apDungVoucher = e => {
    e.preventDefault();
    setLoiVoucher(''); setLoiGui('');
    const m = maNhap.trim().toUpperCase();
    setMaNhap(m);
    if (m === maApDung) { setMaApDung(''); setTimeout(() => setMaApDung(m), 0); } else setMaApDung(m);
  };
  const boVoucher = () => { setMaApDung(''); setMaNhap(''); setLoiVoucher(''); };
  const phaiTra = tamTinh - (uuDai ? uuDai.tong_giam : 0);
  const coVoucher = !!(uuDai && uuDai.voucher && maApDung);

  const gui = async e => {
    e.preventDefault();
    setLoiGui('');
    if (!khach) return moDangNhap('Vui lòng đăng nhập để đặt hàng.');
    setDangGui(true);
    try {
      const kq = await datHang({ items: dsGui, ma_code: coVoucher ? maApDung : undefined });
      setKetQua(kq); lamTrongGio(); boVoucher(); onDatXong?.();
    } catch (er) {
      const chiTiet = Array.isArray(er.chiTiet) && er.chiTiet[0]?.thong_bao && er.ma === 'DU_LIEU_SAI' ? ` ${er.chiTiet[0].thong_bao}` : '';
      setLoiGui(`${er.message}${chiTiet}`);
      if (er.ma === 'HET_HANG' || er.ma === 'SAN_PHAM_NGUNG_BAN') taiMenu();
    } finally { setDangGui(false); }
  };

  return (
    <>
      <div className="bw-scrim" onClick={dongNgan} />
      <aside className={`bw-drawer${dongGio ? ' is-out' : ''}`} role="dialog" aria-label="Giỏ hàng">
        <div className="bw-dr-head"><h3>{ketQua ? 'Đã gửi đơn' : 'Đơn của bạn'}</h3><button type="button" className="bw-x" aria-label="Đóng" onClick={dongNgan}>{bieuTuong.x}</button></div>
        {ketQua ? (
          <div className="bw-ok">
            <div className="tick">{bieuTuong.tick}</div>
            <h3>Cảm ơn bạn!</h3>
            <div className="so">#{ketQua.so_thu_tu}</div>
            <p>Đơn của bạn đã được gửi cho quầy pha chế. Vui lòng nhớ số thứ tự này, thanh toán <b><Tien v={ketQua.uu_dai ? ketQua.uu_dai.tong_phai_tra : ketQua.tong_tien_tam_tinh} /></b> tại quầy và nhận đồ uống khi được gọi số.</p>
            <p style={{ color: '#d9a95f' }}>Điểm thành viên sẽ được cộng khi thanh toán.</p>
            <button type="button" className="bw-cta" style={{ width: '100%', marginTop: 8 }} onClick={dongNgan}>Tiếp tục xem menu</button>
          </div>
        ) : (
          <>
            <div className="bw-dr-body">
              {!dong.length && <div className="bw-empty">Giỏ hàng đang trống.</div>}
              {dong.map(({ sp, sl }) => (
                <div className="bw-line" key={sp.ma_san_pham}>
                  <div className="bw-line-pic"><AnhNho sp={sp} /></div>
                  <div><b>{sp.ten_san_pham}</b><small><Tien v={sp.gia_sau_giam} />{sp.co_giam_gia && ' (đã giảm)'}</small>
                    <input className="bw-line-note" value={ghiChu[sp.ma_san_pham] || ''} maxLength={GHI_CHU_TOI_DA} placeholder="Ghi chú (ít đường…)" aria-label={`Ghi chú cho ${sp.ten_san_pham}`} onChange={e => datGhiChu(sp.ma_san_pham, e.target.value)} /></div>
                  <div style={{ display: 'grid', gap: 6, justifyItems: 'end' }}>
                    <div className="bw-qty"><button type="button" aria-label="Giảm" onClick={() => doiSoLuong(sp.ma_san_pham, -1)}>{bieuTuong.minus}</button><span>{sl}</span><button type="button" aria-label="Tăng" onClick={() => doiSoLuong(sp.ma_san_pham, 1)}>{bieuTuong.plus}</button></div>
                    <button type="button" className="bw-card-cat" style={{ textTransform: 'none', letterSpacing: 0 }} onClick={() => xoaMon(sp.ma_san_pham)}>Xóa</button>
                  </div>
                </div>
              ))}
            </div>
            {dong.length > 0 && (
              <form className="bw-form" onSubmit={gui} noValidate>
                <div className="bw-field">
                  <label htmlFor="bw-vc2">Mã voucher</label>
                  <div className="bw-vc">
                    <input id="bw-vc2" value={maNhap} maxLength={30} onChange={e => setMaNhap(e.target.value.toUpperCase())} placeholder="Nhập mã nếu có" />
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
                <button type="submit" className="bw-cta" disabled={dangGui}>{dangGui ? 'Đang gửi…' : 'Gửi đơn'}</button>
                <div className="bw-note">Thanh toán tại quầy. Giá cuối cùng do hệ thống tính khi gửi đơn.</div>
              </form>
            )}
          </>
        )}
      </aside>
    </>
  );
}

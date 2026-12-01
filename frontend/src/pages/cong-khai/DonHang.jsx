// Trang "Đơn hàng của tôi" (/don-hang): đơn đã đặt trên web của khách đang đăng nhập (mới nhất trước), lọc theo trạng thái, xem từng món và tiền.
// Đơn đang pha chế tự làm mới mỗi 15 giây để khách thấy khi quầy phục vụ / thanh toán.
import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { layDonHang } from '../../api/cong-khai.api.js';
import { PhanTrang, Tien, useNapPhong } from './chung.jsx';

const MOI_TRANG = 10;
const LOC = [['', 'Tất cả'], ['dang_pha_che', 'Đang pha chế'], ['da_phuc_vu', 'Đã phục vụ'], ['da_thanh_toan', 'Đã thanh toán'], ['huy', 'Đã hủy']];
const TT = {
  dang_pha_che: ['Đang pha chế', 'Quầy đang pha món cho bạn. Thanh toán tại quầy khi nhận đồ.'],
  da_phuc_vu: ['Đã phục vụ', 'Đồ uống đã được phục vụ. Bạn thanh toán tại quầy.'],
  da_thanh_toan: ['Đã thanh toán', 'Cảm ơn bạn. Điểm thành viên đã được cộng.'],
  huy: ['Đã hủy', 'Đơn này đã bị hủy.'],
};
const PHUONG_THUC = { tien_mat: 'Tiền mặt', chuyen_khoan: 'Chuyển khoản', vi: 'Ví điện tử' };
const gio = t => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });

function Don({ d, mo, onMo }) {
  const [ten, goiY] = TT[d.trang_thai] || [d.trang_thai, ''];
  const tomTat = d.chi_tiet.map(c => `${c.ten_san_pham} ×${c.so_luong}`).join(', ');
  const giamTong = d.giam_san_pham + d.giam_hoa_don + d.giam_voucher;
  return (
    <article className="kt-don">
      <div className="kt-don-dau">
        <div>
          <h2 className="kt-don-so">Đơn số {d.so_thu_tu}</h2>
          <p className="kt-goi-y">{gio(d.thoi_gian_tao)} · Mã đơn {d.ma_hoa_don}</p>
        </div>
        <span className={`kt-chip kt-${d.trang_thai}`}>{ten}</span>
      </div>
      <p className="kt-don-tt">{tomTat}</p>
      <p className="kt-goi-y">{goiY}</p>
      <div className="kt-don-chan">
        <span>{d.so_mon} món · <strong className="kt-tong"><Tien v={d.tong_phai_tra} /></strong>{d.trang_thai !== 'da_thanh_toan' && d.trang_thai !== 'huy' && ' (tạm tính)'}</span>
        <button type="button" className="bw-link" aria-expanded={mo} onClick={onMo}>{mo ? 'Thu gọn' : 'Xem chi tiết'}</button>
      </div>
      {mo && (
        <div className="kt-don-ct">
          <table>
            <caption className="sr-only">Các món trong đơn {d.so_thu_tu}</caption>
            <thead><tr><th scope="col">Món</th><th scope="col">SL</th><th scope="col">Đơn giá</th><th scope="col">Thành tiền</th></tr></thead>
            <tbody>
              {d.chi_tiet.map((c, i) => (
                <tr key={`${c.ma_san_pham}-${i}`}>
                  <td><Link to={`/san-pham/${c.ma_san_pham}`}>{c.ten_san_pham}</Link>{c.ghi_chu && <small>Ghi chú: {c.ghi_chu}</small>}</td>
                  <td>{c.so_luong}</td>
                  <td><Tien v={c.don_gia} /></td>
                  <td><Tien v={c.thanh_tien} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="kt-don-tien">
            <div><dt>Tiền hàng</dt><dd><Tien v={d.tong_tien_hang} /></dd></div>
            {d.giam_san_pham > 0 && <div><dt>Khuyến mãi theo món</dt><dd>−<Tien v={d.giam_san_pham} /></dd></div>}
            {d.giam_hoa_don > 0 && <div><dt>{d.khuyen_mai_hoa_don || 'Khuyến mãi hóa đơn'}</dt><dd>−<Tien v={d.giam_hoa_don} /></dd></div>}
            {d.giam_voucher > 0 && <div><dt>Voucher {d.voucher_ma}</dt><dd>−<Tien v={d.giam_voucher} /></dd></div>}
            {giamTong > 0 && d.voucher_ma && d.giam_voucher === 0 && d.trang_thai !== 'huy' && <div><dt>Voucher {d.voucher_ma}</dt><dd>chưa áp dụng</dd></div>}
            <div className="tot"><dt>{d.trang_thai === 'da_thanh_toan' ? 'Đã thanh toán' : 'Cần thanh toán'}</dt><dd><Tien v={d.tong_phai_tra} /></dd></div>
            {d.phuong_thuc_thanh_toan && <div><dt>Hình thức</dt><dd>{PHUONG_THUC[d.phuong_thuc_thanh_toan] || d.phuong_thuc_thanh_toan}</dd></div>}
          </dl>
        </div>
      )}
    </article>
  );
}

export default function DonHang() {
  useNapPhong('Đơn hàng của tôi');
  const { khach, daBiet, moDangNhap, lanDat } = useOutletContext();
  const [loc, setLoc] = useState('');
  const [trang, setTrang] = useState(1);
  const [kq, setKq] = useState(null);
  const [loi, setLoi] = useState('');
  const [dangTai, setDangTai] = useState(true);
  const [moId, setMoId] = useState(null);

  const tai = useCallback((im = false) => {
    if (!khach) return Promise.resolve();
    if (!im) setDangTai(true);
    return layDonHang({ trang_thai: loc, trang, moi_trang: MOI_TRANG })
      .then(r => { setKq(r); setLoi(''); })
      .catch(e => setLoi(e.message || 'Không tải được đơn hàng'))
      .finally(() => setDangTai(false));
  }, [khach, loc, trang, lanDat]);
  useEffect(() => { tai(); }, [tai]);
  // làm mới ngầm khi còn đơn đang pha chế
  const conDangPha = !!kq?.data.some(d => d.trang_thai === 'dang_pha_che');
  useEffect(() => {
    if (!conDangPha) return undefined;
    const t = setInterval(() => { if (!document.hidden) tai(true); }, 15000);
    return () => clearInterval(t);
  }, [conDangPha, tai]);

  if (!daBiet) return <div className="bw-empty">Đang tải…</div>;
  if (!khach) {
    return (
      <>
        <h1 className="kt-h1">Đơn hàng của tôi</h1>
        <div className="bw-login-need">
          <p>Đăng nhập để xem các đơn bạn đã đặt trên web.</p>
          <div><button type="button" className="bw-cta kt-cta" onClick={() => moDangNhap('Vui lòng đăng nhập để xem đơn hàng của bạn.')}>Đăng nhập</button></div>
        </div>
      </>
    );
  }
  const ds = kq?.data ?? [];
  const tong = kq?.tong_so_ban_ghi ?? 0;
  return (
    <>
      <h1 className="kt-h1">Đơn hàng của tôi</h1>
      <div className="bw-tabs" role="group" aria-label="Lọc theo trạng thái">
        {LOC.map(([v, t]) => <button type="button" key={v || 'tat-ca'} className={`bw-tab${loc === v ? ' is-on' : ''}`} aria-pressed={loc === v} onClick={() => { setLoc(v); setTrang(1); setMoId(null); }}>{t}</button>)}
      </div>
      <div className="kt-ket-qua" aria-live="polite"><span>{dangTai && !kq ? 'Đang tải…' : `${tong} đơn hàng`}</span></div>
      {loi && <div className="bw-empty">{loi} <button type="button" className="bw-tab" style={{ marginLeft: 10 }} onClick={() => tai()}>Thử lại</button></div>}
      {!loi && !dangTai && ds.length === 0 && (
        <div className="bw-empty kt-trong"><p>{loc ? 'Không có đơn nào ở trạng thái này.' : 'Bạn chưa có đơn hàng nào.'}</p><Link className="bw-tab" to="/san-pham">Chọn món ngay</Link></div>
      )}
      <div className="kt-ds-don">
        {ds.map(d => <Don key={d.ma_hoa_don} d={d} mo={moId === d.ma_hoa_don} onMo={() => setMoId(moId === d.ma_hoa_don ? null : d.ma_hoa_don)} />)}
      </div>
      <PhanTrang trang={trang} moiTrang={MOI_TRANG} tong={tong} onDoi={n => { setTrang(n); setMoId(null); window.scrollTo({ top: 0 }); }} />
    </>
  );
}

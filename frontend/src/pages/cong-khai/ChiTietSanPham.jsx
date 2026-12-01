// Trang chi tiết sản phẩm (/san-pham/:ma): ảnh, giá (có giá gốc khi đang giảm), mô tả, chọn số lượng, thêm vào giỏ, món cùng danh mục.
import { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { layChiTietSanPham } from '../../api/cong-khai.api.js';
import { AnhSp, Tien, tien, useNapPhong, useThongBao } from './chung.jsx';
import { themVaoGio } from './gio.js';

export default function ChiTietSanPham() {
  const { ma } = useParams();
  const { khach, moDangNhap, moGioHang } = useOutletContext();
  const [sp, setSp] = useState(null);
  const [loi, setLoi] = useState(null);      // { status, thongBao }
  const [sl, setSl] = useState(1);
  const [thongBao, HopThongBao] = useThongBao();
  useNapPhong(sp?.ten_san_pham || 'Chi tiết sản phẩm');

  useEffect(() => {
    let huy = false;
    setSp(null); setLoi(null); setSl(1);
    layChiTietSanPham(ma).then(r => { if (!huy) setSp(r); }).catch(e => { if (!huy) setLoi({ status: e.status, thongBao: e.message }); });
    window.scrollTo({ top: 0 });
    return () => { huy = true; };
  }, [ma]);

  if (loi) {
    return (
      <div className="bw-empty">
        <p>{loi.status === 404 || loi.status === 400 ? 'Không tìm thấy sản phẩm này, có thể món đã ngừng bán.' : loi.thongBao}</p>
        <Link className="bw-tab" to="/san-pham">Xem tất cả sản phẩm</Link>
      </div>
    );
  }
  if (!sp) return <div className="bw-empty">Đang tải…</div>;

  const them = () => {
    if (!khach) return moDangNhap('Vui lòng đăng nhập để thêm món vào giỏ hàng.');
    const tong = themVaoGio(sp.ma_san_pham, sl);
    thongBao(`Đã thêm ${sl} ${sp.ten_san_pham} vào giỏ hàng (trong giỏ: ${tong})`);
  };
  const giam = sp.gia_ban - sp.gia_sau_giam;
  return (
    <>
      <nav className="kt-vet" aria-label="Đường dẫn">
        <Link to="/san-pham">Sản phẩm</Link><span aria-hidden="true">/</span>
        <Link to={`/san-pham?dm=${sp.ma_danh_muc}`}>{sp.ten_danh_muc}</Link><span aria-hidden="true">/</span>
        <span aria-current="page">{sp.ten_san_pham}</span>
      </nav>

      <div className="kt-ct">
        <AnhSp sp={sp} lon />
        <div className="kt-ct-tt">
          <p className="bw-card-cat">{sp.ten_danh_muc}</p>
          <h1 className="kt-h1 kt-h1-sp">{sp.ten_san_pham}</h1>
          <div className="kt-ct-gia">
            <span className="bw-price"><Tien v={sp.gia_sau_giam} /></span>
            {sp.co_giam_gia && <><s className="kt-gia-cu"><Tien v={sp.gia_ban} /></s><span className="kt-giam">Giảm {tien(giam)}</span></>}
          </div>
          <p className="kt-ct-mota">{sp.mo_ta || 'Món này chưa có mô tả.'}</p>
          <p className={`kt-tinh-trang${sp.con_hang ? '' : ' het'}`}>{sp.con_hang ? 'Còn hàng' : 'Tạm hết hàng, bạn vui lòng chọn món khác hoặc quay lại sau.'}</p>
          {sp.con_hang && (
            <div className="kt-mua">
              <div className="bw-qty" role="group" aria-label="Số lượng">
                <button type="button" aria-label="Giảm" disabled={sl <= 1} onClick={() => setSl(n => Math.max(1, n - 1))}>−</button>
                <span aria-live="polite">{sl}</span>
                <button type="button" aria-label="Tăng" disabled={sl >= 99} onClick={() => setSl(n => Math.min(99, n + 1))}>+</button>
              </div>
              <button type="button" className="bw-cta kt-cta" onClick={them}>Thêm vào giỏ · <Tien v={sp.gia_sau_giam * sl} /></button>
            </div>
          )}
          <button type="button" className="bw-link" onClick={moGioHang}>Xem giỏ hàng</button>
          {!khach && sp.con_hang && <p className="kt-goi-y">Bạn cần đăng nhập để thêm món vào giỏ và đặt hàng.</p>}
        </div>
      </div>

      {sp.lien_quan.length > 0 && (
        <section className="kt-lq" aria-label="Món cùng danh mục">
          <h2 className="kt-h2">Cùng danh mục {sp.ten_danh_muc}</h2>
          <div className="bw-grid">
            {sp.lien_quan.map(s => (
              <article key={s.ma_san_pham} className={`bw-card kt-the${s.con_hang ? '' : ' is-het'}`}>
                {s.co_giam_gia && <span className="bw-badge">Giảm giá</span>}
                <Link to={`/san-pham/${s.ma_san_pham}`} className="kt-the-lk"><AnhSp sp={s} /><div><h3 className="bw-card-name">{s.ten_san_pham}</h3></div></Link>
                <div className="bw-card-foot"><div className="bw-price"><Tien v={s.gia_sau_giam} />{s.co_giam_gia && <s><Tien v={s.gia_ban} /></s>}</div>{!s.con_hang && <span className="bw-card-cat">Hết hàng</span>}</div>
              </article>
            ))}
          </div>
        </section>
      )}
      <HopThongBao />
    </>
  );
}

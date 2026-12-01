// Xem nhanh một sản phẩm khi rê chuột qua dòng (chỉ đọc): giá, danh mục, trạng thái, khuyến mãi đang áp, công thức, số ly còn pha được.
// Muốn sửa thì bấm dòng đó (ghim) để mở panel sửa.
import { useNguon } from '../../hooks/useApi.js';
import { nguonCongThuc } from '../../api/san-pham.api.js';
import { soThuong, tien } from '../../utils/format.js';

export default function SanPhamXem({ sp, thongTinMenu, dangTaiMenu }) {
  const ct = useNguon(nguonCongThuc);
  const m = thongTinMenu; // phần tử của GET /san-pham/menu; không có nếu sản phẩm ngừng bán
  const congThuc = ct.data?.theoSp?.[sp.ma_san_pham];
  return (
    <aside className="the panel panel-xem panel-on-dinh" aria-label="Chi tiết sản phẩm (xem nhanh)">
      <div className="hang-dau">
        <div>
          <h2>{sp.ten_san_pham}</h2>
          <span className="goi-y">{sp.ten_danh_muc} · Mã sản phẩm: {sp.ma_san_pham}</span>
        </div>
        <span className={`chip ${sp.trang_thai === 'con_ban' ? 'chip-ok' : 'chip-off'}`}>{sp.trang_thai === 'con_ban' ? 'Đang bán' : 'Ngừng bán'}</span>
      </div>
      <dl className="cong-hd">
        <div><dt>Giá bán</dt><dd>{tien(sp.gia_ban)}</dd></div>
        {m && m.tong_giam_moi_ly > 0 && <div><dt>Giá sau khuyến mãi</dt><dd style={{ color: 'var(--ok-fg)' }}>{tien(m.gia_sau_giam)}</dd></div>}
      </dl>
      <section className="truong" aria-label="Mô tả">
        <span className="nhan">Mô tả</span>
        {sp.mo_ta ? <p style={{ margin: 0, whiteSpace: 'pre-line' }}>{sp.mo_ta}</p> : <p className="goi-y">Chưa có mô tả.</p>}
      </section>
      <section className="truong" aria-label="Khuyến mãi đang áp">
        <span className="nhan">Khuyến mãi đang áp</span>
        {!m ? <p className="goi-y">{sp.trang_thai === 'con_ban' && dangTaiMenu ? 'Đang tải…' : 'Không có'}</p>
          : m.khuyen_mai.length === 0 ? <p className="goi-y">Không có</p> : (
            <ul className="ds-doc">
              {m.khuyen_mai.map(k => <li key={k.ma_khuyen_mai}><span>{k.ten_khuyen_mai}</span><strong>−{tien(k.muc_giam_moi_ly)} / ly</strong></li>)}
            </ul>
          )}
      </section>
      <section className="truong" aria-label="Công thức">
        <span className="nhan">Công thức{m && m.so_ly_toi_da !== null ? ` · đủ nguyên liệu pha ${soThuong(m.so_ly_toi_da)} ly` : ''}</span>
        {ct.loading && !ct.data ? <p className="goi-y">Đang tải…</p>
          : ct.data?.daDu === false ? <p className="goi-y">Bấm vào dòng để xem công thức.</p>
          : congThuc?.length ? (
            <ul className="ds-doc">
              {congThuc.map(c => <li key={c.ma_nguyen_lieu}><span>{c.ten_nguyen_lieu}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{soThuong(c.dinh_luong)} {c.don_vi_tinh}</span></li>)}
            </ul>
          ) : <p className="goi-y">Chưa có công thức: không bị giới hạn theo tồn kho.</p>}
      </section>
      <p className="goi-y">Đang xem nhanh. Bấm vào dòng để sửa sản phẩm này.</p>
    </aside>
  );
}

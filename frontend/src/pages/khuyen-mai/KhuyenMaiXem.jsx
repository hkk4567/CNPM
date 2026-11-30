// Xem nhanh một khuyến mãi khi rê chuột qua dòng (chỉ đọc): mức giảm, thời gian, trạng thái, sản phẩm áp dụng, hiệu quả từ trước đến nay.
// Muốn sửa / gán sản phẩm thì bấm dòng đó (ghim) để mở panel.
import { useNguon } from '../../hooks/useApi.js';
import { nguonChiTietKhuyenMai, nguonHieuQuaKhuyenMai } from '../../api/khuyen-mai.api.js';
import { ngayGioNgan, soThuong, tien } from '../../utils/format.js';

export default function KhuyenMaiXem({ km, trangThai }) {
  const ct = useNguon(nguonChiTietKhuyenMai(km.ma_khuyen_mai));
  const hq = useNguon(nguonHieuQuaKhuyenMai(km.ma_khuyen_mai, {}));
  const sanPham = ct.data?.san_pham ?? [];
  const r = hq.data;
  const [lop, nhan] = trangThai[km.trang_thai];
  const o = (ten, giaTri) => <div className="so-lieu"><span>{ten}</span><strong>{giaTri}</strong></div>;
  return (
    <aside className="the panel panel-xem panel-on-dinh" aria-label="Chi tiết khuyến mãi (xem nhanh)">
      <div className="hang-dau">
        <div>
          <h2>{km.ten_khuyen_mai}</h2>
          <span className="goi-y">Mã khuyến mãi: {km.ma_khuyen_mai}</span>
        </div>
        <span className={`chip ${lop}`}>{nhan}</span>
      </div>
      <dl className="cong-hd">
        <div><dt>Mức giảm</dt><dd>{km.loai_giam === 'phan_tram' ? `${soThuong(km.gia_tri_giam)}%` : tien(km.gia_tri_giam)}</dd></div>
        <div><dt>Bắt đầu</dt><dd>{ngayGioNgan(km.ngay_bat_dau)}</dd></div>
        <div><dt>Kết thúc</dt><dd>{ngayGioNgan(km.ngay_ket_thuc)}</dd></div>
      </dl>
      <section className="truong" aria-label="Sản phẩm áp dụng">
        <span className="nhan">Sản phẩm áp dụng ({soThuong(km.so_san_pham)})</span>
        {ct.loading && !ct.data ? <p className="goi-y">Đang tải…</p> : sanPham.length === 0 ? <p className="goi-y">Chưa có sản phẩm nào.</p> : (
          <ul className="ds-doc">
            {sanPham.map(s => <li key={s.ma_san_pham}><span>{s.ten_san_pham}{s.trang_thai === 'ngung_ban' ? <span className="goi-y"> · ngừng bán</span> : null}</span><span>{tien(s.gia_ban)}</span></li>)}
          </ul>
        )}
      </section>
      <section className="truong" aria-label="Hiệu quả">
        <span className="nhan">Hiệu quả từ trước đến nay (hóa đơn đã thanh toán)</span>
        {r ? (
          <div className="luoi-so-lieu" aria-busy={hq.loading}>
            {o('Số hóa đơn', soThuong(r.so_hoa_don))}
            {o('Số ly áp mã', soThuong(r.so_luong_ban))}
            {o('Tiền đã giảm', tien(r.tong_tien_giam))}
            {o('Doanh thu sau giảm', tien(r.doanh_thu_sau_giam))}
          </div>
        ) : <p className="goi-y">{hq.error ? 'Không tải được hiệu quả.' : 'Đang tải…'}</p>}
      </section>
      <p className="goi-y">Đang xem nhanh. Bấm vào dòng để sửa, gán sản phẩm hoặc lọc hiệu quả theo ngày.</p>
    </aside>
  );
}

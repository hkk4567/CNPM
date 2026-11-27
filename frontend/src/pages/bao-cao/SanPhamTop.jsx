// Tab "Sản phẩm" của Báo cáo (bố cục chung HaiCotXepHang): TRÁI = danh sách top N sản phẩm xếp theo TỔNG THU, PHẢI = biểu đồ cột vẽ đúng các dòng của danh sách đó (cùng một mảng dữ liệu, cùng thứ tự: cột số 1 = dòng hạng 1).
// Khoảng thời gian là bộ lọc chung của trang Báo cáo (năm / quý / tháng / 3-6-9-12 tháng / từ ngày – đến ngày); top lấy từ ô "Hiển thị".
import { useNguon } from '../../hooks/useApi.js';
import { nguonTopSanPhamTheoThu } from '../../api/bao-cao.api.js';
import HaiCotXepHang from './HaiCotXepHang.jsx';
import { ChiSo, MAU } from '../../components/BieuDo.jsx';
import { soThuong, tien } from '../../utils/format.js';
import { thongBaoLoi } from '../../utils/loi.js';

export default function SanPhamTop({ loc, nhanKhoang }) {
  const bc = useNguon(nguonTopSanPhamTheoThu(loc));
  const ds = bc.data ?? []; // đã được máy chủ xếp theo doanh_thu giảm dần và cắt top
  const tongThu = ds.reduce((t, r) => t + r.doanh_thu, 0);
  const tongLy = ds.reduce((t, r) => t + r.so_luong, 0);
  const tieuDe = `Top ${loc.top} sản phẩm theo tổng thu`;
  // MỖI DÒNG BÊN TRÁI = MỘT CỘT BÊN PHẢI: nhãn trục X là hạng (1, 2, 3…), tên đầy đủ nằm ở bảng bên trái và ở chú giải khi rê chuột
  const ky = ds.map((r, i) => ({
    khoa: r.ma_san_pham, nhan: String(i + 1), gia: [r.doanh_thu],
    tip: { tieuDe: `${i + 1}. ${r.ten_san_pham}`, dong: [{ mau: MAU.chinh, nhan: 'Tổng thu', giaTri: tien(r.doanh_thu) }, { nhan: 'Số ly', giaTri: soThuong(r.so_luong) }] },
  }));

  return (
    <>
      {bc.error && <div className="banner banner-loi" role="alert"><span>{thongBaoLoi(bc.error)}</span><button type="button" className="link-nut" onClick={bc.reload}>Thử lại</button></div>}
      <div className={bc.loading && bc.data ? 'dang-tai' : undefined} aria-busy={bc.loading} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <ChiSo muc={[
          { nhan: 'Tổng thu (trong danh sách)', giaTri: tien(tongThu), phu: nhanKhoang },
          { nhan: 'Số ly (trong danh sách)', giaTri: soThuong(tongLy) },
          { nhan: 'Thu nhiều nhất', giaTri: ds[0]?.ten_san_pham ?? '—', phu: ds[0] ? tien(ds[0].doanh_thu) : undefined },
        ]} />
        {!ds.length ? <div className="the bang-rong">{bc.data ? 'Chưa có sản phẩm nào được bán trong khoảng này. Thử mở rộng khoảng thời gian.' : 'Đang tải…'}</div> : (
          <HaiCotXepHang
            tieuDe={tieuDe} tieuDeBieuDo="Tổng thu từng sản phẩm" ds={ds} khoaDong="ma_san_pham" ky={ky}
            cot={[
              { khoa: 'ten_san_pham', tieuDe: 'Sản phẩm', hienThi: r => <strong>{r.ten_san_pham}</strong> },
              { khoa: 'so_luong', tieuDe: 'Số ly', canPhai: true, hienThi: r => soThuong(r.so_luong), tong: () => soThuong(tongLy) },
              { khoa: 'doanh_thu', tieuDe: 'Tổng thu', canPhai: true, hienThi: r => tien(r.doanh_thu), tong: () => tien(tongThu) },
            ]}
            moTa={`${tieuDe}: ${ds.map((r, i) => `${i + 1}. ${r.ten_san_pham} ${tien(r.doanh_thu)}`).join('; ')}`}
            chuThich={`Xếp theo tổng thu (đã trừ khuyến mãi), chỉ tính hóa đơn đã thanh toán trong ${nhanKhoang.toLowerCase()}.`}
          />
        )}
      </div>
    </>
  );
}

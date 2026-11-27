// Ba báo cáo dạng xếp hạng dùng chung một khung: BC-03 doanh thu theo danh mục, BC-04 phương thức thanh toán, BC-06 theo nhân viên.
// Bố cục giống tab Sản phẩm (HaiCotXepHang): bảng bên trái, biểu đồ cột bên phải. Mỗi báo cáo là một cấu hình: gọi API nào, giá trị cột (so), cột của bảng (kèm tong), dải số liệu đầu trang.
import { useNguon } from '../../hooks/useApi.js';
import { nguonBaoCao, theoDanhMuc, theoNhanVien, theoPhuongThuc } from '../../api/bao-cao.api.js';
import { topKhach } from '../../api/khach-hang.api.js';
import HaiCotXepHang from './HaiCotXepHang.jsx';
import { ChiSo, MAU } from '../../components/BieuDo.jsx';
import { PHUONG_THUC, phanTram, soThuong, tien } from '../../utils/format.js';
import { thongBaoLoi } from '../../utils/loi.js';

const tong = (ds, k) => ds.reduce((t, r) => t + r[k], 0);
const dauBang = ds => ds[0];

export const CAU_HINH = {
  'danh-muc': {
    ma: 'doanh-thu-theo-danh-muc',
    tieuDe: () => 'Doanh thu theo danh mục', goi: loc => theoDanhMuc({ tu_ngay: loc.tu_ngay, den_ngay: loc.den_ngay }), khoa: 'ma_danh_muc',
    ten: r => r.ten_danh_muc, so: r => r.doanh_thu,
    tip: r => ({ tieuDe: r.ten_danh_muc, dong: [{ mau: MAU.chinh, nhan: 'Doanh thu', giaTri: tien(r.doanh_thu) }] }),
    cot: [{ khoa: 'ten_danh_muc', tieuDe: 'Danh mục', hienThi: r => <strong>{r.ten_danh_muc}</strong> }, { khoa: 'doanh_thu', tieuDe: 'Doanh thu', canPhai: true, hienThi: r => tien(r.doanh_thu), tong: ds => tien(tong(ds, 'doanh_thu')) }],
    chiSo: ds => [{ nhan: 'Tổng doanh thu', giaTri: tien(tong(ds, 'doanh_thu')) }, { nhan: 'Số danh mục có bán', giaTri: soThuong(ds.length) }, { nhan: 'Dẫn đầu', giaTri: dauBang(ds)?.ten_danh_muc ?? '—', phu: dauBang(ds) ? tien(dauBang(ds).doanh_thu) : undefined }],
    chuThich: 'Doanh thu tính từ từng dòng món (số lượng × đơn giá − giảm giá), nên tổng khớp với báo cáo doanh thu.',
    rong: 'Chưa có doanh thu theo danh mục trong khoảng này.',
  },
  'thanh-toan': {
    ma: 'phuong-thuc-thanh-toan',
    tieuDe: () => 'Doanh thu theo phương thức thanh toán', goi: loc => theoPhuongThuc({ tu_ngay: loc.tu_ngay, den_ngay: loc.den_ngay }), khoa: 'phuong_thuc',
    ten: r => PHUONG_THUC[r.phuong_thuc] ?? r.phuong_thuc, so: r => r.tong_tien,
    tip: (r, ds) => ({ tieuDe: PHUONG_THUC[r.phuong_thuc] ?? r.phuong_thuc, dong: [{ mau: MAU.chinh, nhan: 'Tổng tiền', giaTri: tien(r.tong_tien) }, { nhan: 'Số đơn', giaTri: soThuong(r.so_don) }, { nhan: 'Tỷ lệ', giaTri: phanTram(tong(ds, 'tong_tien') ? (r.tong_tien / tong(ds, 'tong_tien')) * 100 : 0) }] }),
    cot: [{ khoa: 'phuong_thuc', tieuDe: 'Phương thức', hienThi: r => <strong>{PHUONG_THUC[r.phuong_thuc] ?? r.phuong_thuc}</strong> }, { khoa: 'so_don', tieuDe: 'Số đơn', canPhai: true, tong: ds => soThuong(tong(ds, 'so_don')) }, { khoa: 'tong_tien', tieuDe: 'Tổng tiền', canPhai: true, hienThi: r => tien(r.tong_tien), tong: ds => tien(tong(ds, 'tong_tien')) }],
    chiSo: ds => [{ nhan: 'Tổng tiền', giaTri: tien(tong(ds, 'tong_tien')) }, { nhan: 'Số đơn', giaTri: soThuong(tong(ds, 'so_don')) }, { nhan: 'Dùng nhiều nhất', giaTri: dauBang(ds) ? (PHUONG_THUC[dauBang(ds).phuong_thuc] ?? dauBang(ds).phuong_thuc) : '—', phu: dauBang(ds) ? `${soThuong(dauBang(ds).so_don)} đơn` : undefined }],
    chuThich: 'Xếp theo tổng tiền. Hóa đơn cũ chưa ghi phương thức được tính là tiền mặt.',
    rong: 'Chưa có hóa đơn đã thanh toán trong khoảng này.',
  },
  'nhan-vien': {
    ma: 'doanh-thu-theo-nhan-vien',
    tieuDe: () => 'Doanh thu theo nhân viên', goi: loc => theoNhanVien({ tu_ngay: loc.tu_ngay, den_ngay: loc.den_ngay }), khoa: 'ma_nhan_vien',
    ten: r => r.ho_ten, so: r => r.doanh_thu,
    tip: r => ({ tieuDe: r.ho_ten, dong: [{ mau: MAU.chinh, nhan: 'Doanh thu', giaTri: tien(r.doanh_thu) }, { nhan: 'Số đơn', giaTri: soThuong(r.so_don) }, { nhan: 'Trung bình mỗi đơn', giaTri: r.so_don ? tien(r.doanh_thu / r.so_don) : '—' }] }),
    cot: [{ khoa: 'ho_ten', tieuDe: 'Nhân viên', hienThi: r => <strong>{r.ho_ten}</strong> }, { khoa: 'so_don', tieuDe: 'Số đơn', canPhai: true, tong: ds => soThuong(tong(ds, 'so_don')) }, { khoa: 'doanh_thu', tieuDe: 'Doanh thu', canPhai: true, hienThi: r => tien(r.doanh_thu), tong: ds => tien(tong(ds, 'doanh_thu')) }, { khoa: 'tb', tieuDe: 'TB/đơn', canPhai: true, hienThi: r => (r.so_don ? tien(r.doanh_thu / r.so_don) : '—'), tong: ds => (tong(ds, 'so_don') ? tien(tong(ds, 'doanh_thu') / tong(ds, 'so_don')) : '—') }],
    chiSo: ds => [{ nhan: 'Doanh thu', giaTri: tien(tong(ds, 'doanh_thu')) }, { nhan: 'Số đơn', giaTri: soThuong(tong(ds, 'so_don')) }, { nhan: 'Dẫn đầu', giaTri: dauBang(ds)?.ho_ten ?? '—', phu: dauBang(ds) ? tien(dauBang(ds).doanh_thu) : undefined }],
    chuThich: 'Doanh thu tính cho nhân viên nhập order của hóa đơn.',
    rong: 'Chưa có hóa đơn đã thanh toán trong khoảng này.',
  },
  'khach-hang': {
    ma: 'khach-hang-top', coTop: true,
    tieuDe: loc => `Top ${loc.top} khách hàng theo tổng chi tiêu`, goi: loc => topKhach({ tu_ngay: loc.tu_ngay, den_ngay: loc.den_ngay, top: loc.top }), khoa: 'ma_khach_hang',
    ten: r => r.ten, so: r => r.tong_chi_tieu,
    tip: r => ({ tieuDe: r.ten, dong: [{ mau: MAU.chinh, nhan: 'Tổng chi tiêu', giaTri: tien(r.tong_chi_tieu) }, { nhan: 'Số đơn', giaTri: soThuong(r.so_don) }, { nhan: 'Số điện thoại', giaTri: r.so_dien_thoai }] }),
    cot: [{ khoa: 'ten', tieuDe: 'Khách hàng', hienThi: r => <strong>{r.ten}</strong> }, { khoa: 'so_dien_thoai', tieuDe: 'Số điện thoại' }, { khoa: 'so_don', tieuDe: 'Số đơn', canPhai: true, tong: ds => soThuong(tong(ds, 'so_don')) }, { khoa: 'tong_chi_tieu', tieuDe: 'Tổng chi tiêu', canPhai: true, hienThi: r => tien(r.tong_chi_tieu), tong: ds => tien(tong(ds, 'tong_chi_tieu')) }],
    chiSo: ds => [{ nhan: 'Tổng chi tiêu (trong danh sách)', giaTri: tien(tong(ds, 'tong_chi_tieu')) }, { nhan: 'Số đơn (trong danh sách)', giaTri: soThuong(tong(ds, 'so_don')) }, { nhan: 'Chi nhiều nhất', giaTri: dauBang(ds)?.ten ?? '—', phu: dauBang(ds) ? tien(dauBang(ds).tong_chi_tieu) : undefined }],
    chuThich: 'Xếp theo tổng chi tiêu của hóa đơn đã thanh toán, đồng hạng thì ưu tiên nhiều đơn hơn. Khách vãng lai (không có số điện thoại) không được tính.',
    rong: 'Chưa có khách hàng nào thanh toán trong khoảng này.',
  },
};

export default function XepHang({ loc, cauHinh: c }) {
  const bc = useNguon(nguonBaoCao(c.ma, { tu_ngay: loc.tu_ngay, den_ngay: loc.den_ngay, ...(c.coTop ? { top: loc.top } : {}) }, () => c.goi(loc)));
  const ds = bc.data ?? [];
  const tieuDe = c.tieuDe(loc);
  // MỖI DÒNG BÊN TRÁI = MỘT CỘT BÊN PHẢI (cùng mảng ds, cùng thứ tự); nhãn trục X là hạng
  const ky = ds.map((r, i) => { const t = c.tip(r, ds); return { khoa: r[c.khoa], nhan: String(i + 1), gia: [c.so(r)], tip: { ...t, tieuDe: `${i + 1}. ${t.tieuDe}` } }; });

  return (
    <>
      {bc.error && <div className="banner banner-loi" role="alert"><span>{thongBaoLoi(bc.error)}</span><button type="button" className="link-nut" onClick={bc.reload}>Thử lại</button></div>}
      <div className={bc.loading && bc.data ? 'dang-tai' : undefined} aria-busy={bc.loading} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <ChiSo muc={c.chiSo(ds)} />
        {!ds.length ? <div className="the bang-rong">{bc.data ? `${c.rong} Thử mở rộng khoảng thời gian.` : 'Đang tải…'}</div> : (
          <HaiCotXepHang tieuDe={tieuDe} ds={ds} khoaDong={c.khoa} ky={ky} cot={c.cot} chuThich={c.chuThich}
                         moTa={`${tieuDe}: ${ds.map((r, i) => `${i + 1}. ${c.ten(r)}`).join('; ')}`} />
        )}
      </div>
    </>
  );
}

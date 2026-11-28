// Màn Khuyến mãi: 3 tab. "Theo sản phẩm" giảm giá từng ly (KM-01..07); "Theo hóa đơn" tự áp khi hóa đơn đủ điều kiện; "Voucher" do nhân viên nhập mã ở POS.
// Thứ tự giảm trên một hóa đơn: khuyến mãi sản phẩm -> 1 khuyến mãi hóa đơn tốt nhất -> 1 voucher (xem backend/src/modules/uu-dai-hoa-don).
import { Navigate, useParams } from 'react-router-dom';
import { NoiDungTab, VienTab } from '../../components/TabAn.jsx';
import TheoSanPham from './TheoSanPham.jsx';
import UuDaiHoaDon from './UuDaiHoaDon.jsx';

const TAB = [
  { khoa: 'san-pham', nhan: 'Theo sản phẩm' },
  { khoa: 'theo-hoa-don', nhan: 'Theo hóa đơn' },
  { khoa: 'voucher', nhan: 'Voucher' },
];

export default function KhuyenMai() {
  const { tab = 'san-pham' } = useParams();
  if (!TAB.some(t => t.khoa === tab)) return <Navigate to="/khuyen-mai" replace />;
  return (
    <>
      <div className="dau-trang"><div><h1>Khuyến mãi</h1><p>Trên một hóa đơn: giảm theo sản phẩm, rồi một khuyến mãi hóa đơn, rồi một voucher (nếu có).</p></div></div>
      <nav className="the-tab" aria-label="Các loại khuyến mãi">
        {TAB.map(t => <VienTab key={t.khoa} ma={`khuyen-mai/${t.khoa}`} to={t.khoa === 'san-pham' ? '/khuyen-mai' : `/khuyen-mai/${t.khoa}`} dangChon={t.khoa === tab}>{t.nhan}</VienTab>)}
      </nav>
      <NoiDungTab ma={`khuyen-mai/${tab}`}>
        {tab === 'san-pham' ? <TheoSanPham /> : <UuDaiHoaDon key={tab} loai={tab} />}
      </NoiDungTab>
    </>
  );
}

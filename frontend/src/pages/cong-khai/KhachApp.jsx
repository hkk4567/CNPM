// Ứng dụng phía khách (địa chỉ gốc /): trang chủ đặt hàng + các trang Sản phẩm, Chi tiết sản phẩm, Đơn hàng của tôi.
// Trang chủ có đầu trang riêng (bố cục theo hình thiết kế); các trang còn lại dùng chung KhachKhung.
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import DatHang from './DatHang.jsx';
import KhachKhung from './KhachKhung.jsx';

const SanPham = lazy(() => import('./SanPham.jsx'));
const ChiTietSanPham = lazy(() => import('./ChiTietSanPham.jsx'));
const DonHang = lazy(() => import('./DonHang.jsx'));

export default function KhachApp() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<DatHang />} />
          <Route element={<KhachKhung />}>
            <Route path="/san-pham" element={<SanPham />} />
            <Route path="/san-pham/:ma" element={<ChiTietSanPham />} />
            <Route path="/don-hang" element={<DonHang />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

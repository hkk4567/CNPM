// Điểm vào React. Một địa chỉ, hai ứng dụng:
//   /            -> trang khách (mặc định, ai vào cũng thấy): trang chủ, /san-pham, /san-pham/:ma, /don-hang
//   /quan-ly/... -> web quản lý (nhân viên/quản lý đăng nhập)
// Chuyển giữa hai bên là tải trang lại; mã mỗi bên tách riêng (lazy) nên khách không phải tải mã quản lý.
import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/index.css';

const laQuanLy = /^\/quan-ly(\/|$)/.test(window.location.pathname);
const QuanLy = lazy(() => import('./App.jsx'));
const Khach = lazy(() => import('./pages/cong-khai/KhachApp.jsx'));

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Suspense fallback={null}>
      {laQuanLy
        ? <BrowserRouter basename="/quan-ly"><QuanLy /></BrowserRouter>
        : <Khach />}
    </Suspense>
  </React.StrictMode>,
);

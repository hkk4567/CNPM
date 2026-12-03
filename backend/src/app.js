// Tạo Express app (tách khỏi server.js để test bằng supertest không cần mở cổng).
const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const routes = require('./routes');
const theoDoiGhi = require('./middlewares/theo-doi-ghi');
const { khongTimThay, xuLyLoi } = require('./middlewares/xu-ly-loi');

function taoApp() {
  const app = express();
  app.disable('x-powered-by');
  // exposedHeaders: web chạy ở cổng khác (5173) chỉ đọc được X-Phien-Ban nếu được liệt kê ở đây
  app.use(cors({ origin: env.corsOrigin, exposedHeaders: ['X-Phien-Ban', 'Content-Disposition'] }));
  app.use(express.json({ limit: '100kb' }));
  // Ảnh sản phẩm: công khai (khách chưa đăng nhập vẫn xem menu). Tên file có chuỗi ngẫu nhiên nên cache được lâu.
  app.use('/uploads', express.static(env.uploadDir, { maxAge: '30d', immutable: true, index: false, dotfiles: 'ignore' }));
  app.use('/api', theoDoiGhi, routes);
  app.use(khongTimThay);
  app.use(xuLyLoi);
  return app;
}

module.exports = { taoApp };

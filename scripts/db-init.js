// scripts/db-init.js – dựng lại CSDL trên MySQL/MariaDB (XAMPP). CẢ HAI chế độ đều XÓA và tạo lại toàn bộ bảng.
// Chạy: cd backend && npm install && cp .env.example .env
//   npm run db:init   -> schema.sql + seed.sql + du-lieu-bo-sung.sql (DỮ LIỆU DEMO đầy đủ: 30 món, 10 nhân viên, hóa đơn lịch sử...)
//   npm run db:test   -> schema.sql + seed.sql (CHỈ dữ liệu mẫu tối thiểu; các file trong backend/tests giả định đúng bộ này)
// Tùy chọn trực tiếp: node ../scripts/db-init.js [--chi-mau | --schema-only]
const fs = require('fs');
const path = require('path');
const req = require('module').createRequire(path.join(__dirname, '..', 'backend', 'package.json'));
req('dotenv').config({ path: path.join(__dirname, '..', 'backend', '.env') });
const mysql = req('mysql2/promise');

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
    charset: 'utf8mb4',
  });
  const dir = path.join(__dirname, '..', 'database');
  const arg = process.argv.slice(2);
  const files = arg.includes('--schema-only') ? ['schema.sql']
    : arg.includes('--chi-mau') ? ['schema.sql', 'seed.sql']
    : ['schema.sql', 'seed.sql', 'du-lieu-bo-sung.sql'];
  for (const f of files) {
    await conn.query(fs.readFileSync(path.join(dir, f), 'utf8'));
    console.log('Đã chạy', f);
  }
  await conn.end();
})().catch(e => { console.error('Lỗi:', e.message); process.exit(1); });

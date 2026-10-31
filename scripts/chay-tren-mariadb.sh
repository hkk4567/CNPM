#!/usr/bin/env bash
# Thử backend trên CSDL THẬT (MariaDB, cùng loại với XAMPP) trong môi trường Linux không có sẵn MySQL.
# Làm: cài mariadb-server (nếu thiếu), khởi động, nạp schema.sql + seed.sql, tạo user 'cafe', chạy đối chiếu collation, toàn bộ test backend,
# và gọi thử GET /api/kho/cong-thuc so với từng /cong-thuc/:ma. Dùng: bash scripts/chay-tren-mariadb.sh   (chạy từ thư mục gốc dự án, cần quyền root)
# Trên máy bạn dùng XAMPP thì KHÔNG cần script này: bật MySQL, import schema.sql + seed.sql, rồi `node scripts/kiem-tra-collation.js` và `cd backend && npm test`.
set -e
GOC="$(cd "$(dirname "$0")/.." && pwd)"
command -v mariadbd >/dev/null || { apt-get update -qq; apt-get install -y -qq mariadb-server; }
mkdir -p /run/mysqld && chown mysql:mysql /run/mysqld
mysql -uroot -e 'select 1' >/dev/null 2>&1 || { (nohup mysqld_safe --bind-address=127.0.0.1 >/tmp/mysqld.log 2>&1 &); for i in $(seq 1 30); do mysql -uroot -e 'select 1' >/dev/null 2>&1 && break; sleep 1; done; }
mysql -uroot --default-character-set=utf8mb4 < "$GOC/database/schema.sql"; mysql -uroot --default-character-set=utf8mb4 < "$GOC/database/seed.sql"
mysql -uroot -e "CREATE USER IF NOT EXISTS 'cafe'@'127.0.0.1' IDENTIFIED BY 'cafe123'; CREATE USER IF NOT EXISTS 'cafe'@'localhost' IDENTIFIED BY 'cafe123'; GRANT ALL ON cafe_management.* TO 'cafe'@'127.0.0.1'; GRANT ALL ON cafe_management.* TO 'cafe'@'localhost';"
export DB_HOST=127.0.0.1 DB_PORT=3306 DB_USER=cafe DB_PASSWORD=cafe123 DB_NAME=cafe_management JWT_SECRET=thu JWT_EXPIRES_IN=8h PORT=3000 CORS_ORIGIN=http://localhost:5173
echo '== 1. collation'; node "$GOC/scripts/kiem-tra-collation.js" | tail -4 || true
echo '== 2. test backend (toàn bộ, tuần tự)'; (cd "$GOC/backend" && node --test --test-concurrency=1 2>&1 | grep -E '^# (tests|pass|fail)|^not ok')
mysql -uroot --default-character-set=utf8mb4 < "$GOC/database/schema.sql"; mysql -uroot --default-character-set=utf8mb4 < "$GOC/database/seed.sql"   # test làm bẩn dữ liệu -> nạp lại
echo '== 3. GET /kho/cong-thuc so với từng sản phẩm'
(cd "$GOC/backend" && node src/server.js >/tmp/be.log 2>&1 & echo $! >/tmp/be.pid); sleep 3
node -e '
const g=(p,t)=>fetch("http://localhost:3000/api"+p,{headers:t?{Authorization:"Bearer "+t}:{}}).then(r=>r.json());
(async()=>{const t=(await fetch("http://localhost:3000/api/auth/dang-nhap",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({ten_dang_nhap:"quanly",mat_khau:"Quanly@123"})}).then(r=>r.json())).data.token;
const tc=(await g("/kho/cong-thuc",t)).data; console.log("da_du",tc.da_du,"so san pham co cong thuc",tc.cong_thuc.length);
for(const c of tc.cong_thuc){const r=(await g("/kho/cong-thuc/"+c.ma_san_pham,t)).data.nguyen_lieu; console.log("sp",c.ma_san_pham,JSON.stringify(r)===JSON.stringify(c.nguyen_lieu)?"KHOP":"LECH");}})()'
kill "$(cat /tmp/be.pid)" 2>/dev/null || true

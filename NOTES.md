# Ghi chú dự án – Hệ thống quản lý quán cà phê

## Quyết định công nghệ (người dùng chốt)
- Node.js cho cả backend và frontend; XAMPP (MySQL/MariaDB) làm cơ sở dữ liệu.
- Đề xuất (chờ duyệt): backend Express + mysql2 (SQL thuần) + JWT/bcrypt + zod; frontend React + Vite + React Router; test node:test + supertest.

## Bước 1 – Kiến trúc thư mục (đã làm)
- scripts/scaffold.js dựng khung (chạy lại an toàn, không ghi đè): `node scripts/scaffold.js`
- Quy ước: tên thư mục/file tiếng Việt không dấu, kebab-case, khớp tên bảng/cột trong ERD.
- Mỗi module backend có 5 file: routes, controller, service, repository, schema; test ở backend/tests/<module>.test.js.
- Module khác nhau gọi nhau qua service, không gọi thẳng repository của nhau (ví dụ hoa-don gọi khuyen-mai.service, kho.service, khach-hang.service trong cùng một transaction).
- docs/: bản sao 2 file Word + ERD; build_doc.js và build_plan_doc.js (script sinh 2 file Word) cũng nằm trong docs/. Bản gốc còn ở ../cafe_spec/.
- Chạy lại script sinh Word: `cd docs && node build_doc.js && node build_plan_doc.js`


## Xác nhận của người dùng
- Dùng SQL thuần (mysql2) trên XAMPP, không dùng ORM.

## Bước 2 – CSDL (đã làm, đã chạy thử)
- database/schema.sql: 16 bảng InnoDB utf8mb4 từ ERD; index cho FK và thoi_gian_tao; UNIQUE: so_dien_thoai (KhachHang), ten_dang_nhap, TaiKhoan.ma_nhan_vien (1-1), ten_danh_muc, ten_nguyen_lieu; CHECK (số lượng >= 1, % <= 100, ngày bắt đầu < kết thúc...); có DROP TABLE đầu file (chỉ dùng khi dev).
- database/seed.sql: 4 danh mục, 8 sản phẩm, 3 ca, 4 nhân viên, 3 tài khoản, 3 khách, 6 nguyên liệu, 11 dòng công thức, 3 khuyến mãi (1 đã hết hạn), phân công mẫu.
- Tài khoản mẫu: admin/Admin@123, quanly/Quanly@123, nhanvien/Nhanvien@123 (đổi trước khi nộp).
- database/verify.sql: kiểm tra schema + SQL cốt lõi, ROLLBACK cuối; kỳ vọng đúng 6 dòng ERROR.
- scripts/db-init.js: chạy schema + seed (cần cd backend && npm install && cp .env.example .env).
- scripts/hash-password.js: tạo băm bcrypt cho seed (đã dùng để sinh 3 băm trong seed.sql).
- backend/package.json: mysql2, dotenv, bcryptjs ^2.4.3 (CommonJS).
- Đã test trên MariaDB 10.11 (sandbox, cùng họ với XAMPP): chạy db-init 2 lần OK; verify.sql ra đúng kỳ vọng (khuyến mãi 2500, tổng 81200, điểm 20, kho 4940/3910, ROLLBACK giữ nguyên dữ liệu, 6 lỗi ràng buộc).
- CHƯA test trên XAMPP thật của người dùng.

## Quyết định cần người dùng duyệt
1. giam_gia trong ChiTietHoaDon = TỔNG số tiền giảm của dòng (không phải mỗi ly); SQL thanh toán dùng so_luong*don_gia - giam_gia.
2. [ĐÃ CHỐT] Tồn kho KHÔNG được âm; thiếu nguyên liệu để pha món thì báo (xem mục Bước 2b).
3. so_thu_tu reset mỗi ngày: schema chưa ràng buộc UNIQUE (ngày, so_thu_tu); xử lý trong service bằng transaction (SELECT ... FOR UPDATE).
4. Xóa hóa đơn/chi tiết: FK dùng RESTRICT mặc định; chỉ KhuyenMaiSanPham xóa theo khuyến mãi (CASCADE).


## Bước 2b – Quy tắc "tồn kho không âm" (người dùng chốt)
- Yêu cầu: nếu nguyên liệu hiện có không đủ pha 1 ly thì báo không đủ nguyên liệu (ví dụ cần 5g, còn 4g).
- schema.sql: thêm CHECK ck_nl_ton (so_luong_ton >= 0) = chốt chặn cuối ở CSDL.
- Kiểm tra 2 lớp: (1) khi tạo/sửa order (POS-02/03/04) báo sớm; (2) khi thanh toán (POS-08) kiểm tra lại trong transaction, thiếu thì ROLLBACK. Lý do: nhiều order đang mở có thể cùng dùng một nguyên liệu, kho chỉ trừ lúc thanh toán.
- Lỗi chuẩn: HTTP 409, loi = KHONG_DU_NGUYEN_LIEU, chi_tiet[] = {ten_nguyen_lieu, don_vi_tinh, so_luong_ton, can_dung, con_thieu}. Thông báo mẫu: "Không đủ nguyên liệu: Cà phê bột cần 20 g, còn 4 g (thiếu 16 g)".
- POS-01 (menu) trả thêm so_ly_toi_da = MIN(FLOOR(so_luong_ton / dinh_luong)); sản phẩm chưa có công thức thì không giới hạn.
- SQL mẫu nằm ở docs (Phụ lục A.3, A.4) và database/verify.sql (mục [6], [7]).
- verify.sql giờ kỳ vọng đúng 7 dòng ERROR; đã chạy: so_ly_toi_da = 250/133/133/16, thiếu cà phê bột 16g, trừ kho thẳng bị ck_nl_ton chặn (tồn vẫn 4).
- Đã sửa docs/build_doc.js và sinh lại docs/Dac_ta_tinh_nang_quan_ly_quan_ca_phe.docx (9 trang). Chạy lại: cd docs && node build_doc.js
- Lưu ý: bản Word trong ../cafe_spec/ là bản cũ (chưa có quy tắc này); dùng bản trong cafe_management/docs/.
- Giới hạn đã biết: kiểm tra lúc nhập order chỉ so với tồn hiện tại, chưa trừ phần nguyên liệu các order đang mở khác đang "giữ"; thanh toán mới là chốt cuối.
- Chưa test trên XAMPP thật của người dùng.


## Bước 3 – Nền backend + AUTH-01 (đã làm, đã test)
- Stack chốt: Express 5, mysql2 (SQL thuần), jsonwebtoken, bcryptjs ^2.4.3, zod 4, cors, dotenv; test: node:test + supertest. Node >= 20.
- Chạy: cd backend && npm install && cp .env.example .env (sửa DB_PASSWORD nếu root có mật khẩu, đổi JWT_SECRET) && npm run db:init && npm start. Kiểm tra: http://localhost:3000/api/health
- Test: cd backend && npm test (cần MySQL bật + đã db:init). Kết quả: 21/21 qua trên MariaDB 10.11 (sandbox). Smoke test curl thật: health, đăng nhập, /toi, sai mật khẩu đều đúng.
- File chính: config/env.js, config/db.js, utils/{loi-nghiep-vu,phan-hoi,phan-trang,transaction}.js, middlewares/{validate,xac-thuc,phan-quyen,xu-ly-loi}.js, modules/auth/*, routes.js, app.js, server.js.
- API: POST /api/auth/dang-nhap (AUTH-01), GET /api/auth/toi (thêm ngoài đặc tả, để frontend lấy thông tin người đăng nhập), GET /api/health.
- Quy ước phản hồi: { ok:true, data } | danh sách: data là mảng + tong_so_ban_ghi, trang, moi_trang | lỗi { ok:false, loi, thong_bao, chi_tiet? }.
- Quyết định thiết kế: (1) xacThucToken tra lại CSDL mỗi request -> đổi quyền/cho nghỉ việc có hiệu lực ngay (tốn 1 truy vấn/request, chấp nhận được); (2) sai tên và sai mật khẩu trả cùng 1 lỗi, so sánh bcrypt giả khi không có tài khoản; (3) khóa tài khoản nghỉ việc chỉ báo SAU khi đúng mật khẩu (403 TAI_KHOAN_BI_KHOA); (4) loi.khongDuNguyenLieu() dựng sẵn thông báo chuẩn (ví dụ "cần 5 g, còn 4 g (thiếu 1 g)").
- Giới hạn đã biết: chưa chống dò mật khẩu (rate limit), đề xuất thêm sau; token hết hạn sau JWT_EXPIRES_IN (8h).
- Đã sửa scaffold.js và .env.example (thêm CORS_ORIGIN).
- Chưa test trên XAMPP thật của người dùng; package-lock.json sẽ do `npm install` của người dùng tạo.


## Đóng gói
- scripts/make-zip.sh tạo ../cafe_management.zip (bỏ node_modules, .env, dist, log). Chạy: bash scripts/make-zip.sh
- QUY ƯỚC GIAO FILE (người dùng yêu cầu): sau MỖI bước, cập nhật trực tiếp trong thư mục dự án, ghi NOTES.md, rồi đóng gói lại zip và gửi.
- Lịch sử zip: giao sau Bước 3; giao lại sau Bước 4 (gồm module san-pham); giao lại sau Bước 5 (gồm module hoa-don); giao lại sau Bước 6a (chỉnh sửa order); giao lại sau khi sửa lỗi 2 test (6a-fix); giao lại sau Bước 6b (thanh toán); giao lại sau đổi quy tắc kho (6b-kho).

## Bước 4 – Module san-pham (đã làm, đã test)
- Phạm vi: SP-01..SP-05 (danh mục + sản phẩm; trong backlog gộp chung là "SP-01", 5 điểm) và POS-01 (menu). Đã thêm mục 3.1 vào đặc tả, đánh số lại các mục 3.x (POS thành 3.2...).
- API: GET/POST /api/danh-muc, PUT/DELETE /api/danh-muc/:ma | GET /api/san-pham/menu (A/Q/N) | GET/POST /api/san-pham, GET/PATCH/DELETE /api/san-pham/:ma (A/Q). Danh mục xem được bởi mọi quyền; ghi: A/Q.
- Menu: chỉ con_ban; trả so_ly_toi_da = MIN(FLOOR(ton / dinh_luong)) (null = chưa có công thức = không giới hạn) và du_nguyen_lieu (false khi so_ly_toi_da = 0). gia_sau_giam / ma_khuyen_mai CHƯA có: bổ sung ở Sprint 3 cùng module khuyen-mai (không trả giá trị giả).
- Quyết định: (1) sản phẩm đã bán không xóa được -> 409 SAN_PHAM_DA_BAN, dùng trang_thai = ngung_ban; (2) xóa sản phẩm chưa bán xóa kèm CongThuc + KhuyenMaiSanPham trong 1 transaction (FOR UPDATE; bắt thêm lỗi 1451 nếu có order chen vào); (3) sửa dùng PATCH (gửi trường nào đổi trường đó, rỗng -> 400); (4) gia_ban phải là số (chuỗi "5000" bị từ chối); (5) tu_khoa tìm không phân biệt dấu (collation utf8mb4_unicode_ci), thoát ký tự % và _.
- Test: backend/tests/san-pham.test.js (8 test mới). Tổng 29/29 qua, chạy 2 lần liên tiếp không db:init vẫn qua, không để lại dữ liệu thừa (đã kiểm tra: không còn dòng TEST_, tồn Trân châu về 800, nhân viên 4 vẫn nghi_viec).
- Chạy lại: cd backend && npm test. Sinh lại Word: cd docs && node build_doc.js.
- Lỗi gặp khi làm: script sinh Word bị lỗi dấu nháy ở dòng SP-03 (tui viết sai), đã sửa và build lại.
- Chưa test trên XAMPP thật của người dùng; chưa có package-lock.json.


## Bước 5 – Module hoa-don: POS-02 + POS-10 (đã làm, đã test) – kết thúc Sprint 1
- API: POST /api/hoa-don (tạo order, 201) và GET /api/hoa-don (danh sách) – mọi quyền A/Q/N. POS-03..09, POS-11 làm ở Sprint 2 (chưa có GET /api/hoa-don/:ma).
- POS-02: kiểm tra theo thứ tự (1) sản phẩm tồn tại (404) và còn bán (400 SAN_PHAM_NGUNG_BAN), (2) khách tồn tại (404), (3) đủ nguyên liệu cho TẤT CẢ dòng gộp lại (409 KHONG_DU_NGUYEN_LIEU), (4) ghi trong transaction. ma_nhan_vien lấy từ token (bỏ qua nếu client gửi). don_gia chụp lại lúc đặt; giam_gia = 0, ma_khuyen_mai = NULL cho đến Sprint 3. Cùng sản phẩm nhiều dòng (ghi chú khác) được phép.
- so_thu_tu (reset mỗi ngày): withTransaction nhận thêm tùy chọn { khoa } = GET_LOCK giữ suốt transaction (lấy trước BEGIN, nhả sau COMMIT/ROLLBACK); test 8 order đồng thời cho so_thu_tu duy nhất và liên tiếp. Nếu không lấy được khóa sau 10 giây: 503 HE_THONG_BAN.
- POS-10: ngay (YYYY-MM-DD hợp lệ, mặc định hôm nay), trang_thai, ma_nhan_vien, phân trang (mặc định 50, tối đa 200); sắp so_thu_tu tăng dần; so_mon = tổng số ly; tong_tien = số đã chốt nếu da_thanh_toan, ngược lại tạm tính từ dòng. Nhân viên xin ngày khác hôm nay: 403 (xin đúng hôm nay vẫn được).
- Ranh giới module: hoa-don chỉ gọi qua service: san-pham.service.layNhieuSanPham, khach-hang.service.layKhachHang, kho.service.kiemTraDuNguyenLieu (hàm thuần tinhThieu có test riêng). Ba hàm này đặt sẵn trong module của chúng, phần còn lại của các module đó làm ở Sprint 2-3.
- Thêm loi.yeuCauSai (400 có mã riêng). Sửa đặc tả (POS-02, POS-10) và sinh lại Word (10 trang). Chạy lại: cd docs && node build_doc.js
- Test: 45/45 qua (29 cũ + 16 mới), chạy 3 lần liên tiếp không db:init vẫn qua, không để lại dữ liệu thừa. Tự rà lại và sửa 1 lỗi tiềm ẩn: test hoa-don lúc đầu đổi giá sản phẩm MẪU, có thể làm hỏng test menu chạy song song -> đã chuyển sang dùng sản phẩm riêng TEST_HD_SP. Quy ước: dữ liệu test tạm đặt tên TEST_<MODULE>_..., mỗi file chỉ dọn dữ liệu của mình; test menu bỏ qua mọi tên bắt đầu TEST_.
- Smoke test curl thật: POST (tổng 93.000đ, 2 dòng) và GET danh sách đều đúng; đã dọn dữ liệu thử.
- Giới hạn đã biết: (a) kiểm tra nguyên liệu lúc đặt chỉ so tồn hiện tại, thanh toán (Sprint 2) mới là chốt cuối; (b) thoi_gian_tao trả dạng ISO (mysql2 đổi sang UTC khi serialize): giao diện cần hiển thị theo giờ địa phương; (c) GET_LOCK dùng chung toàn máy chủ MySQL nhưng tên khóa đã gắn tên CSDL.
- Chưa test trên XAMPP thật của người dùng.

## Bước 6a – Chỉnh sửa order: POS-03, 04, 05, 07, 09 (đã làm, đã test)
- API (đều A/Q/N): POST /api/hoa-don/:ma/dong (POS-03, 201) | PATCH /api/hoa-don/:ma/dong/:ma_chi_tiet (POS-04) | DELETE /api/hoa-don/:ma/dong/:ma_chi_tiet (POS-05) | PATCH /api/hoa-don/:ma/trang-thai {trang_thai_moi} (POS-07) | POST /api/hoa-don/:ma/huy (POS-09). Đường dẫn lồng theo hóa đơn để dòng phải thuộc đúng hóa đơn (sai -> 404).
- Mọi thao tác chạy trong transaction và KHÓA dòng HoaDon (SELECT ... FOR UPDATE) trước, rồi mới kiểm tra trạng thái. Lý do: sửa và thanh toán (6b) cùng lúc trên một hóa đơn không xen kẽ được. Hóa đơn da_thanh_toan/huy: 409 HOA_DON_DA_DONG cho mọi thao tác.
- POS-03: luôn thêm dòng MỚI; kiểm tra nguyên liệu cho TOÀN BỘ order sau khi thêm. POS-04: chỉ kiểm tra kho khi TĂNG số lượng (giảm số lượng và đổi ghi chú luôn được, kể cả khi kho đã tụt thấp); đổi số lượng giữ nguyên mức giảm mỗi ly (giam_gia tính lại theo tỷ lệ, Sprint 3 sẽ tính từ khuyến mãi); ghi_chu null/rỗng = xóa. POS-05: không xóa dòng cuối (409 KHONG_XOA_DONG_CUOI). POS-07: dang_pha_che -> da_phuc_vu; dang_pha_che/da_phuc_vu -> huy; không quay ngược; chuyển sang da_thanh_toan bị từ chối (409 CHUYEN_TRANG_THAI_KHONG_HOP_LE, phải dùng thanh toán). POS-09 = POS-07 với đích huy; không đụng kho.
- Test mới: tests/hoa-don-sua.test.js (13 test, dữ liệu riêng TEST_HS_*). Có test 4 yêu cầu thêm dòng đồng thời trên 1 order: kho đủ đúng 2 -> đúng 2 thành công, 2 bị 409. Tổng 58/58 qua; chạy 5 lần liên tiếp không db:init đều qua; không để lại dữ liệu thừa.
- Sửa test cũ: hoa-don.test không còn đòi so_thu_tu "liên tiếp" (file test khác chạy song song có thể chen order vào), thay bằng kiểm tra không trùng trên TOÀN BỘ hóa đơn trong ngày.
- Đặc tả: sửa POS-03/04/05/07/09; thêm Phụ lục B (danh sách API đã cài đặt, sẽ cập nhật theo từng bước); Word 11 trang.
- Còn thiếu so với Sprint 2 (xếp vào 6b và sau): POS-08 thanh toán (chốt tiền, cộng điểm, trừ kho), POS-11 xem/in bill (GET /api/hoa-don/:ma), POS-06 gắn khách theo SĐT, KH-01..KH-04.
- Chưa test trên XAMPP thật của người dùng.

## Sửa lỗi 2 test fail trên máy người dùng (6a-fix)
- Hiện tượng (báo từ máy Windows + XAMPP): 2 test của tests/hoa-don.test.js fail: "tạo order: kiểm tra đầu vào" (16 !== 15) và "không đủ nguyên liệu" (18 !== 17). Các test còn lại qua. Ngoài ra thấy máy người dùng có thêm file stub tests/bao-cao|khach-hang|khuyen-mai|nhan-su.test.js (rỗng, qua bình thường).
- NGUYÊN NHÂN: các file test chạy SONG SONG (mặc định của node --test) trên cùng một CSDL. hoa-don.test.js đếm hóa đơn của TOÀN BẢNG trước/sau một yêu cầu thất bại; hoa-don-sua.test.js (thêm ở 6a) tạo order cùng lúc nên số đếm lệch 1. Đây là lỗi của TEST, không phải của mã nguồn (hóa đơn không bị tạo sai).
- TỰ NHẬN LỖI: ở 6a tui báo "chạy 5 lần đều qua" nhưng đó chỉ là may về thời điểm (máy tui nhanh hơn, hai file ít chạm nhau); lỗi chắc chắn tồn tại. Đã tái hiện chắc chắn bằng scripts/stress-hoa-don.sh (tiến trình giả thêm hóa đơn liên tục): trước khi sửa 3/3 lần đều fail, sau khi sửa 0/3.
- SỬA: hoa-don.test.js tạo NHÂN VIÊN + TÀI KHOẢN RIÊNG (TEST_HD_NV / test_hd_nv, tự dọn) và đếm hóa đơn theo nhân viên đó; 3 test dùng đếm đều đặt order bằng tài khoản riêng. Không đổi mã nguồn backend.
- Kiểm chứng: cả bộ 58/58 qua 5 lần liền KHI đang có tiến trình gây nhiễu + 3 lần không nhiễu; không còn dữ liệu thừa (NhanVien 4, TaiKhoan 3, HoaDon 0).
- QUY ƯỚC TEST MỚI: mỗi file test chỉ được đếm/khẳng định trên dữ liệu CỦA MÌNH (sản phẩm/nguyên liệu/nhân viên riêng, tên TEST_<MODULE>_...), không đếm toàn bảng dùng chung, không giả định số liệu tuyệt đối trên bảng có file khác ghi. Cách tự kiểm tra sau này: chạy scripts/stress-hoa-don.sh ở một cửa sổ, npm test ở cửa sổ khác.
- Chưa chạy lại trên XAMPP thật sau khi sửa: nhờ người dùng chạy lại npm test (kỳ vọng 58/58).

## Bước 6b – Thanh toán POS-08 + xem/in hóa đơn POS-11 (đã làm, đã test)
- API (A/Q/N): POST /api/hoa-don/:ma/thanh-toan {phuong_thuc_thanh_toan: tien_mat|chuyen_khoan|vi} -> { hoa_don, diem_cong, diem_hien_tai, canh_bao_kho[] } | GET /api/hoa-don/:ma (hóa đơn đầy đủ để in bill).
- Thanh toán = MỘT transaction, thứ tự khóa cố định HoaDon -> NguyenLieu (mã tăng dần) -> KhachHang: (1) khóa hóa đơn, còn mở mới tiếp (đã thanh toán/đã hủy: 409 HOA_DON_DA_DONG); (2) tong_tien = tổng (so_luong*don_gia - giam_gia); (3) kho.service.truKho: khóa nguyên liệu, đọc lại tồn mới nhất, kiểm tra đủ (thiếu: 409 KHONG_DU_NGUYEN_LIEU + ROLLBACK, không trừ dở dang), rồi trừ; CHECK ck_nl_ton là chốt chặn cuối (lỗi 4025 MariaDB / 3819 MySQL8 được đổi thành 409); (4) ghi da_thanh_toan (UPDATE có điều kiện chưa thanh toán); (5) khách thành viên: điểm += FLOOR(tong_tien / 10000) (hằng số DIEM_MOI_VND trong hoa-don.service).
- canh_bao_kho: nguyên liệu vừa trừ mà tồn <= muc_ton_toi_thieu. diem_hien_tai = null với khách vãng lai.
- Dạng hóa đơn trả về (POST/PATCH/GET): thêm tong_tien_hang, tong_giam_gia, tong_tien_tam_tinh (luôn tính từ dòng) và tong_tien (số đã chốt; null cho tới khi thanh toán). Danh sách POS-10 vẫn trả tong_tien = đã chốt nếu đã thanh toán, ngược lại tạm tính.
- QUYẾT ĐỊNH TUI TỰ ĐẶT (ngoài đặc tả, dễ đổi): POS-11 nhân viên chỉ xem hóa đơn tạo HÔM NAY (403 nếu cũ hơn), cùng quy tắc với POS-10, để nhân viên không vòng qua giới hạn bằng cách gọi theo mã. Quản lý/admin xem mọi ngày.
- Test mới: tests/hoa-don-thanh-toan.test.js (14 test, dữ liệu riêng TEST_TT_*): chốt tiền sau khi sửa, giảm giá, 3 phương thức, điểm cộng dồn/làm tròn xuống, khách vãng lai, thanh toán 2 lần, hủy rồi trả, kho tụt, tất cả-hoặc-không (thiếu NL2 thì NL1 không bị trừ), 2 thanh toán đồng thời cùng nguyên liệu (đúng 1 thành công, tồn không âm), 4 lần bấm đồng thời (đúng 1 hiệu lực, kho và điểm tính 1 lần), sửa+trả đồng thời, xem hóa đơn (+quyền hôm nay).
- Kiểm tra chất lượng test: thử ĐỘT BIẾN bỏ FOR UPDATE của khóa hóa đơn -> test đồng thời FAIL 3/3 lần (test có tác dụng); đã khôi phục file gốc (đối chiếu bằng diff).
- Kết quả: tổng 72/72 qua; chạy 4 lần sạch + 4 lần khi có script gây nhiễu (scripts/stress-hoa-don.sh) đều qua; không còn dữ liệu thừa, tồn kho mẫu nguyên vẹn.
- kho.service refactor: tách tinhNhuCau (hàm thuần), tinhThieu dùng lại; thêm truKho. kho.test.js cũ vẫn qua. khach-hang: thêm congDiem. kho.repository: khoaNguyenLieu, truTon.
- Đặc tả: POS-08, POS-11, ghi chú cài đặt ở A.1, Phụ lục B thêm 2 API; Word 12 trang.
- Sự cố nhỏ khi làm: lệnh kiểm tra cuối bị lỗi hiển thị (kết quả không in được) nên chạy lại toàn bộ các lượt kiểm tra với đầu ra chỉ ASCII; không ảnh hưởng mã nguồn.
- Sprint 2 còn lại: POS-06 (gắn khách theo SĐT) và KH-01..KH-04 (bước 6c). KH-05 để Sprint 4 theo kế hoạch.
- Chưa test trên XAMPP thật của người dùng; người dùng đã chạy được bộ test trước đó (58 test, chỉ 2 lỗi đã sửa ở 6a-fix).

## Đổi quy tắc kho (6b-kho): TRỪ NGAY khi gọi món (hướng B) – đã làm, đã test
- Người dùng xác nhận các giả định 1–6 và chọn cách hiểu khác ở mục 7: KHÔNG cần ghi vết / nhật ký kho, chỉ cập nhật số tồn. => KHÔNG đổi ERD, KHÔNG thêm bảng, KHÔNG cần db:init lại vì thay đổi cấu trúc (chỉ nạp lại dữ liệu mẫu nếu muốn tồn kho về như ban đầu).
- Luật: (1) gọi món (tạo order / thêm món / tăng số lượng) = TRỪ KHO NGAY, chỉ phần ly mới thêm; thiếu: 409 KHONG_DU_NGUYEN_LIEU, không trừ gì, không tạo/đổi gì. (2) bỏ ly (xóa dòng / giảm số lượng / hủy order): ly CHƯA làm -> TRẢ nguyên liệu; ly ĐÃ làm -> nguyên liệu vẫn bị trừ. (3) chọn theo SỐ LY bằng da_lam (mặc định 0 = chưa làm = trả hết). (4) order da_phuc_vu coi như làm xong hết: bỏ ly/hủy thì KHÔNG trả, da_lam bị bỏ qua. (5) "xóa hóa đơn" = hủy order (trạng thái huy, dữ liệu giữ). (6) thanh toán KHÔNG trừ và KHÔNG kiểm tra kho nữa; canh_bao_kho chuyển sang phản hồi lúc gọi món (POS-02/03/04-tăng) và bị bỏ khỏi phản hồi thanh toán.
- API da_lam: POST /api/hoa-don/:ma/huy {da_lam:[{ma_chi_tiet, so_luong}]} | PATCH .../trang-thai {trang_thai_moi:'huy', da_lam:[...]} (da_lam với trạng thái khác huy: 400) | PATCH .../dong/:ma_chi_tiet {so_luong, da_lam} (da_lam chỉ khi GIẢM số lượng, 0..số ly bị bỏ) | DELETE .../dong/:ma_chi_tiet?da_lam=N. da_lam sai (lặp dòng, dòng không thuộc hóa đơn, vượt số ly, âm): 400 DU_LIEU_SAI và không đổi gì.
- QUYẾT ĐỊNH TUI TỰ ĐẶT (ngoài các giả định đã xác nhận, nêu rõ cho người dùng): (a) gọi thêm món vào order đang da_phuc_vu (hoặc tăng số lượng) thì order QUAY LẠI dang_pha_che, vì có món mới chưa làm; nhờ vậy lúc hủy nhân viên vẫn được chọn ly nào đã làm; (b) giảm số lượng / xóa dòng trong order da_phuc_vu cũng coi như đã làm xong, không trả; (c) không lưu công thức lúc gọi: nếu công thức đổi giữa lúc gọi và lúc trả thì số trả tính theo công thức HIỆN TẠI (hệ quả của việc không có nhật ký kho).
- Mã: kho.service thêm traKho, truKho dùng lúc gọi món (khóa nguyên liệu theo mã tăng dần rồi đọc lại tồn, kiểm tra đủ, trừ; CHECK ck_nl_ton là chốt chặn cuối); bỏ kiemTraDuNguyenLieu (không còn dùng). hoa-don.service viết lại phần kho; thanhToan bỏ phần kho. Thứ tự khóa: HoaDon -> NguyenLieu (id tăng dần) -> KhachHang (tạo order: khóa tên so_thu_tu -> NguyenLieu); không có chu trình khóa.
- LỖI TỰ MẮC VÀ ĐÃ SỬA: khi viết lại hàm xóa dòng, tui để sót tên biến tạm (maChichiTietPlaceholder) do thay chuỗi sai; test bắt được ngay (4 test fail), đã sửa. Bài học: kiểm tra lại bằng grep sau mỗi lần thay chuỗi tự động.
- Test: viết lại hoa-don.test.js, hoa-don-sua.test.js, hoa-don-thanh-toan.test.js; thêm 5 test DB cho truKho/traKho trong kho.test.js. Quy ước MỚI: test KHÔNG được đặt món có công thức của dữ liệu mẫu (vì gọi món là trừ kho thật, dọn order không hoàn lại tồn kho mẫu) – dùng sản phẩm/nguyên liệu riêng TEST_<MODULE>_*; món 7 (Bánh tiramisu) không có công thức nên dùng được.
- Kiểm chứng: 89/89 qua; 3 lần sạch + 3 lần có script gây nhiễu đều qua; tồn kho mẫu nguyên vẹn sau test (5000 4000 8000 6000 2000 800); không còn dữ liệu thừa. Thử ĐỘT BIẾN 4 chỗ (bỏ luật da_phuc_vu, bỏ khóa hóa đơn, hủy không trả kho, tăng không trừ kho): test bắt được 3, 2, 7, 2 test fail tương ứng; đã khôi phục và đối chiếu diff nguyên vẹn. Smoke test server thật đúng ví dụ của người dùng: 5000 -> gọi 3 ly 4940 -> thêm 1 ly 4920 -> hủy, 2/4 ly đã làm 4960.
- Đặc tả Word (12 trang): sửa POS-02/03/04/05/07/08/09, quy tắc kho ở mục 1, A.1, A.4, thêm A.5, Phụ lục B.
- Chưa test trên XAMPP thật của người dùng; người dùng nên chạy lại npm test (kỳ vọng 89/89).

## Bước tiếp theo (chờ người dùng duyệt)
- Bước 6c: khách hàng: KH-01 tạo khách, KH-03 tìm khách, POS-06 gắn khách vào order theo SĐT, KH-02 sửa khách, KH-04 lịch sử mua. Sau đó Sprint 3: khuyến mãi + kho.

## Đọc dự án trước Sprint 3 (chưa sửa mã)
- Trạng thái thật của zip: xong tới 6b-kho. Chưa làm: 6c (khach-hang: KH-01..04, POS-06), kho (KHO-01..06), nhan-su, bao-cao, toàn bộ frontend (mọi file chỉ là stub 1 dòng), khuyen-mai (5 file stub, test stub).
- Có thứ KHÔNG ghi trong NOTES: bảng HoaDonDaThanhToan (schema.sql cuối file, 2 trigger chặn UPDATE/DELETE, hoa-don.repository.chotThanhToan ghi snapshot, test trigger trong hoa-don-thanh-toan.test.js, có trong docs/cafe_erd.mmd). Chưa có trong đặc tả Word.
- Điểm cần xử lý khi chạm schema: DROP TABLE đầu schema.sql không liệt kê HoaDonDaThanhToan và CREATE TRIGGER không có DROP trước -> db-init chạy lần 2 có thể lỗi (sẽ kiểm tra bằng cách chạy thật).
- Chỗ khuyến mãi sẽ cắm vào (7b): san-pham.repository.menu (thêm gia_sau_giam, ma_khuyen_mai); hoa-don.service taoOrder/themDong (đang gán ma_khuyen_mai=null, giam_gia=0); suaDong (đang tính giam_gia theo tỷ lệ cũ); dinhDang đã có tong_giam_gia. Module khác gọi khuyen-mai qua service.
- Môi trường sandbox: chưa có MariaDB/node_modules; apt cài được mariadb-server, npm registry truy cập được.

## Bước 6c – Khách hàng KH-01..KH-04 + POS-06 (đã làm, đã test) – hoàn tất Sprint 2
- API: POST /api/khach-hang (KH-01, A/Q/N, 201) | GET /api/khach-hang?tu_khoa= (KH-03, A/Q/N, tối đa 20) | PATCH /api/khach-hang/:ma (KH-02, A/Q) | GET /api/khach-hang/:ma/lich-su (KH-04, A/Q) | POST /api/hoa-don/:ma/khach-hang {so_dien_thoai} (POS-06, A/Q/N). KH-05 để Sprint 4.
- Quyết định (tui tự đặt, dễ đổi): (1) SĐT = đúng 10 chữ số bắt đầu bằng 0 (khớp dữ liệu mẫu; chưa nhận +84); (2) KH-01/KH-02 dùng schema STRICT: gửi diem_tich_luy hoặc trường lạ => 400, không bỏ qua âm thầm; (3) tìm khách không phân biệt dấu/hoa thường (collation), % và _ là ký tự thường; (4) KH-04 đọc từ HoaDonDaThanhToan, lọc tu_ngay/den_ngay theo NGÀY THANH TOÁN (gồm cả hai đầu), sắp mới nhất trước, phân trang mặc định 20/tối đa 100; tong_chi_tieu và tong_so_ban_ghi tính trên toàn bộ kết quả lọc (không chỉ trang hiện tại); phản hồi: data = mảng hóa đơn, kèm khach_hang, tong_chi_tieu; (5) POS-06 chỉ khi order còn mở (đã thanh toán/hủy: 409 HOA_DON_DA_DONG), được đổi khách; điểm cộng lúc thanh toán cho khách đang gắn tại thời điểm đó; chưa có thao tác gỡ khách (đặc tả không yêu cầu).
- Sửa kèm theo: database/schema.sql thêm HoaDonDaThanhToan vào DROP TABLE đầu file. Trước đó `npm run db:init` chạy LẦN 2 báo "Table 'HoaDonDaThanhToan' already exists"; giờ chạy 2 lần liên tiếp đều qua (đã kiểm chứng).
- Bảng HoaDonDaThanhToan (do người dùng thêm, trước đây chưa ghi NOTES): bảng chỉ-thêm, 2 trigger chặn UPDATE/DELETE; chotThanhToan ghi 1 dòng snapshot (tong_tien_hang, tong_giam_gia, tong_tien, diem_cong, thoi_gian_thanh_toan) cùng transaction thanh toán. Từ nay KH-04 (và KM-07 ở 7b) đọc từ đây.
- Test: tests/khach-hang.test.js (12 test, dữ liệu riêng TEST_KH_*, SĐT dải 0966xxxxxx, sản phẩm TEST_KH_SP không công thức nên không đụng kho). Thêm tests/_tien-ich-snapshot.js (voiKhoaTrigger, xoaSnapshot): dọn snapshot test phải tháo/dựng trigger DELETE, mà các file test chạy SONG SONG nên mọi nơi tháo/dựng hoặc kiểm tra trigger phải giữ chung một khóa GET_LOCK; đã sửa hoa-don-thanh-toan.test.js dùng khóa này (donDep và test trigger). Không đổi mã nguồn backend ngoài 6c.
- Kết quả: nền 92/92 trước khi sửa -> 103/103 sau 6c (92 - 1 vì file stub rỗng khach-hang.test.js từng được đếm là 1 test + 12 test mới); chạy cả bộ khi có scripts/stress-hoa-don.sh vẫn 103/103. Thử ĐỘT BIẾN 2 chỗ (bỏ strict ở KH-02; bỏ cận trên den_ngay ở KH-04): test bắt được 2 test fail; đã khôi phục. Sau test: KhachHang 3, HoaDon 0, SanPham 8, snapshot 0, trigger 2, tồn kho mẫu nguyên vẹn.
- Môi trường sandbox: MariaDB cài bằng apt, nạp bằng npm run db:init. Chưa test trên XAMPP thật của người dùng.
- scripts/make-zip.sh nay lấy tên thư mục tự động (CNPM-main hay cafe_management đều chạy được).
- Đặc tả Word: sửa POS-06, KH-01..KH-04, Phụ lục B (5 API mới); sinh lại bằng: cd docs && node build_doc.js
- Quyết định đã chốt cho 7a/7b (người dùng): MỘT SẢN PHẨM ÁP ĐƯỢC NHIỀU MÃ khuyến mãi cùng lúc (thay cho "một khuyến mãi tốt nhất" ở bản tối giản); các mặc định còn lại giữ nguyên (làm tròn xuống đồng nguyên, mức giảm mỗi ly không vượt giá bán, order đang mở giữ snapshot cũ, KM-07 lọc ngày theo ngày thanh toán). HỆ QUẢ cần chốt ở đầu 7a: ChiTietHoaDon chỉ có MỘT cột ma_khuyen_mai.

## Sửa lỗi sau 6c (6c-fix) – 2 test fail trên máy người dùng (Windows + XAMPP)
- Báo từ máy người dùng: (a) khach-hang.test "POS-06: thanh toán cộng điểm..." trả 500 LOI_HE_THONG; (b) san-pham.test "danh mục..." 4 !== 3.
- (b) LỖI CỦA TEST CỦA TUI: khach-hang.test.js chèn sản phẩm TEST_KH_SP vào danh mục có mã nhỏ nhất ("Cà phê") nên test san-pham (chạy song song) đếm được 4 sản phẩm. Sửa: tạo danh mục RIÊNG TEST_KH_DM cho sản phẩm test, tự dọn. Vi phạm quy ước "mỗi file chỉ đụng dữ liệu của mình" nên tui tự nhận lỗi.
- (a) LỖI THẬT CỦA MÃ NGUỒN (không chỉ test): DEADLOCK MySQL 1213 khi 2 hóa đơn của CÙNG MỘT khách thanh toán đồng thời. Nguyên nhân: HoaDonDaThanhToan có khóa ngoại tới KhachHang => INSERT snapshot giữ khóa CHIA SẺ trên dòng khách, rồi UPDATE cộng điểm xin khóa GHI; hai transaction cùng giữ S rồi cùng chờ X => deadlock, một bên bị rollback và API trả 500. Lỗi có từ khi thêm bảng snapshot (trước 6c); 6c chỉ làm test chạm vào nó. Đặc tả POS-08 vốn quy định thứ tự khóa HoaDon -> KhachHang nhưng mã chưa khóa khách trước.
- Tái hiện chắc chắn: test mới "thanh toán đồng thời 2 hóa đơn của CÙNG một khách" (12 vòng) trước khi sửa FAIL ngay vòng 0 với errno 1213; sau khi sửa qua.
- SỬA: khach-hang.service.khoaKhach + repository.khoa (SELECT ... FOR UPDATE); hoa-don.service.thanhToan khóa khách TRƯỚC khi ghi snapshot. Thứ tự khóa thanh toán: HoaDon -> KhachHang.
- Giả thuyết tui đã thử và LOẠI: tháo/dựng trigger đồng thời không gây 500 (chạy cả bộ 3 lần cùng vòng lặp tháo/dựng trigger, đều qua).
- Kết quả: 104/104 qua; 3 lần sạch + 2 lần có scripts/stress-hoa-don.sh đều qua.
- Lưu ý khi chạy lệnh trong sandbox: pkill -f <tên script> tự giết cả lệnh chứa tên đó; dùng pkill theo PID.

## Bước 7a – Khuyến mãi: tạo, sửa, xóa, gán sản phẩm (KM-01..KM-06) (đã làm, đã test)
- QUYẾT ĐỊNH ĐÃ CHỐT VỚI NGƯỜI DÙNG: (1) một sản phẩm áp được NHIỀU mã khuyến mãi cùng lúc, cộng dồn trên GIÁ GỐC (7b: tổng giảm mỗi ly không vượt giá bán); (2) thêm bảng con ChiTietHoaDonKhuyenMai(ma_chi_tiet, ma_khuyen_mai, muc_giam_moi_ly) lưu mức giảm trên TỪNG LY của từng mã; (3) "lượt sử dụng" chỉ để THỐNG KÊ (= tổng số LY đã áp mã), KHÔNG có giới hạn số lượt.
- ĐỔI SCHEMA/ERD: bỏ cột ChiTietHoaDon.ma_khuyen_mai (cùng index/FK); ChiTietHoaDon.giam_gia = tổng giảm của dòng = so_luong * tổng muc_giam_moi_ly; bảng mới ChiTietHoaDonKhuyenMai (PK (ma_chi_tiet, ma_khuyen_mai), FK ma_chi_tiet ON DELETE CASCADE, FK ma_khuyen_mai RESTRICT, CHECK muc_giam_moi_ly > 0); thêm vào DROP TABLE đầu schema.sql. Đã sửa verify.sql (7 lỗi ERROR kỳ vọng vẫn đúng), docs/cafe_erd.mmd, hoa-don repository/service (bỏ ma_khuyen_mai khỏi INSERT/SELECT; phản hồi hóa đơn không còn trường ma_khuyen_mai; 7b sẽ trả danh sách khuyến mãi theo dòng), hoa-don.test (khẳng định trường cũ đã bỏ). BẮT BUỘC chạy lại: cd backend && npm run db:init (schema đổi, dữ liệu mẫu nạp lại).
- API (chỉ A/Q, nhân viên 403): POST/GET /api/khuyen-mai (KM-01, KM-06) | GET/PATCH/DELETE /api/khuyen-mai/:ma (xem chi tiết – ngoài đặc tả, KM-02, KM-03) | POST /api/khuyen-mai/:ma/san-pham (KM-04) | DELETE /api/khuyen-mai/:ma/san-pham/:ma_san_pham (KM-05).
- Quyết định tui tự đặt (dễ đổi): (a) ngày nhận dạng YYYY-MM-DDTHH:mm[:ss] (có thể kèm múi giờ), KHÔNG nhận chỉ-ngày vì JS hiểu "2026-10-20" là 00:00 UTC, dễ lệch giờ; (b) trang_thai và so_luot_dung suy ra khi đọc (không lưu cột); so_luot_dung đếm LY, bỏ qua order đã hủy; (c) KM-02 kiểm tra quy tắc trên dữ liệu SAU khi gộp với dữ liệu cũ (đổi sang phan_tram mà giữ 50000 -> 400), schema strict (gửi ma_san_pham ở PATCH -> 400, dùng KM-04/05); (d) KM-03 chặn xóa nếu bất kỳ dòng hóa đơn nào từng áp mã (kể cả order đang mở, đã hủy, mã đã hết hạn): 409 KHUYEN_MAI_DA_DUOC_DUNG; vừa kiểm tra ở service vừa có khóa ngoại RESTRICT làm chốt chặn cuối (thử đột biến bỏ kiểm tra service: test vẫn qua vì FK chặn thay, có chủ đích); (e) sản phẩm ngừng bán vẫn gán được; (f) KM-04 dùng INSERT IGNORE nên thêm đồng thời không lỗi; mọi thao tác ghi khóa dòng khuyến mãi FOR UPDATE; (g) KM-01 gửi ma_san_pham sai: 404 và không tạo khuyến mãi (cùng transaction).
- Test: tests/khuyen-mai.test.js (14 test, dữ liệu riêng TEST_KM_*, danh mục TEST_KM_DM; không đụng 3 khuyến mãi mẫu). Đột biến: bỏ kiểm tra sau-gộp (KM-02) -> 1 test fail; đếm cả order hủy -> 1 test fail; đã khôi phục (đối chiếu diff).
- Kết quả: 117/117 qua; 2 lần sạch + 2 lần có scripts/stress-hoa-don.sh. Sau test: dữ liệu mẫu và tồn kho nguyên vẹn. Lưu ý: scripts/stress-hoa-don.sh chỉ tự dọn khi nhận Ctrl+C/TERM đúng cách; nếu bị kill đột ngột sẽ để lại hóa đơn so_thu_tu >= 60000 (dọn: DELETE FROM HoaDon WHERE so_thu_tu >= 60000 AND thoi_gian_tao < NOW() - INTERVAL 1 DAY).
- Chưa làm (7b): khuyến mãi tự áp vào menu/order, tính cộng dồn, giam_gia từng dòng, sửa số lượng tính lại từ khuyến mãi, KM-07; spec A.2 cần viết lại cho cộng dồn.
- Đặc tả Word đã sửa: KM-01..KM-05, ghi chú KM-06/KM-07, mục 4 (ERD mới), Phụ lục B (4 API mới). Sinh lại: cd docs && node build_doc.js

## Bước 7b – Tự áp khuyến mãi vào menu và order + KM-07 (đã làm, đã test) – hoàn tất khuyến mãi Sprint 3
- LUẬT ÁP (người dùng chốt): MỘT SẢN PHẨM ÁP NHIỀU MÃ cùng lúc, CỘNG DỒN trên GIÁ GỐC, tính TRÊN TỪNG LY. Mức giảm mỗi ly của một mã: phan_tram = gia_ban x % / 100, so_tien = gia_tri_giam, làm tròn XUỐNG đồng nguyên; áp theo mã tăng dần; tổng giảm mỗi ly không vượt giá bán (mã cuối bị cắt phần dư; mã không còn gì để giảm thì không ghi). Mức giảm mỗi mã chụp vào ChiTietHoaDonKhuyenMai lúc gọi món; ChiTietHoaDon.giam_gia = số ly x tổng mức giảm mỗi ly.
- Mã: khuyen-mai.service.tinhKhuyenMai (hàm trung tâm, dùng bởi san-pham.service cho menu và hoa-don.service cho order; san-pham <-> khuyen-mai gọi nhau nên khuyen-mai.service nạp san-pham.service muộn bằng hàm). hoa-don.service.ghiDongCoKhuyenMai dùng cho tạo order (POS-02) và thêm món (POS-03). hoa-don.repository.themChiTiet nay ghi từng dòng và trả mã chi tiết theo thứ tự (không dựa vào mã tự tăng liên tiếp).
- API đổi: GET /api/san-pham/menu thêm gia_sau_giam, tong_giam_moi_ly, khuyen_mai[] {ma_khuyen_mai, ten_khuyen_mai, muc_giam_moi_ly}; mọi phản hồi hóa đơn mỗi dòng có khuyen_mai[] (bỏ ma_khuyen_mai cũ). API mới: GET /api/khuyen-mai/:ma/bao-cao?tu_ngay=&den_ngay= (KM-07, A/Q) -> {ma_khuyen_mai, ten_khuyen_mai, tu_ngay, den_ngay, so_hoa_don, so_luong_ban, tong_tien_giam, doanh_thu_sau_giam}.
- KM-07: đọc ChiTietHoaDonKhuyenMai JOIN ChiTietHoaDon JOIN HoaDonDaThanhToan (chỉ hóa đơn ĐÃ THANH TOÁN), lọc theo NGÀY THANH TOÁN (gồm hai đầu). so_luong_ban = số LY có áp mã; tong_tien_giam = tiền giảm do RIÊNG mã đó; doanh_thu_sau_giam = doanh thu các dòng có áp mã SAU toàn bộ giảm. LƯU Ý: khi nhiều mã cộng dồn trên cùng dòng, cộng doanh_thu_sau_giam của các mã sẽ bị tính trùng (ghi trong đặc tả).
- Order đang mở GIỮ mức giảm đã chụp khi khuyến mãi bị sửa/hết hạn; chỉ dòng thêm mới dùng khuyến mãi hiện tại. POS-04 đổi số lượng: giam_gia = số ly mới x tổng muc_giam_moi_ly đã chụp (dòng cũ chưa có snapshot theo mã thì dùng giam_gia / so_luong cũ).
- LỖI THẬT TÌM RA KHI TEST ĐỒNG THỜI (đã sửa): gọi món và xóa khuyến mãi cùng lúc có lúc DEADLOCK (MySQL 1213, API 500). Nguyên nhân: bản đầu của khuyen-mai.repository.layDangHieuLuc dùng JOIN KhuyenMaiSanPham + KhuyenMai với LOCK IN SHARE MODE nên bên gọi món khóa KhuyenMaiSanPham TRƯỚC rồi mới KhuyenMai, còn KM-03 khóa KhuyenMai TRƯỚC rồi cascade sang KhuyenMaiSanPham: hai bên khóa ngược thứ tự. Sửa: làm 2 bước (đọc thường KhuyenMaiSanPham, rồi đọc hiện hành + khóa chia sẻ CHỈ bảng KhuyenMai theo mã tăng dần). QUY ƯỚC KHÓA: mọi thao tác ghi khuyến mãi (KM-02..KM-05) khóa dòng KhuyenMai TRƯỚC; gọi món khóa KhuyenMai (chia sẻ) và không khóa KhuyenMaiSanPham. Lỗi này hiếm (thấy 1 lần trong ~20 lượt chạy), test đồng thời nay chạy 25 vòng; thử khôi phục khóa cũ 4 lượt thì CHƯA bắt được nên test này chỉ là lưới an toàn xác suất, không phải bằng chứng chắc chắn.
- Test: tests/khuyen-mai-ap-dung.test.js (14 test, dữ liệu riêng TEST_AD_*, mỗi test sản phẩm + khuyến mãi riêng); sửa tests/khuyen-mai.test.js (helper taoDongDaDung nay dùng cơ chế tự áp thật thay vì chèn tay). Đột biến đã thử: bỏ khóa chia sẻ (test đồng thời fail 3/3), bỏ giới hạn tổng giảm (fail 3/3), cộng dồn trên giá đã giảm (fail 3/3), KM-07 tính cả order chưa thanh toán (fail 3/3); đột biến "bỏ snapshot khi sửa số lượng" tương đương về kết quả nên không bắt được (kết quả giống nhau khi snapshot nhất quán).
- Kết quả: 131/131 qua (3 lần sạch; 2 lần có scripts/stress-hoa-don.sh, 1 lần fail đồng thời -> là deadlock nói trên, đã sửa rồi chạy lại: vòng lặp 12 lần dưới stress đều qua). Dữ liệu mẫu và tồn kho nguyên vẹn sau test.
- Việc chưa làm của Sprint 3: module KHO (KHO-01..KHO-06) vẫn chưa làm; frontend toàn bộ vẫn là stub.
- Đặc tả Word đã sửa: POS-01/02/03/04/11, KM-07, A.2 (viết lại cho cộng dồn), Phụ lục B. Sinh lại: cd docs && node build_doc.js

## 7b-fix: test KM-06 phân trang
- Lỗi (máy người dùng): `khuyen-mai.test.js` KM-06 phân trang so 2 trang liên tiếp của TOÀN BỘ bảng KhuyenMai; file test khác chạy song song thêm/xóa khuyến mãi giữa 2 request nên dòng đầu 2 trang trùng nhau.
- Sửa (chỉ test, không đổi mã nguồn): phân trang trên tập riêng (sản phẩm mới + 3 khuyến mãi của test, lọc `ma_san_pham`), kiểm tra tổng = 3, trang 4 rỗng, thứ tự mới nhất trước.

## 7b-fix2: deadlock / 500 ngẫu nhiên khi chạy test nhiều lần
- Triệu chứng (máy người dùng, chạy lặp): 500 ở POS-06 (thanh toán), KH-04 (GET lịch sử), `taoKm` trong test đồng thời của khuyen-mai-ap-dung; không tái hiện khi chạy 15 lần liên tiếp bình thường.
- Tái hiện: tiến trình `scripts/gay-nhieu-ddl.js` liên tục tháo/dựng trigger của HoaDonDaThanhToan (đúng thao tác `xoaSnapshot` của test khác) chạy song song với test -> `ER_LOCK_DEADLOCK 1213` ở `INSERT INTO HoaDonDaThanhToan ... SELECT` (khi thanh toán). Bỏ cơ chế thử lại -> 1–3 test đỏ mỗi lần chạy (6/6 lần); có cơ chế thử lại -> 0 lỗi (6/6 lần).
- Sửa mã nguồn:
  1. `hoa-don.repository.chotThanhToan`: đọc tổng bằng SELECT thường rồi `INSERT ... VALUES` (INSERT ... SELECT đặt khóa chia sẻ next-key lên HoaDon/ChiTietHoaDon -> dễ deadlock).
  2. `utils/transaction.withTransaction`: gặp 1213 (deadlock) hoặc 1412 (bảng đổi định nghĩa giữa chừng) thì ROLLBACK rồi chạy lại cả giao dịch, tối đa 8 lần, nghỉ tăng dần (20·lần + ngẫu nhiên 0–60ms); lỗi khác ném ngay. Giữ nguyên khóa tên (GET_LOCK) giữa các lần thử.
  3. `config/db.js`: `pool.query` (câu lệnh đơn, autocommit) cũng thử lại với 1213/1412 (`utils/loi-thu-lai.js`).
- Công cụ: `scripts/lap-test.js` (lặp N lần, gom lỗi vào mảng, kiểm tra mảng ở cuối; tùy chọn `--ddl`, `--tai`), `scripts/gay-nhieu-ddl.js`. Kết quả ghi vào `logs/lap-test-*.json`.
- Lưu ý: tests không nên chạy `pkill -f` theo tên script khi đang trong cùng shell.
- Kết quả cuối (sandbox, có nhiễu DDL): 150 lần × 4 file (khach-hang, khuyen-mai-ap-dung, khuyen-mai, hoa-don-thanh-toan) → mảng lỗi rỗng (trước khi tăng số lần thử lại: 2 deadlock/120 lần). Chạy 1000 lần: `cd backend && node ../scripts/lap-test.js --lan 1000 --ddl` (khoảng 2–3 giờ cho cả bộ test).

## Bước 8a: module Kho – KHO-01 nguyên liệu, KHO-02 nhà cung cấp, KHO-06 tồn kho
(8b sẽ làm KHO-03 công thức, KHO-04 lập phiếu nhập, KHO-05 lịch sử nhập.)
- Routes (`/api/kho`, toàn bộ A/Q, nhân viên 403): `POST|GET /nguyen-lieu`, `GET|PATCH|DELETE /nguyen-lieu/:ma`, `POST|GET /nha-cung-cap`, `GET|PATCH|DELETE /nha-cung-cap/:ma`, `GET /ton-kho?chi_sap_het=&tu_khoa=`. Gắn trong `src/routes.js`.
- Quyết định (mặc định, có thể đổi):
  1. `so_luong_ton` khởi tạo 0, KHÔNG sửa tay (schema strict: gửi trường này/trường lạ -> 400). `muc_ton_toi_thieu` tùy chọn, mặc định 0.
  2. Tên nguyên liệu không trùng, không phân biệt hoa thường (409 `TRUNG_TEN_NGUYEN_LIEU`, dựa UNIQUE + errno 1062 nên an toàn khi đồng thời).
  3. Đổi `don_vi_tinh` bị chặn (409 `KHONG_DOI_DON_VI`) khi còn tồn hoặc đã nằm trong công thức/phiếu nhập – đổi đơn vị sẽ làm sai nghĩa mọi số liệu cũ.
  4. Xóa nguyên liệu: chặn nếu có trong CongThuc/ChiTietNhap (409 `NGUYEN_LIEU_DANG_DUNG`, `chi_tiet {cong_thuc, phieu_nhap}`); xóa NCC: chặn nếu có PhieuNhap (409 `NCC_DA_CO_PHIEU_NHAP`). Khóa FK (errno 1451) là chốt chặn cuối.
  5. Tên NCC không bắt buộc duy nhất (schema không có UNIQUE). SĐT NCC 10–11 chữ số bắt đầu bằng 0 (khớp dữ liệu mẫu, có số bàn); `null` để xóa SĐT/địa chỉ.
  6. KHO-06 không phân trang (cần thấy đủ cảnh báo); `sap_het = so_luong_ton <= muc_ton_toi_thieu` (cùng quy tắc `canh_bao_kho` khi bán hàng); sắp hết lên đầu.
- Khóa: sửa/xóa nguyên liệu và sửa/xóa NCC đều khóa dòng (FOR UPDATE) trước, rồi mới kiểm tra "đang dùng" bằng SELECT thường. Quy ước cho 8b: đặt công thức khóa các nguyên liệu (theo mã tăng dần) trước; lập phiếu nhập khóa dòng NCC rồi các nguyên liệu (mã tăng dần) – cùng thứ tự với `truKho`.
- Test: `tests/kho-quan-tri.test.js` (15 test, tiền tố riêng `TEST_NL_*`/`TEST_NCC_*`; KHÔNG dùng `TEST_KHO_` vì `kho.test.js` tự dọn theo tiền tố đó). Gồm đồng thời: tạo trùng tên x6 (8 vòng), xóa cùng nguyên liệu x5, xóa NCC lúc lập phiếu. Tổng bộ test: 146/146; `lap-test.js` 40 lần (kho-quan-tri, kho, hoa-don) 0 lỗi.
- Mutation đã thử (test đều phát hiện): bỏ kiểm tra phiếu nhập khi xóa; bỏ chặn đổi đơn vị khi còn tồn; `<=` -> `<` ở sap_het; bỏ khóa dòng ở xóa nguyên liệu. Bỏ `.strict` ban đầu sống sót -> bổ sung ca "trường hợp lệ + so_luong_ton". Bỏ kiểm tra `nccDaCoPhieuNhap` là tương đương (FK chặn, cùng mã 409).
- Tài liệu: build_doc.js (KHO-01/02/06, Phụ lục B) đã cập nhật và sinh lại .docx.

## Bước 8b: module Kho – KHO-03 công thức, KHO-04 lập phiếu nhập, KHO-05 lịch sử nhập
- Routes (`/api/kho`, A/Q): `GET|PUT /cong-thuc/:ma` (ma = ma_san_pham), `POST|GET /phieu-nhap`, `GET /phieu-nhap/:ma`.
- Quyết định (mặc định, có thể đổi):
  1. KHO-03 là PUT thay TOÀN BỘ công thức; mảng rỗng = xóa công thức (sản phẩm không công thức thì không bị giới hạn theo kho). `dinh_luong` > 0, ≤ 3 số lẻ, không lặp nguyên liệu, tối đa 50 dòng. Có thêm GET xem công thức.
  2. Công thức đổi khi order đang mở: kho đã trừ theo công thức CŨ, nếu hủy/bỏ ly sau đó sẽ trả theo công thức MỚI (hệ thống không chụp công thức theo dòng). Chấp nhận như giới hạn đã biết; muốn chính xác tuyệt đối cần thêm bảng snapshot.
  3. KHO-04: `ngay_nhap` tùy chọn (mặc định NOW(); không nhận chỉ-ngày; không quá 5 phút ở tương lai); `so_luong_nhap` và `don_gia_nhap` phải > 0 (theo đặc tả, dù CSDL cho giá = 0); không lặp nguyên liệu trong một phiếu (khóa chính (phiếu, nguyên liệu)); 1–100 dòng.
  4. Tiền: thành tiền từng dòng làm tròn nửa lên đến 0,01 rồi cộng (BigInt, không lỗi số thực); tổng tối đa theo DECIMAL(14,2). Tồn sau nhập vượt DECIMAL(14,3): 409 `TON_KHO_VUOT_GIOI_HAN`.
  5. KHO-05: `tu_ngay/den_ngay` lọc theo NGÀY nhập (den_ngay trọn ngày), mới nhất trước, `tong_tien_nhap` + `tong_so_ban_ghi` trên toàn bộ kết quả lọc (như KH-04). Thêm chi tiết một phiếu với `thanh_tien`.
- Khóa: đặt công thức = SanPham (FOR UPDATE, qua `sanPhamService.khoaSanPham` mới) -> NguyenLieu (mã tăng dần); lập phiếu = NhaCungCap (LOCK IN SHARE MODE) -> NguyenLieu (mã tăng dần). Tạo order = FK SanPham (chia sẻ) -> truKho khóa NguyenLieu (mã tăng dần) => cùng thứ tự, không chu trình. Xóa NCC khóa NCC FOR UPDATE nên phiếu đang lập chặn xóa (và ngược lại), không có phiếu mồ côi.
- Test: `tests/kho-nhap-hang.test.js` (15 test, tiền tố `TEST_NH_*`). Có đồng thời: 4 bộ công thức khác nhau cho cùng sản phẩm (không trộn), đặt công thức lúc có người gọi món, 6 phiếu chồng chéo thứ tự ngược nhau, nhập lúc bán (tồn cuối = đầu + Σ nhập − Σ trừ), xóa NCC lúc lập phiếu. Tổng bộ test 161/161; `lap-test.js --ddl` 40 lần (5 file kho/hóa đơn/sản phẩm): 0 lỗi.
- Mutation đã thử (đều bị phát hiện): bỏ làm tròn nửa lên; bỏ cộng tồn dòng đầu; bỏ chặn tồn vượt giới hạn; bỏ xóa công thức cũ; bỏ khóa sản phẩm; bỏ `+ INTERVAL 1 DAY`; đổi thứ tự sắp xếp; bỏ kiểm tra lặp nguyên liệu; bỏ khóa NCC chia sẻ. Bỏ sort JS các dòng nhập là mutation tương đương (thứ tự khóa do `ORDER BY ... FOR UPDATE` trong SQL quyết định).
- Lưu ý vận hành sandbox: mysqld trong sandbox thỉnh thoảng tự tắt (ECONNREFUSED hàng loạt); kết quả mutation chạy lúc DB tắt không có giá trị — kiểm tra `mysql -uroot -e "select 1"` trước.
- Docs: build_doc.js (KHO-03/04/05, Phụ lục B) cập nhật và sinh lại .docx.

## Bước 9a: AUTH-02 đổi mật khẩu + NS-01..03 nhân viên/tài khoản
- Routes: `POST /api/auth/doi-mat-khau` (A/Q/N, của chính mình); `/api/nhan-su`: `POST` (A), `GET` danh sách (A/Q, `tu_khoa`, `trang_thai`, `quyen_truy_cap`, phân trang), `GET /:ma` (A/Q), `PATCH /:ma` (A, Q sửa thông tin), `DELETE /:ma` (A). Gắn trong `src/routes.js`.
- Quyết định (mặc định, có thể đổi):
  1. Chính sách mật khẩu (AUTH-02, NS-01, đặt lại ở NS-02): 8–72 byte (giới hạn bcrypt), có ít nhất một chữ cái và một chữ số. Mật khẩu mới phải khác cũ (400 `MAT_KHAU_MOI_TRUNG_CU`); sai mật khẩu cũ: 401 `SAI_MAT_KHAU_CU` (kiểm trước). Không có cột "phiên bản mật khẩu" nên token đã cấp vẫn dùng được đến khi hết hạn (nếu cần vô hiệu hóa token khi đổi mật khẩu: thêm cột `TaiKhoan.mat_khau_doi_luc` và so với `iat`).
  2. Tên đăng nhập: 3–50 ký tự `A-Za-z0-9._-`; UNIQUE không phân biệt hoa thường. Sửa nhân viên KHÔNG đổi tên đăng nhập và không đổi `trang_thai` (nghỉ việc đi qua NS-03).
  3. NS-02: quản lý không đổi quyền, không đặt lại mật khẩu, không sửa tài khoản admin (403, không ghi gì). Admin thêm được `mat_khau` (đặt lại mật khẩu cho người khác – đặc tả không có, tôi bổ sung vì thiếu thì quên mật khẩu phải sửa SQL). Không hạ quyền admin cuối (409 `ADMIN_CUOI_CUNG`). Quyền đổi có hiệu lực ngay (middleware tra lại CSDL mỗi request).
  4. NS-03: chưa có hóa đơn/phiếu nhập/phân công TRƯỚC hôm nay -> xóa hẳn kèm tài khoản và phân công từ hôm nay (`{da_xoa:true}`); có lịch sử -> `nghi_viec` + gỡ phân công từ hôm nay (`{da_xoa:false, trang_thai, ly_do, so_phan_cong_da_go}`), gọi lại vẫn 200. 409: tự xóa mình (`KHONG_XOA_CHINH_MINH`), xóa admin cuối.
  5. Mọi thao tác GHI nhân sự chạy dưới khóa tên `nhan_su` (GET_LOCK, qua `withTransaction({khoa})`) nên nối tiếp nhau: hai admin không thể cùng hạ/xóa nhau để còn 0 admin; không cần lo thứ tự khóa dòng. Băm bcrypt làm NGOÀI transaction.
- Test: `tests/nhan-su.test.js` (18 test, tiền tố `TEST_NS_*`/`tns_*`) và `tests/auth-doi-mat-khau.test.js` (4 test, `TEST_DMK_*`/`tam_dmk_*`). Hai file không tạo/đụng tài khoản mẫu; `auth-doi-mat-khau` KHÔNG tạo tài khoản admin vì `nhan-su.test.js` đếm số admin. Test "hạ quyền admin cuối" chạy trên admin mẫu nhưng có `finally` khôi phục quyền admin bằng SQL.
- BÀI HỌC: lần đầu mutation "bỏ chặn hạ quyền admin cuối" làm test thật sự hạ quyền admin mẫu trong CSDL -> mọi test sau 403. Đã thêm khôi phục tự động. Nếu admin mẫu bị mất quyền: `UPDATE TaiKhoan SET quyen_truy_cap='admin' WHERE ten_dang_nhap='admin';`
- Tổng bộ test 182/182; `lap-test.js` 15 lần (nhan-su, auth-doi-mat-khau, auth, phan-quyen): 0 lỗi. Mutation đã thử (đều bị phát hiện): bỏ chặn Q sửa admin; bỏ chặn Q đổi quyền/mật khẩu; bỏ chặn hạ admin cuối; bỏ chặn tự xóa; bỏ gỡ phân công tương lai; bỏ từng nguồn lịch sử (hóa đơn/phiếu nhập/phân công cũ); đổi `<` thành `<=` ở phân công cũ; bỏ kiểm tra mật khẩu cũ/mới trùng cũ/chính sách chữ+số. Sống sót: bỏ khóa tên `nhan_su` ở NS-01 (UNIQUE + transaction vẫn đúng; khóa chỉ cần cho đếm admin).
- Docs: build_doc.js (AUTH-02, NS-01..03, Phụ lục B) cập nhật và sinh lại .docx.

## Bước 9b – Ca làm việc, xếp lịch, lịch tuần (NS-04..NS-07)
- Route tĩnh `/ca-lam-viec`, `/phan-cong`, `/lich-tuan` đăng ký TRƯỚC `/:ma` trong `nhan-su.routes.js`.
- Quyết định thiết kế: ca không qua nửa đêm (bắt đầu < kết thúc, 400); tên ca được trùng; giờ trả dạng `HH:mm:ss`, ngày `YYYY-MM-DD` (dùng DATE_FORMAT/TIME_FORMAT để tránh lệch múi giờ JS).
- NS-05: một ngày hoặc mảng (1–62), all-or-nothing; chỉ từ hôm nay (theo CURDATE của DB); 409 `DA_XEP_LICH` + `chi_tiet.ngay_da_xep`; 409 `NHAN_VIEN_NGHI_VIEC`. Khóa: NhanVien (share) → CaLamViec (share); NS-03 chạy dưới named lock `nhan_su` + khóa dòng nhân viên nên không còn lịch tương lai của người đã nghỉ.
- NS-04 xóa ca: khóa dòng ca → kiểm tra phân công → FK 1451 là chốt cuối (409 `CA_DA_CO_PHAN_CONG`).
- NS-06: dùng query params, xóa được mọi ngày. NS-07: `tu_ngay` phải là thứ Hai (mặc định thứ Hai tuần này), trả thêm `tu_ngay`/`den_ngay`; role N chỉ xem của mình (xin người khác → 403).
- Query KHÔNG strict (quy ước chung của dự án): tham số thừa bị bỏ qua.
- Test: `tests/nhan-su-lich.test.js` (22 test, tiền tố `TEST_LICH_`). Dữ liệu mẫu (ca 1–3, phân công mẫu) không bị đụng; lịch tuần của test dùng tuần xa và lọc theo nhân viên riêng.
- Mutation đã kiểm: bỏ start<end, bỏ chặn quá khứ, bỏ chặn nghỉ việc, bỏ kiểm tra đã xếp, bỏ giới hạn role N, bỏ 403 người khác, bỏ LOCK IN SHARE MODE, đổi cửa sổ 7→8 ngày, đảo thứ tự giờ → test đều đỏ.
- Tổng: 204 test qua.

## Bước 9c – KH-05 và báo cáo BC-01..BC-06
- KH-05: `GET /api/khach-hang/top` (A/Q), đặt trước các route `/:ma`. Query `tu_ngay`, `den_ngay`, `top` (mặc định 10, 1–100). Đọc `HoaDonDaThanhToan` JOIN `KhachHang`, bỏ khách vãng lai; xếp tổng chi tiêu ↓, số đơn ↓, mã khách ↑. Trả thêm `so_dien_thoai`.
- Module `bao-cao` (mount `/api/bao-cao`, chỉ A/Q, chỉ ĐỌC): `/doanh-thu` (BC-01), `/san-pham-ban-chay` (BC-02), `/doanh-thu-theo-danh-muc` (BC-03), `/phuong-thuc-thanh-toan` (BC-04), `/chi-phi-vs-doanh-thu` (BC-05), `/doanh-thu-theo-nhan-vien` (BC-06).
- Quy ước chung: nguồn doanh thu là `HoaDonDaThanhToan` (snapshot bất biến), lọc theo NGÀY THANH TOÁN, `tu_ngay`/`den_ngay` gồm cả hai đầu (`< den_ngay + 1 DAY`), cùng quy ước với KH-04 và KM-07. Hóa đơn chưa thanh toán/hủy không có snapshot nên không bao giờ lọt vào báo cáo. Helper chung: `src/utils/loc-ngay.js`.
- Kỳ (`nhom`): ngày `YYYY-MM-DD`; tuần = ngày thứ Hai đầu tuần; tháng `YYYY-MM`. Chỉ trả kỳ có dữ liệu (không điền kỳ 0). BC-05 hợp nhất hai phía theo kỳ nên kỳ chỉ có nhập hàng hoặc chỉ có bán hàng đều xuất hiện; `chenh_lech` có thể âm.
- Doanh thu theo sản phẩm/danh mục tính từ dòng: `so_luong*don_gia - giam_gia`; tổng BC-03 khớp tổng BC-01 (test kiểm chứng). `ty_le` làm tròn 2 chữ số.
- Ghi chú kiến trúc: repository `bao-cao` đọc trực tiếp các bảng của module khác (chỉ SELECT) — chấp nhận cho báo cáo vì không thể ghép qua service mà vẫn gom được bằng SQL.
- Test: `tests/bao-cao.test.js` (19 test). Dữ liệu cô lập trong cửa sổ ngày năm 2031 + tiền tố `TEST_BCAO_`; hóa đơn chèn thẳng bằng SQL kèm snapshot, dọn bằng `xoaSnapshot`. Mutation đã kiểm: biên ngày (cả hai đầu), tuần, doanh thu dòng, thứ tự đồng hạng (BC-02, KH-05), tỷ lệ, hợp nhất BC-05, dấu chênh lệch, role A/Q, top mặc định → đều có test đỏ.
- Tổng: 222 test qua.

## Rà soát backend cuối (sau 9c)
- Toàn bộ bộ test: 222/222. `lap-test --ddl` lặp nhiều lần: 0 lỗi (xem log trong `logs/`).
- Backend đã đủ: AUTH-01..02, SP, KH-01..05, KM-01..07, POS, KHO-01..06, NS-01..07, BC-01..06. Frontend vẫn là stub.

## Đặc tả yêu cầu chức năng có sơ đồ vào/ra (đã làm)
- Yêu cầu: viết đặc tả cho MỌI chức năng, mỗi chức năng có sơ đồ theo bố cục hình phác thảo (thiết bị vào / dữ liệu vào / dữ liệu độc lập từ CSDL -> Xử lý -> thiết bị ra / dữ liệu ra / dữ liệu lưu xuống CSDL; dòng "Xử lý: công thức tính toán, so sánh điều kiện"); bảng đặc tả theo dạng form (Chương 4 Requirements Engineering).
- Kết quả: docs/Dac_ta_yeu_cau_chuc_nang.docx (A4 ngang, 113 trang, 49 chức năng: AUTH 2, SP 5, POS 11, KM 7, KH 5, KHO 6, NS 7, BC 6). Mỗi chức năng 2 trang: trang 1 = tiêu đề + sơ đồ; trang 2 = bảng đặc tả (đầu vào, dữ liệu độc lập, xử lý đánh số ID.n, đầu ra, dữ liệu lưu, tiền/hậu điều kiện, tác dụng phụ, mã lỗi). Có phụ lục truy vết chức năng <-> bảng CSDL (tự sinh).
- Cấu trúc thư mục mới (docs/srs/): du_lieu/00_meta.json + 01..08_*.json (NGUỒN dữ liệu từng chức năng, sửa ở đây), ve_so_do.py (vẽ so_do/*.png), build_srs.js (dựng Word), so_do/ (49 ảnh + _mau.png).
- Chạy lại: cd docs/srs && python3 ve_so_do.py && node build_srs.js   (cần: pip install matplotlib pillow; npm i docx)
- Cách hiểu hình phác thảo (tui tự đặt, dễ đổi): "dl độc lập" = dữ liệu có sẵn trong CSDL mà chức năng đọc; "dl ... xuống" = dữ liệu lưu xuống CSDL. Thiết bị vào/ra mặc định: bàn phím/chuột và màn hình trình duyệt (POS-11 thêm máy in hóa đơn) vì frontend còn là stub.
- Nội dung lấy từ docs/build_doc.js (đặc tả cũ), schema.sql, routes và NOTES; chưa sửa mã nguồn backend. Dữ liệu ghi tay trong du_lieu/*.json nên nếu đổi hành vi API phải sửa cả JSON.
- Đã kiểm tra: validate.py của docx qua; render PDF bằng LibreOffice, xem lại các trang đầu và mẫu từng nhóm. Chưa đọc lại từng chữ của 49 chức năng với mã nguồn (dựa vào đặc tả cũ đã được test).


## Bước 4 – Giao diện web cho quản lý + admin, đợt 1 (đã làm; build + test giao diện bằng dữ liệu giả; CHƯA chạy với backend/MySQL thật)
- Bản mẫu giao diện người dùng đã duyệt nằm ở docs/mockup/ (canvas.json + các file .dc.html: đăng nhập, sản phẩm, tồn kho, báo cáo, menu).
- Chạy: terminal 1 `cd backend && npm start`; terminal 2 `cd frontend && npm install && npm run dev` rồi mở http://localhost:5173 (Vite chuyển /api sang http://localhost:3000, không cần .env). Đăng nhập: quanly/Quanly@123 hoặc admin/Admin@123.
- Đợt 1 gồm: nền tảng (Vite, React Router, lớp gọi API có Authorization + xử lý 401, AuthContext khôi phục phiên qua /auth/toi, chặn route theo quyền), khung menu theo quyền (admin thấy thêm "Tài khoản và quyền"; dùng được trên điện thoại), AUTH-01 đăng nhập, AUTH-02 đổi mật khẩu (hộp thoại từ menu), SP-01 quản lý danh mục, SP-02..05 thêm/sửa/ngừng bán/xóa/danh sách có lọc + phân trang, và xem/sửa công thức từng sản phẩm (KHO-03).
- Các màn còn lại (Khuyến mãi, Tồn kho, Nhập hàng, Khách hàng, Lịch làm việc, Nhân viên, Tài khoản, Báo cáo) đang là trang giữ chỗ ChuaLam; nhân viên đăng nhập sẽ thấy trang "chưa có giao diện" (giao diện bán hàng làm sau).
- Cấu trúc frontend/src: api/ (http.js + một file mỗi module), context/AuthContext.jsx, hooks/useApi.js, routes/{AppRoutes,RequireRole}.jsx, layouts/{MainLayout,AuthLayout}.jsx, components/{Dialog,ConfirmDialog,Toast,DataTable,Pagination,Icon}.jsx, pages/{auth,san-pham,chung}/, styles/index.css (token màu lấy từ bản mẫu), utils/{format,loi}.js.
- Quyết định: (1) cột Khuyến mãi và Công thức của bảng sản phẩm ghép từ GET /san-pham/menu vì API danh sách quản trị không trả hai thông tin này; sản phẩm ngừng bán không có trong menu nên hiện "Không có"/"—". (2) Chip khuyến mãi hiện tên khuyến mãi (API chỉ trả mức giảm theo đồng mỗi ly, hiện trong chú thích khi rê chuột), không hiện "%" như bản mẫu. (3) Nút Xóa luôn bật; sản phẩm đã bán thì backend trả 409 và giao diện hiện đúng thông báo (không đoán trước được). (4) Cột "Danh mục" gộp vào dưới tên sản phẩm cho vừa chiều rộng.
- Kiểm tra: `cd frontend && npm run build` qua. frontend/scripts/smoke-ui.mjs chặn /api bằng dữ liệu giả từ seed.sql, kiểm tra đăng nhập sai/đúng, bảng 8 sản phẩm, ẩn mục chỉ-admin, panel sửa, tìm kiếm, không có lỗi console, và chụp ảnh vào frontend/scripts/anh-smoke/. Chạy lại: `cd frontend && npm run build && npx vite preview --port 4173 &` rồi `node scripts/smoke-ui.mjs` (cần `npm i -D playwright`; sandbox dùng chromium có sẵn).
- Giới hạn đã biết: chưa thử với backend/MySQL thật (sandbox hiện không có MariaDB); token lưu localStorage (đơn giản, chấp nhận cho đồ án).


## Bước 5 – Giao diện web đợt 2: cụm Kho (đã làm; build + test giao diện bằng dữ liệu giả; CHƯA chạy với backend/MySQL thật)
- Menu "Tồn kho" mở /kho; menu "Nhập hàng" mở /kho/lich-su-nhap. Cả hai cùng một trang có 4 tab: Tồn kho (/kho), Nguyên liệu (/kho/nguyen-lieu), Lịch sử nhập (/kho/lich-su-nhap), Nhà cung cấp (/kho/nha-cung-cap). /nhap-hang tự chuyển sang /kho/lich-su-nhap.
- KHO-06 tab Tồn kho: bảng có thanh mức tồn (vạch đen = mức tối thiểu; thang đo = max(6 x tối thiểu, tồn)), lọc "Chỉ hiện sắp hết", cảnh báo vàng trên đầu (tính trên toàn kho, không đổi theo bộ lọc), nút "Lập phiếu nhập" ở cảnh báo điền sẵn các nguyên liệu sắp hết vào phiếu.
- KHO-04 lập phiếu nhập (pages/kho/PhieuNhapForm.jsx): chọn nhà cung cấp, ngày giờ (để trống = bây giờ), nhiều dòng nguyên liệu (số lượng, đơn giá), tổng tiền tính ngay; kiểm tra trước ở client theo đúng quy tắc backend (không lặp nguyên liệu, số lượng > 0 tối đa 3 số lẻ, đơn giá > 0 tối đa 2 số lẻ, không ở tương lai). Hiện ở panel bên phải tab Tồn kho và trong hộp thoại ở tab Lịch sử nhập.
- KHO-05 lịch sử nhập: lọc từ ngày, đến ngày, nhà cung cấp; hiện "Tổng tiền nhập (theo bộ lọc)" lấy từ tong_tien_nhap của API (tính trên toàn bộ kết quả lọc, không chỉ trang hiện tại); bấm một phiếu để xem chi tiết từng dòng.
- KHO-01 nguyên liệu và KHO-02 nhà cung cấp: danh sách có tìm kiếm + phân trang + panel thêm/sửa/xóa. Không có ô sửa số tồn (backend cấm; tồn chỉ đổi qua nhập hàng và bán hàng). Lỗi 409 (đổi đơn vị khi còn tồn, xóa nguyên liệu đã dùng, xóa nhà cung cấp đã có phiếu) hiển thị đúng thông báo của backend.
- Công thức (KHO-03) vẫn sửa trong panel của màn Sản phẩm (người dùng đã duyệt, không thêm mục menu riêng).
- File mới: api/kho.api.js, components/Truong.jsx, pages/kho/{index,TonKhoTab,NguyenLieuTab,NccTab,LichSuNhapTab,PhieuNhapForm}.jsx. Sửa: MainLayout (mục menu có hàm khop để tô sáng đúng), AppRoutes, Icon, DataTable, styles/index.css.
- Kiểm tra: `npm run build` qua; frontend/scripts/smoke-ui.mjs mở rộng thêm 9 kiểm tra cho Kho (cảnh báo, thứ tự bảng, điền sẵn phiếu, tổng tiền, nội dung gửi lên đúng, báo lỗi phiếu trống, chi tiết phiếu), tổng 16/16 qua, không có lỗi console. Ảnh mới: anh-smoke/4-ton-kho.png, 5-nguyen-lieu.png, 6-lich-su-nhap.png.
- Giới hạn đã biết: danh sách nhà cung cấp và nguyên liệu trong form phiếu nhập lấy tối đa 100 dòng đầu (giới hạn moi_trang của API); ô ngày giờ dùng định dạng theo ngôn ngữ trình duyệt.


## Bước 6 – Giao diện web đợt 3: Khuyến mãi (đã làm; build + test giao diện bằng dữ liệu giả; CHƯA chạy với backend/MySQL thật)
- Menu "Khuyến mãi" -> /khuyen-mai (pages/khuyen-mai/{index,KhuyenMaiPanel,SanPhamApDung,HieuQua}.jsx, api/khuyen-mai.api.js). Bản mẫu chưa có màn này, dựng theo cùng khung bảng + panel đã duyệt.
- KM-06 danh sách: lọc theo trạng thái (đang chạy / sắp diễn ra / hết hạn) và theo sản phẩm; cột mức giảm (% hoặc đồng), thời gian, số sản phẩm, số ly đã giảm; dòng hết hạn làm mờ.
- KM-01/02 thêm/sửa trong panel: tên, loại giảm, mức giảm, bắt đầu, kết thúc; kiểm tra trước ở client (phần trăm <= 100, bắt đầu < kết thúc). Thêm mới có thể tick sản phẩm áp dụng ngay (ma_san_pham[]).
- KM-04/05 sản phẩm áp dụng: ô chọn + nút Thêm, nút × để gỡ; sản phẩm ngừng bán vẫn gán được (có ghi chú).
- KM-07 hiệu quả: số hóa đơn, số ly áp mã, tiền đã giảm (riêng mã này), doanh thu sau giảm; lọc theo ngày thanh toán, chỉ tính hóa đơn đã thanh toán.
- KM-03 xóa: nếu khuyến mãi đã áp vào hóa đơn, backend trả 409 KHUYEN_MAI_DA_DUOC_DUNG; giao diện hiện thông báo kèm nút "Ngừng áp dụng ngay" (đặt ngay_ket_thuc về hiện tại, đúng gợi ý của backend).
- Quyết định: ngày giờ gửi lên backend ở dạng ISO có múi giờ (toISOString) nên không lệch giờ dù trình duyệt và máy chủ khác múi giờ; hiển thị theo giờ máy người dùng. Thêm utils/format.js: sangOGioNhap, tuOGioNhap, ngayGioNgan. Panel dài nên có max-height + cuộn riêng (cũng áp cho panel Sản phẩm, Kho).
- Kiểm tra: build qua; smoke-ui.mjs thêm 7 kiểm tra Khuyến mãi (3 dòng, chip Hết hạn, sản phẩm áp dụng, hiệu quả, lỗi 409 + nút ngừng áp dụng, tạo trống báo lỗi, nội dung gửi lên), tổng 24/24 qua, chạy lặp 3 lần ổn định. Ảnh: anh-smoke/7-khuyen-mai.png. Đã sửa 2 chỗ test chạy không ổn định (chờ phản hồi giả, chờ danh sách nguyên liệu tải xong).
- Giới hạn đã biết: ô chọn sản phẩm lấy tối đa 100 sản phẩm đầu (giới hạn moi_trang của API).


## Bước 7 – Giao diện web đợt 4: Khách hàng KH-01..KH-05 (đã làm; build + test giao diện bằng dữ liệu giả; CHƯA chạy với backend/MySQL thật)
- Menu "Khách hàng" -> /khach-hang (tab "Tra cứu") và /khach-hang/than-thiet (tab "Khách thân thiết"). File mới: api/khach-hang.api.js, pages/khach-hang/{index,TraCuuTab,KhachPanel,LichSuMua,ThanThietTab}.jsx. Sửa: AppRoutes (route /khach-hang/:tab?), utils/format.js (PHUONG_THUC, homNay), styles/index.css (ô ngày trong .cong-thuc-dong bị bóp 92px -> sửa, cũng sửa luôn ô ngày ở panel Khuyến mãi KM-07).
- KH-03 tìm: API bắt buộc có tu_khoa và chỉ trả tối đa 20 khách (không có API "liệt kê tất cả"), nên chưa gõ gì thì hiện hướng dẫn; gõ có debounce 300 ms; đủ 20 kết quả thì có chú thích "chỉ hiện 20 khách đầu". Không tìm thấy -> gợi ý "Thêm khách hàng", nếu từ khóa toàn số (>= 6 chữ số) thì điền sẵn vào ô SĐT.
- KH-01 thêm / KH-02 sửa: cùng một panel (tên, SĐT). Kiểm tra trước ở client theo backend (tên 1–100 ký tự; SĐT đúng 10 chữ số bắt đầu bằng 0). 409 TRUNG_SDT hiện ngay ở ô SĐT. Điểm tích lũy chỉ xem (backend cấm sửa); khi sửa chỉ gửi ten_khach_hang và so_dien_thoai. Lưu xong panel giữ khách vừa lưu dù không còn khớp từ khóa.
- KH-04 lịch sử mua nằm trong panel: lọc từ ngày/đến ngày (theo ngày thanh toán), 5 hóa đơn/trang, "Số đơn" và "Tổng chi tiêu" lấy từ API (tính trên toàn bộ kết quả lọc).
- KH-05 tab Khách thân thiết: lọc từ/đến ngày + Top 5/10/20/50 (mặc định 10); bảng hạng, tên, SĐT, số đơn, tổng chi tiêu.
- Kiểm tra: `npm run build` qua; frontend/scripts/smoke-ui.mjs thêm 8 kiểm tra Khách hàng, tổng 32/32 qua (chạy 3 lần ổn định), không lỗi console. Ảnh: anh-smoke/8-khach-hang.png, 9-khach-than-thiet.png. Chạy lại: xem hướng dẫn ở "Bước 4" (cần playwright; chromium của sandbox).
- Giới hạn đã biết: chưa thử với backend/MySQL thật; không có danh sách toàn bộ khách (vì API chưa có).


## Bước 8 – Giao diện web đợt 5: Nhân sự (đã làm; build + test giao diện bằng dữ liệu giả; CHƯA chạy với backend/MySQL thật)
- Ba màn, thay ChuaLam: /nhan-vien (NS-01..03), /tai-khoan (chỉ admin; NS-02 đổi quyền + đặt lại mật khẩu), /lich-lam-viec (tab "Lịch tuần" NS-05..07 và tab "Ca làm việc" NS-04, đường dẫn /lich-lam-viec/ca). File mới: api/nhan-su.api.js, pages/nhan-su/{NhanVien,NhanVienPanel,TaiKhoan,LichLamViec,LichTuan,XepLichDialog,CaLamViecTab}.jsx (index.jsx chỉ re-export). Sửa: AppRoutes, utils/format.js (TEN_QUYEN, THU_NGAN, gioNgan, congNgay, thuHaiCua, ngayNganGon), styles/index.css (lưới lịch tuần).
- Nhân viên: tìm (tên/SĐT/tên đăng nhập, debounce 300 ms), lọc trạng thái + quyền, phân trang 10. "Thêm nhân viên" CHỈ admin (tạo kèm tài khoản: tên đăng nhập, mật khẩu ban đầu, quyền). Quản lý chỉ sửa họ tên/chức vụ/SĐT; chọn dòng admin thì form bị khóa kèm thông báo (backend vẫn trả 403 nếu gọi tay). Xóa (chỉ admin): một nút "Xóa hoặc cho nghỉ việc", hộp xác nhận giải thích hai kết quả; toast khác nhau theo da_xoa; không hiện nút với chính mình và với người đã nghỉ. Mật khẩu kiểm trước ở client: 8–72 ký tự, có chữ cái và chữ số (khớp backend). 409 TRUNG_TEN_DANG_NHAP hiện ở ô tên đăng nhập.
- Tài khoản và quyền: bảng + khối mô tả 3 quyền; panel có hai form riêng (Lưu quyền / Đặt lại mật khẩu), mỗi form chỉ gửi đúng một trường; cảnh báo khi hạ quyền chính mình; 409 ADMIN_CUOI_CUNG hiển thị đúng thông báo backend. Nhân viên chưa có tài khoản hiện "Chưa có tài khoản" và không chọn được.
- Lịch tuần: lưới hàng = ca, cột = 7 ngày (thứ Hai–Chủ nhật), cột hôm nay tô nhạt; tên nhân viên là thẻ có nút × (NS-06, có hộp xác nhận); dấu + trong ô (từ hôm nay) hoặc nút "Xếp lịch" mở hộp NS-05: chọn nhân viên đang làm, ca, các ngày trong tuần đang xem, lặp lại 1–8 tuần liên tiếp -> gửi mảng ngay_lam (tối đa 56 ngày, dưới giới hạn 62; ngày đã qua bị bỏ). Chuyển tuần ‹ ›, "Tuần này", lọc theo nhân viên. tu_ngay luôn là thứ Hai tính theo giờ máy người dùng.
- Ca làm việc: bảng + panel thêm/sửa/xóa; kiểm tra giờ bắt đầu < giờ kết thúc ở client; 409 CA_DA_CO_PHAN_CONG hiện đúng thông báo.
- Kiểm tra: build qua; smoke-ui.mjs thêm 25 kiểm tra Nhân sự (đổi vai quản lý -> admin ngay trong bài test), tổng 57/57 qua, chạy lặp nhiều lần ổn định. Ảnh: anh-smoke/10-nhan-vien.png, 11-tai-khoan.png, 12-xep-lich.png, 13-lich-tuan.png.
- Lưu ý khi đọc dự án: có file lạ tên `8` (nội dung "M8 window 7-") trong backend/src/modules/nhan-su/ — không phải mã, nên xóa tay (chưa đụng tới).
- Giới hạn đã biết: danh sách nhân viên trong hộp xếp lịch và bộ lọc lấy tối đa 100 người đầu; chưa thử với backend/MySQL thật; role nhan_vien vẫn chưa có giao diện xem lịch của mình (làm cùng giao diện bán hàng sau).


## Bước 9 – Giao diện web đợt 6: Báo cáo BC-01..BC-06 (đã làm; build + test giao diện bằng dữ liệu giả; CHƯA chạy với backend/MySQL thật) – hết giao diện quản lý/admin
- Đã xóa file lạ `backend/src/modules/nhan-su/8` theo yêu cầu. Giờ không còn route nào dùng ChuaLam (file pages/chung/ChuaLam.jsx còn nằm đó, không dùng).
- Màn /bao-cao có 6 tab đúng bản mẫu docs/mockup/BaoCao.dc.html: Doanh thu (/bao-cao), Sản phẩm bán chạy, Theo danh mục, Phương thức thanh toán, Chi phí nhập và doanh thu, Theo nhân viên (/bao-cao/<san-pham|danh-muc|thanh-toan|chi-phi|nhan-vien>). Một hàng bộ lọc chung phía trên (từ ngày, đến ngày mặc định từ đầu tháng đến hôm nay; "Gom theo" ngày/tuần/tháng cho BC-01 và BC-05; "Hiển thị Top N" cho BC-02), bấm "Xem báo cáo" mới tải lại; đổi tab giữ nguyên bộ lọc. Từ ngày sau đến ngày: báo lỗi và khóa nút. Để trống ngày = không giới hạn.
- BC-01: dải 3 số liệu (doanh thu, số đơn, trung bình mỗi đơn) + biểu đồ cột + khung "Bán chạy nhất" (BC-02 top 5 cùng khoảng ngày) với liên kết sang tab sản phẩm. Kỳ không có hóa đơn được điền 0 ở phía giao diện (API chỉ trả kỳ có dữ liệu) khi khoảng ngày đủ hai đầu và <= 120 kỳ; kỳ hiện tại (hôm nay / tuần này / tháng này) vẽ cột nhạt kèm chú giải "chưa hết". Nút Biểu đồ/Bảng như bản mẫu.
- BC-02/03/04/06: thanh ngang xếp hạng (giá trị ở đầu thanh), dải số liệu riêng từng báo cáo, bảng thay thế. BC-03 hiện cả tỷ lệ %, BC-04 tính % phía giao diện từ tổng tiền. BC-05: cột ghép đôi doanh thu và chi phí nhập trên CÙNG MỘT trục (không dùng hai trục), chênh lệch (có thể âm, hiện dấu −) ở dải số liệu, bảng và chú giải rê chuột.
- Biểu đồ vẽ bằng SVG/HTML thuần, không thêm thư viện (components/BieuDo.jsx: CotChart, ThanhNgang, TheBieuDo, BangSo, ChiSo, useTip). Theo quy tắc dataviz: cột <= 24px, đầu bo 4px, lưới mảnh, nhãn thưa (chỉ nhãn đỉnh), hover/focus có chú giải, mọi giá trị đều có ở dạng Bảng. SVG giữ bề rộng tối thiểu 560px và cuộn ngang trong thẻ trên điện thoại (trang không cuộn ngang).
- Màu: một chuỗi dùng màu thương hiệu #1B6B63 như bản mẫu. BC-05 cần 2 chuỗi: chạy validate_palette (skill dataviz) thấy teal #1B6B63 bị "chroma floor" (đọc như xám) nên dùng #0E9080 (doanh thu) và #C9861A (chi phí nhập): đạt dải sáng, chroma, CVD (ΔE 12.1), nhìn thường (ΔE 21.4); riêng độ tương phản của #C9861A trên nền trắng là 2,96:1 (<3:1) nên đã có chú giải chữ, chú giải rê chuột và bảng thay thế. Chưa làm chế độ tối vì toàn app chưa có.
- Kiểm tra: build qua; smoke-ui.mjs thêm 21 kiểm tra Báo cáo, tổng 78/78 qua, chạy lặp ổn định, không lỗi console; trên điện thoại 390px trang không cuộn ngang. Ảnh: anh-smoke/14-bao-cao.png, 15-bao-cao-danh-muc.png, 16-bao-cao-chi-phi.png, 17-bao-cao-di-dong.png.
- Giới hạn đã biết: chưa thử với backend/MySQL thật (số liệu giả); ô ngày dùng định dạng theo ngôn ngữ trình duyệt; "hôm nay" tính theo giờ máy người dùng còn API tính theo giờ CSDL; chưa có xuất file Excel/PDF (đặc tả không yêu cầu).


## Bước 10 – App điện thoại cho nhân viên, đợt 1 (React Native / Expo) (đã làm; test bằng bản web + API giả; CHƯA chạy trên thiết bị thật, CHƯA chạy với backend/MySQL thật)
- Quyết định: React Native (Expo SDK 57, TypeScript, Expo Router) trong thư mục mới `mobile/`; phạm vi cả app theo yêu cầu: Lịch làm việc của tôi, Gọi món (tạo/sửa order), Thanh toán + xem hóa đơn, Tạo nhanh khách hàng, và mọi API nhân viên cần. Làm từng đợt, đợt này là nền + đăng nhập + lịch + cá nhân.
- Đã có: AUTH-01 đăng nhập (token lưu SecureStore, mở lại app tự vào; mất mạng thì giữ token, 401/403 thì bỏ), phiên hết hạn giữa chừng tự về màn đăng nhập, ô "Máy chủ" trên màn đăng nhập để nhập IP máy tính (chuẩn hóa `192.168.1.10:3000` -> `http://192.168.1.10:3000/api`, được nhớ), NS-07 lịch tuần (T2–CN, chuyển tuần, "Hôm nay", "Đang diễn ra", "Nghỉ", ca kế tiếp, kéo để làm mới, lỗi + Thử lại), tab Cá nhân (tên, quyền, máy chủ, đăng xuất có xác nhận), AUTH-02 đổi mật khẩu (luật 8–72 ký tự có chữ + số, khác mật khẩu cũ; SAI_MAT_KHAU_CU hiện ở ô, không bị đăng xuất).
- Giao diện: cùng bảng màu teal và font Be Vietnam Pro với web; vùng chạm >= 48px; hộp xác nhận dựng bằng Modal (Alert không chạy trên web).
- Kiểm tra: `tsc --noEmit` sạch, `expo lint` sạch (đã bật quy tắc React Compiler nên hook useTai viết lại không setState trong effect), `expo export --platform web` qua, `mobile/scripts/smoke-web.mjs` 29/29 (playwright, API giả; ảnh ở mobile/scripts/anh-smoke/). Chạy lại: README trong mobile/.
- Giới hạn đã biết: chưa thử trên Expo Go / máy thật (SecureStore và bàn phím chỉ kiểm được trên thiết bị); "hôm nay" và "đang diễn ra" tính theo giờ điện thoại, API tính theo giờ CSDL; `npx expo install` bị chặn nên phiên bản gói ghim bằng npm; đã cài thêm eslint + eslint-config-expo (devDependencies).
- Tiếp theo (từng đợt, dừng để duyệt): Gọi món -> Thanh toán + hóa đơn -> Tạo nhanh khách hàng.

## Sửa lỗi: app Expo bản web không gọi được API (CORS)
- Triệu chứng: /api/health ra csdl "ok" nhưng app báo "Không kết nối được máy chủ". Nguyên nhân: backend chỉ cho CORS từ http://localhost:5173 (web quản lý); app Expo bản web chạy ở http://localhost:8081 nên trình duyệt chặn. CSDL không có lỗi.
- Sửa: `CORS_ORIGIN` nhận nhiều địa chỉ cách nhau bằng dấu phẩy (mặc định 5173, 8081, 19006). Nếu backend/.env của bạn đã có `CORS_ORIGIN=http://localhost:5173` thì phải sửa thành `http://localhost:5173,http://localhost:8081` rồi chạy lại backend. App trên điện thoại thật (Expo Go) không bị CORS.


## Bước 11 – App điện thoại cho nhân viên, đợt 2: Gọi món (đã làm; test bằng bản web + API giả có trạng thái; CHƯA chạy trên máy thật, CHƯA chạy với backend/MySQL thật)
- Thanh tab giờ có 4 mục: **Gọi món** (mở đầu tiên), **Order**, **Lịch làm việc**, **Cá nhân**. Màn đẩy lên trên tab: `gio-hang`, `order/[ma]`. File mới: api/{menu,hoa-don}.ts, context/GioHang.tsx, components/HopHoiThoai.tsx, utils/tien.ts, app/{gio-hang.tsx, order/[ma].tsx, (tabs)/{index,order}.tsx}; lịch cũ chuyển sang (tabs)/lich.tsx. useTai thêm `taiNgam` (tải lại không hiện vòng xoay khi quay lại màn).
- Gọi món (POS-01): lấy `GET /san-pham/menu` một lần; tìm tên KHÔNG DẤU ("ca phe" ra "Cà phê sữa") và lọc theo danh mục (danh mục lấy từ chính menu); hiện giá sau khuyến mãi, giá gốc gạch ngang; `so_ly_toi_da` = 0 -> chip "Hết nguyên liệu" và không có nút thêm; <= 10 -> "Còn N ly"; bộ đếm bị chặn ở min(99, so_ly_toi_da). Giỏ nằm trong bộ nhớ (mất khi tắt app), mỗi món một dòng + ghi chú. Tạm tính ở giỏ là ước lượng từ giá sau giảm của menu; số cuối do máy chủ tính.
- Gửi order (POS-02): `POST /hoa-don` với items [{ma_san_pham, so_luong, ghi_chu}]; lỗi 409 KHONG_DU_NGUYEN_LIEU hiện nguyên thông báo của máy chủ và GIỮ giỏ để sửa lại; thành công thì xóa giỏ, chuyển sang chi tiết order, hiện banner `canh_bao_kho` ("Sắp hết nguyên liệu: ...").
- Chi tiết order (POS-11) + sửa: chạm một dòng mở hộp sửa số lượng/ghi chú/xóa món (POS-04/05). Luật kho của backend được phản ánh bằng hộp "đã pha xong mấy ly?": khi order ĐANG PHA CHẾ mà bớt ly, xóa món hoặc hủy order thì hỏi số ly đã pha (mặc định 0 = trả hết về kho) rồi gửi `da_lam`; khi ĐÃ PHỤC VỤ thì chỉ xác nhận, không gửi da_lam (backend coi như làm xong, không trả kho). Tăng số ly không hỏi (backend trừ kho phần tăng). Dòng cuối không có nút xóa (backend cấm, phải hủy order).
- Thêm món vào order đang mở (POS-03): nút "Thêm món" đặt giỏ ở chế độ "đang thêm vào Order #N" (banner có nút Hủy), nút gửi thành "Thêm vào order" và gọi `POST /hoa-don/:ma/dong` lần lượt từng món; món nào đã vào order thì bị bỏ khỏi giỏ (lỗi giữa chừng bấm gửi lại không bị trùng).
- Gắn khách (POS-06) theo SĐT (10 số bắt đầu bằng 0, kiểm trước ở client); SĐT chưa đăng ký hiện thông báo của máy chủ ("hãy tạo khách mới" – chức năng tạo nhanh khách làm ở đợt 4). Đã phục vụ (POS-07) và Hủy (POS-09) đều có hộp xác nhận. Order đã thanh toán/đã hủy: chỉ đọc. 409 HOA_DON_DA_DONG (order bị đóng ở máy khác) -> đóng hộp và tải lại.
- Danh sách order hôm nay (POS-10): lọc theo trạng thái, kéo để làm mới, tự tải lại khi quay về tab; backend chỉ cho nhân viên xem hôm nay nên không có chọn ngày; lấy tối đa 200 order (moi_trang=200).
- Chưa làm (đợt 3): thanh toán POS-08 và xem/in hóa đơn đã thanh toán; nên hiện tại order "Đã phục vụ" chưa có nút thanh toán trong app.
- Sửa kèm: BoDem chỉ hiện biểu tượng thùng rác ở giỏ/menu (nơi giảm về 0 là xóa), trong hộp "đã pha" vẫn là dấu trừ; ô nhập trên web bỏ viền focus đôi; script kiểm thử tách khung dùng chung `scripts/lib-smoke.mjs`; đã xóa thư mục `.git` do mẫu create-expo-app tạo trong mobile/.
- Kiểm tra: `tsc --noEmit` sạch, `eslint src` sạch (`expo lint` cũng sạch), `expo export --platform web` qua; `smoke-web.mjs` 30/30 (có thêm kiểm tra mở app ở tab Gọi món), `smoke-goi-mon.mjs` 32/32 (menu, tìm không dấu, lọc, giới hạn 2 ly, giỏ, gửi đúng body, sửa/bớt/xóa với da_lam, gắn khách 3 trường hợp, thêm vào order, đã phục vụ, danh sách + lọc, hủy 2 kiểu, 409 thiếu nguyên liệu). Ảnh: mobile/scripts/anh-smoke/gm-*.png.
- Giới hạn đã biết: chưa thử máy thật / backend thật (API giả chỉ mô phỏng các luật chính); order mới trong ngày tính theo giờ CSDL còn giờ hiển thị theo giờ điện thoại; giỏ không lưu khi tắt app; mỗi món chỉ một dòng trong giỏ (cùng món khác ghi chú phải gửi hai lần hoặc thêm vào order sau).


## Bước 12 – App điện thoại cho nhân viên, đợt 3: Thanh toán + xem hóa đơn (đã làm; test bằng bản web + API giả có trạng thái; CHƯA chạy trên máy thật, CHƯA chạy với backend/MySQL thật)
- Màn chi tiết order (`order/[ma].tsx`) có nút chính **Thanh toán** cho order đang pha chế HOẶC đã phục vụ (backend cho cả hai); "Đã phục vụ" thành nút viền phụ. Hộp thanh toán (`HopThanhToan` trong components/HopHoiThoai.tsx): tổng tiền, chọn Tiền mặt (mặc định) / Chuyển khoản / Ví điện tử, gửi `POST /hoa-don/:ma/thanh-toan {phuong_thuc_thanh_toan}`.
- Tiền mặt: ô "Tiền khách đưa" (không bắt buộc) + gợi ý "Vừa đủ" và các mệnh giá lớn hơn tổng; hiện "Tiền thối" hoặc "Chưa đủ, còn thiếu"; số này CHỈ để tham khảo, không gửi lên máy chủ (backend không lưu tiền khách đưa).
- Điểm: nếu order có khách thì hộp ghi "cộng khoảng N điểm (cứ 10.000đ = 1 điểm)" (tính ở client theo hằng số của backend); sau khi thanh toán banner hiện số điểm thật máy chủ trả về (`diem_cong`, `diem_hien_tai`). Khách lẻ: "không tích điểm", thanh toán vẫn bình thường (khớp backend: không khách thì diem_cong = 0).
- Hóa đơn đã thanh toán (POS-11): chỉ đọc, hiện ngày giờ đầy đủ, phương thức thanh toán, tiền hàng / giảm giá / tổng tiền ĐÃ CHỐT (`tong_tien`), khuyến mãi từng dòng, (nút "Chia sẻ hóa đơn" làm ở bước này đã BỎ ở Bước 13). Chưa có in nhiệt/PDF.
- Lỗi: 409 HOA_DON_DA_DONG (order bị hủy/thanh toán ở máy khác) -> đóng hộp và tải lại để hiện đúng trạng thái; lỗi khác hiện ngay trong hộp. Backend nhận thanh toán nhiều lần chỉ chốt một lần (khóa dòng hóa đơn), nên bấm đúp không thu hai lần; nút chuyển sang vòng xoay khi đang gửi.
- Ghi chú nhỏ: banner "sắp hết nguyên liệu" chỉ hiện khi order còn mở; Banner có thêm kiểu `ok` (xanh); radio dùng `aria-checked` để trình đọc màn hình/kiểm thử web đọc được. Tách API giả dùng chung ra `scripts/mock-api.mjs` (thêm /thanh-toan).
- Kiểm tra: `tsc --noEmit`, `eslint src`, `expo lint` sạch; `expo export --platform web` qua; `smoke-web` 30/30, `smoke-goi-mon` 32/32, `smoke-thanh-toan` 15/15 (hộp thanh toán, tiền thối / thiếu, chọn chuyển khoản ẩn ô tiền, body gửi đúng, banner điểm 8 / 48, hóa đơn read-only, nội dung chia sẻ, lọc "Đã thanh toán", khách lẻ + chuyển khoản, 409 khi order bị hủy giữa chừng). Ảnh: mobile/scripts/anh-smoke/tt-*.png.
- Giới hạn đã biết: chưa thử máy thật / backend thật; chuyển khoản và ví chỉ GHI NHẬN phương thức, chưa nối cổng thanh toán hay mã QR; số điểm "dự kiến" ở hộp là ước tính, số thật là của máy chủ; chia sẻ trên web phụ thuộc trình duyệt có `navigator.share`.
- Tiếp theo (đợt 4): Tạo nhanh khách hàng (KH-01 tạo, KH-03 tìm theo SĐT) ngay trong hộp "Gắn khách" khi SĐT chưa đăng ký.


## Bước 13 – Bỏ nút "Chia sẻ hóa đơn" và thiết kế lại màn hóa đơn đã thanh toán (app nhân viên)
- Lý do bỏ: nút chia sẻ là phần tự thêm (spec POS-11 chỉ nói xem/in hóa đơn), chưa ai cần. Đã xóa `Share`, hàm `vanBanHoaDon` và kiểm tra chia sẻ trong smoke-thanh-toan.
- Màn hóa đơn đã thanh toán dựng lại thành biên lai (component mới `components/HoaDon.tsx`, dùng khi order ở trạng thái đã thanh toán; order còn mở / đã hủy giữ bố cục cũ): tiêu đề "Hóa đơn #N"; đầu trang có dấu tích xanh, "Đã thanh toán", TỔNG TIỀN cỡ lớn, ngày giờ, và (ngay sau khi thanh toán) viên thuốc "Cộng N điểm, khách có M điểm" hoặc "Khách lẻ, không tích điểm"; tờ biên lai trắng gồm các món (ghi chú, khuyến mãi từng dòng), đường đứt nét có hai khuyết bên hông, tiền hàng / giảm giá / tổng tiền, đường đứt nét thứ hai, rồi thanh toán / nhân viên / khách; cuối trang có hai nút hành động tiếp theo: **Order mới** (về tab Gọi món) và **Về danh sách order** — thay cho khoảng trống khi bỏ nút chia sẻ. Bỏ chip trạng thái ở thanh tiêu đề (đã có trong đầu trang) và banner xanh cũ.
- Kiểm tra: tsc, eslint sạch; smoke-thanh-toan 14/14 (thay kiểm tra chia sẻ bằng kiểm tra nút "Về danh sách order" / "Order mới"), smoke-goi-mon 32/32. Ảnh: mobile/scripts/anh-smoke/tt-02-hoa-don-da-thanh-toan.png.
- Giới hạn: đã đo trên bản web; đường đứt nét dựng bằng viền đứt trong khung cắt (cách làm chạy được trên cả Android lẫn iOS) nhưng chưa xem trên máy thật.


## Bước 14 – App điện thoại cho nhân viên, đợt 4: Tìm và tạo nhanh khách hàng (đã làm; test bằng bản web + API giả có trạng thái; CHƯA chạy trên máy thật, CHƯA chạy với backend/MySQL thật) – hết 4 đợt app nhân viên
- Hộp "Gắn khách" (POS-06) làm lại thành `components/HopKhach.tsx`, thay HopGanKhach cũ. Một ô "Số điện thoại hoặc tên khách":
  - đủ 10 số bắt đầu bằng 0 -> gắn ngay (`POST /hoa-don/:ma/khach-hang`); máy chủ báo 404 -> hiện "Số ... chưa đăng ký thành viên" + nút **Tạo khách mới**;
  - gõ tên hoặc một phần số -> KH-03 `GET /khach-hang?tu_khoa=` (tối đa 20 khách, tìm không phân biệt dấu do máy chủ), hiện danh sách tên / SĐT / điểm, chạm một khách để gắn; không ra ai -> "Không tìm thấy khách nào khớp" + **Tạo khách mới**; đủ 20 kết quả thì nhắc gõ thêm để lọc.
- Tạo nhanh (KH-01): form tên + SĐT, điền sẵn phần đã gõ (toàn số -> điền ô SĐT, còn lại -> ô tên); kiểm tra trước ở client theo backend (tên 1–100 ký tự, SĐT 10 số bắt đầu bằng 0); `POST /khach-hang` rồi gắn luôn vào order; điểm bắt đầu từ 0. 409 TRUNG_SDT (người khác vừa tạo cùng số) -> quay về ô tìm với số đó + báo "đã có khách, bấm Tìm để gắn đúng khách" (KHÔNG tự gắn, tránh gắn nhầm người khác tên); tạo xong mà gắn lỗi (vd. order vừa bị đóng) -> khách vẫn được lưu, báo rõ và quay về ô tìm để thử lại không tạo trùng; HOA_DON_DA_DONG -> đóng hộp và tải lại order.
- Khách lẻ vẫn là mặc định: không gắn khách thì thanh toán bình thường, không tích điểm (xem Bước 12). Sửa khách (KH-02), lịch sử mua (KH-04), top khách (KH-05) chỉ dành cho quản lý/admin nên không có trong app nhân viên.
- File mới: api/khach-hang.ts, components/HopKhach.tsx, scripts/smoke-khach.mjs; mock-api.mjs thêm khách hàng (tìm, tạo, trùng SĐT, gắn theo SĐT).
- Kiểm tra: tsc, eslint sạch; smoke-khach 15/15 (để trống, tìm không dấu, chọn từ danh sách, không ra khách, tạo khách có kiểm tra client, trùng SĐT, tạo + gắn, SĐT chưa đăng ký điền sẵn, order bị hủy giữa chừng), smoke-goi-mon 31/31, smoke-thanh-toan 14/14, smoke-web 30/30. Ảnh: mobile/scripts/anh-smoke/kh-*.png.
- Giới hạn đã biết: chưa thử máy thật / backend thật; không có màn quản lý danh sách khách trong app (chỉ tìm theo từ khóa tối đa 20); chưa có sửa nhầm tên khách ngay tại quầy (phải nhờ quản lý, KH-02); không gắn khách ngay từ giỏ trước khi gửi order (gắn sau khi gửi).

## Bước 15 – Trang Hóa đơn trên web (quản lý / admin)
**Lý do:** backend chỉ cho nhân viên xem hóa đơn của hôm nay (403 nếu khác); quản lý cần tra lại các ngày trước (POS-10, POS-11).
**Đã làm**
- `frontend/src/api/hoa-don.api.js`: `dsHoaDon(loc)` → GET /hoa-don, `chiTietHoaDon(ma)` → GET /hoa-don/:ma.
- `frontend/src/pages/hoa-don/index.jsx`: chọn ngày (‹ ô ngày › và nút "Hôm nay", mặc định hôm nay, không chọn tương lai), lọc trạng thái + nhân viên; tải tối đa 200 hóa đơn/ngày rồi phân trang phía client (12/trang); dải số liệu: doanh thu đã thanh toán (chỉ cộng `da_thanh_toan`), đang xử lý, đã hủy; có cảnh báo nếu ngày đó > 200 hóa đơn (số liệu chỉ tính phần đã tải).
- `frontend/src/pages/hoa-don/HoaDonPanel.jsx`: chi tiết (món, đơn giá, ghi chú, khuyến mãi đã áp, tiền hàng/giảm giá/tổng) + nút **In hóa đơn** (`window.print()`, CSS `@media print` chỉ in khung này).
- Sửa chung: icon `hoaDon`, nhóm menu "Bán hàng → Hóa đơn", route `/hoa-don` (admin + quản lý), helper `TEN_TRANG_THAI_HD`, `CHIP_TRANG_THAI_HD`, `gioPhut` trong `utils/format.js`, CSS cuối `styles/index.css`.
**Kiểm thử:** `frontend/scripts/smoke-ui.mjs` thêm mock `/hoa-don`, `/hoa-don/:ma` và 12 kiểm tra mới → 90/90 đạt; ảnh `anh-smoke/18-hoa-don.png`, `19-hoa-don-di-dong.png`. Chạy lại: `npm run build && npx vite preview --port 4173 &` rồi `node scripts/smoke-ui.mjs`.
**Giới hạn:** mới kiểm thử bằng dữ liệu giả; chưa chạy với backend/MySQL thật; chưa thử in thật ra giấy.


## Bước 16 – Ẩn trang/tab web admin: backend + script (đợt 1/2; đã làm, đã test; frontend làm ở đợt 2)
**Yêu cầu (người dùng chốt):** khi bận (bảo trì) chạy script để ẩn trang; bấm vào thì hiện "trang này không khả dụng". Quyết định: (1) mục menu của trang bị ẩn VẪN HIỆN, làm mờ + icon khóa, bấm vào ra thông báo; (2) ẩn được riêng từng TAB; (3) KHÔNG khóa API (app điện thoại dùng chung /hoa-don, /san-pham/menu, /nhan-su/lich-tuan; đây không phải biện pháp bảo mật); (4) lưu ở file JSON, không cần MySQL/XAMPP.
**Đã làm**
- `backend/config/trang-an.json` (mặc định `{}`): `{ "<ma>": { "ly_do": "...", "luc": "<ISO>" } }`. Đường dẫn đổi được bằng biến TRANG_AN_FILE (dùng cho test).
- `backend/src/config/trang.js`: danh sách mã hợp lệ (trang: hoa-don, san-pham, khuyen-mai, kho, khach-hang, lich-lam-viec, nhan-vien, tai-khoan, bao-cao; tab: `<trang>/<tab>` khớp khóa tab trong frontend). Ẩn mã trang = ẩn mọi tab con; ẩn mã tab = chỉ tab đó. Thêm trang/tab mới ở frontend thì thêm vào file này.
- `backend/src/modules/he-thong/*` (5 file): `GET /api/he-thong/trang-an` (cần đăng nhập, mọi quyền) → `{ ok, data: { trang_an: { ma: { ly_do, luc } } } }`. Đọc file mỗi request (file nhỏ, không cần restart backend); file hỏng thì coi như không ẩn gì + cảnh báo console. Ghi file bằng tạm rồi đổi tên (không ghi dở). Dòng gắn route trong `backend/src/routes.js`.
- `scripts/an-trang/an-trang.js`: `ds`, `an <ma...> [--ly-do "..."]`, `hien <ma...>`, `hien-het`. Mã sai thì từ chối cả lệnh (không ghi một phần), in danh sách mã hợp lệ; ẩn tab con rồi `hien` tab khi cha còn ẩn thì có cảnh báo. Dùng chung service với backend, không đụng CSDL/.env.
- Test: `backend/tests/he-thong.test.js` – 7/7 qua (mã hợp lệ, ẩn/hiện, quy tắc cha-con, file hỏng, endpoint 401 + 200, chạy thật script). Test không cần MySQL (xác thực được thay bản giả). Chạy lại: `cd backend && npm install && node --test tests/he-thong.test.js`.
**Giới hạn:** chưa có frontend (đợt 2: context tải danh sách + tải lại định kỳ, `RequireTrang`, trang thông báo, menu mờ + khóa, ẩn tab trong thanh tab); chưa chạy `npm test` toàn bộ (cần MySQL); chỉ ẩn ở giao diện.


## Bước 17 – Ẩn trang/tab web admin: frontend (đợt 2/2; đã làm, đã test bằng dữ liệu giả; CHƯA chạy với backend/MySQL thật)
**Cách hoạt động:** sau khi đăng nhập, web gọi `GET /api/he-thong/trang-an` rồi hỏi lại mỗi khi đổi trang, khi tab trình duyệt hiện lại, và mỗi 30 giây (`CHU_KY_MS` trong TrangAnContext). Vậy sau khi chạy `node scripts/an-trang/an-trang.js an ...` thì người đang mở web thấy thay đổi trong tối đa ~30 giây hoặc ngay khi bấm sang trang khác; không cần tải lại trang, không cần khởi động lại backend.
**Đã làm (frontend/src)**
- `api/he-thong.api.js`, `utils/trang-an.js` (quy tắc cha-con, khớp backend), `context/TrangAnContext.jsx` (Provider đặt trong AuthProvider ở App.jsx; có `daTai` để chưa vẽ trang khi chưa biết trạng thái ẩn; lỗi mạng/500 thì GIỮ NGUYÊN danh sách cũ, lần đầu lỗi thì coi như không ẩn gì).
- `pages/chung/TrangKhongKhaDung.jsx`: "Trang này hiện không khả dụng" + lý do + nút Kiểm tra lại (hỏi lại ngay) + Về trang chủ.
- `routes/RequireTrang.jsx` + `AppRoutes.jsx`: bọc 9 trang (hoa-don, san-pham, khuyen-mai, kho, khach-hang, lich-lam-viec, nhan-vien, bao-cao, tai-khoan). Ẩn trang = thay nội dung trang, menu và khung vẫn còn.
- `components/TabAn.jsx` (`VienTab`, `NoiDungTab`) dùng trong 4 trang có tab (kho, khach-hang, nhan-su/LichLamViec, bao-cao): tab bị ẩn mờ đi + icon khóa nhưng vẫn bấm được, bấm vào thì khung nội dung hiện thông báo (Báo cáo: thông báo thay cả hàng bộ lọc).
- `layouts/MainLayout.jsx`: mỗi mục menu có `ma` (mã trang/tab đích): mục bị ẩn mờ đi + icon khóa + `title` ghi lý do + chữ "(không khả dụng)" cho trình đọc màn hình; vẫn bấm được. Mục Tồn kho/Khách hàng/Lịch làm việc/Báo cáo dùng mã của tab đầu (đích của link), nên ẩn tab đầu thì mục menu cũng mờ.
- `components/Icon.jsx` thêm icon `oKhoa`; `styles/index.css` thêm `.khoa`, `.dau-khoa`.
**Kiểm thử:** `frontend/scripts/smoke-trang-an.mjs` (mới) – 27/27 đạt: menu mờ/khóa, thông báo + lý do, gõ thẳng URL, ẩn tab Lịch sử nhập, ẩn tab Báo cáo chi phí (mất cả bộ lọc), ẩn trang cha chặn cả tab con, tự hỏi lại sau 30 giây, nút Kiểm tra lại, endpoint 500 giữ nguyên trạng thái, điện thoại không cuộn ngang, không lỗi console. `smoke-ui.mjs` (thêm mock `/he-thong/trang-an`) vẫn 90/90. Backend `tests/he-thong.test.js` 7/7. Ảnh: anh-smoke/20..23-trang-an-*.png. Chạy lại: `cd frontend && npm run build && (npx vite preview --port 4173 &) && node scripts/smoke-trang-an.mjs`.
**Giới hạn:** chỉ ẩn ở giao diện (API không bị khóa, theo quyết định ở Bước 16); người đang nhập dở form trong trang vừa bị ẩn sẽ mất phần chưa lưu (trang bị thay bằng thông báo); chưa chạy với backend/MySQL thật; app điện thoại nhân viên không bị ảnh hưởng.
- Bước 18: gom script ẩn trang vào thư mục scripts/an-trang/ (an-trang.js + HUONG-DAN.md). Lệnh mới: node scripts/an-trang/an-trang.js ds|an|hien|hien-het; đã cập nhật mọi chỗ nhắc tới đường dẫn cũ.


## Bước 19 – Rà soát ảnh hưởng của chức năng ẩn trang (mobile và các chức năng khác)
- So sánh bản gốc với bản hiện tại: thư mục `mobile/` KHÔNG đổi file nào, không có chữ "he-thong" trong mobile. Backend chỉ sửa đúng 1 dòng (`routes.js`, gắn /api/he-thong) + file mới; bảng route của app thật (72 route) chỉ thêm đúng 1 route `GET /api/he-thong/trang-an`, mọi route cũ giữ nguyên.
- Frontend: chỉ sửa menu, 9 route, 4 trang có thanh tab, App.jsx, Icon, CSS; `smoke-ui.mjs` 90/90 (chức năng cũ không hỏng), `smoke-trang-an.mjs` 29/29.
- Rủi ro tìm thấy và đã xử lý: (1) máy chủ treo ở /he-thong làm kẹt "Đang tải…" -> thêm giới hạn chờ 5 giây, quá hạn thì mở trang bình thường; (2) đọc file lỗi tạm thời (Windows khóa file lúc script đổi tên) làm trang đang ẩn bị mở nhầm 30 giây -> backend giữ bản đọc tốt gần nhất; (3) mã trang rỗng làm hàm tìm ẩn lỗi -> trả null. Đã thêm test cho cả ba (backend 8/8; frontend: kịch bản treo và 404).
- Backend cũ chưa có endpoint (404) hoặc lỗi 500: web không ẩn gì và dùng bình thường (đã test).
- Không có đường nào làm admin bị khóa khỏi hệ thống: đăng nhập, đổi mật khẩu, đăng xuất không thuộc danh sách có thể ẩn; ẩn xong gỡ bằng `node scripts/an-trang/an-trang.js hien-het` (không cần web/DB).
- Chưa kiểm tra được: bộ test backend đầy đủ (cần MySQL, sandbox không có; chạy `cd backend && npm test` trên máy có XAMPP), app điện thoại chạy thật.

## Tối ưu tái sử dụng dữ liệu phía frontend (kế hoạch 6 bước; làm từng bước, duyệt xong mới sang bước kế)
- Thuật toán chốt: (A) cache theo khóa + stale-while-revalidate + gộp request đang bay; (B) vô hiệu hóa theo nhãn khi ghi; (C) tìm kiếm cục bộ cho bảng nhỏ (hybrid, chuẩn hóa không dấu như collation MySQL); (D) dùng lại kết quả từ khóa ngắn hơn cho bảng lớn (nếu cần); (E) ETag/phiên bản bảng ở backend (để sau). Quyết định: tự viết cache (không dùng TanStack Query), chủ yếu làm frontend.
- BƯỚC 0 – đo baseline (xong): thêm `frontend/scripts/do-request/` (xem README.md trong đó). Chạy: `cd frontend && bash scripts/do-request/chay.sh baseline`. Kết quả baseline.json: 36 request chạm DB trong 5 kịch bản, 12 trong đó lặp khóa (tối thiểu có thể tiết kiệm); thêm 13 request không chạm DB.
  - chuyen-tab-kho 10 (lặp 3); vao-lai-trang 12 (lặp 6); go-roi-xoa-tim 5 (lặp 2); go-tang-dan 4 (lặp 0, nhưng cả 4 là tập con của nhau → lọc cục bộ còn 0); dung-chung-nhan-su 5 (lặp 1).
  - Phát hiện: `/he-thong/trang-an` bị gọi lại mỗi lần đổi trang (TrangAnContext, theo thiết kế) nhưng backend chỉ đọc file JSON, không chạm DB → tách riêng khỏi số liệu DB; không phải đối tượng cache ở bước 1-4.
  - Phát hiện: `PhieuNhapForm` (nằm trong tab Tồn kho) tự tải dsNcc + dsNguyenLieu; `TonKhoTab` gọi dsTonKho 2 lần (có lọc + chỉ sắp hết); `khuyen-mai/index` và `san-pham/index` đều tải dsSanPham/dsNguyenLieu riêng.
  - Giới hạn của bộ đo: backend giả (không đo thời gian SQL thật); "lặp" là cận dưới vì lần tải đầu mỗi kịch bản không tính.
- BƯỚC 1 – lõi cache (xong): thêm `frontend/src/api/cache.js` (thuật toán A + B), nâng `frontend/src/hooks/useApi.js`, test `frontend/tests/cache.test.mjs` (`cd frontend && npm test`, 10/10), `frontend/scripts/do-request/kiem-tra-cache-ca.mjs` (12/12).
  - cache.js (không phụ thuộc React): mục cache theo KHÓA (đường dẫn + tham số đã chuẩn hóa, gồm cả trang và từ khóa; cùng quy tắc bỏ giá trị rỗng với api/http.js). `lay(khoa, ham, {ttl, nhan, ep})`: còn tươi -> trả ngay, không gọi server; đang có request cùng khóa -> dùng chung (gộp); hết hạn/bị vô hiệu hóa/chưa có/ep -> gọi. Mỗi mục có số thứ tự lần gọi (`lan`): chỉ lần gọi MỚI NHẤT được ghi vào cache (request bay trước khi vô hiệu hóa về muộn không ghi đè dữ liệu mới). Lỗi không được lưu, dữ liệu cũ giữ nguyên. `voHieu(nhan)` đánh dấu cũ theo nhãn + báo cho component đang hiển thị tự tải lại (sẽ dùng ở Bước 4). Giới hạn 300 mục (bỏ mục lâu không dùng, không bỏ mục đang có người nghe). `xoaTatCa()` gọi khi đăng nhập/đăng xuất/hết phiên để người sau không thấy dữ liệu của người trước.
  - useApi(ham, deps, tuyChon?): KHÔNG truyền tuyChon = hành vi cũ y nguyên. Truyền `{khoa, ttl, nhan}` = dùng cache: còn tươi -> hiện ngay, không gọi; cũ -> hiện dữ liệu cũ ngay và làm mới nền (`dangLamMoi`), không nháy "Đang tải…"; chưa có -> loading rồi gọi. `reload()` luôn gọi server rồi cập nhật mục cache cho mọi nơi dùng chung khóa.
  - Điểm thử nghiệm DUY NHẤT ở bước này: danh sách ca (`tuyChonCa` trong api/nhan-su.api.js, TTL 1 phút), dùng chung giữa `LichTuan` và `CaLamViecTab`. Các trang khác chưa đổi (Bước 2).
  - Đo (sau-buoc-1 so với baseline): 36 -> 35 request chạm DB; chỉ kịch bản dung-chung-nhan-su giảm (5 -> 4, hết gọi lại /nhan-su/ca-lam-viec); các kịch bản khác giữ nguyên là ĐÚNG vì chưa dùng cache.
  - Kiểm chứng: smoke-ui vẫn 90/90 (không hỏng chức năng cũ). Thử phá có chủ đích: tắt `xoaCache()` ở đăng nhập/đăng xuất thì kiem-tra-cache-ca báo FAIL đúng chỗ (rồi đã khôi phục).
  - Lưu ý chạy smoke-ui.mjs: ESM không đọc NODE_PATH nên `import { chromium } from 'playwright'` lỗi nếu playwright không nằm trong node_modules của frontend; cách chạy bản sao đổi dòng import sang createRequire như ở do-request/*.mjs.
  - Chưa làm / hạn chế: TTL chỉ đúng với dữ liệu thay đổi từ chính máy này (ghi -> reload/voHieu); thiết bị khác đổi dữ liệu thì chỉ được cập nhật khi hết TTL. Chưa có test hook cho trường hợp đổi khóa liên tục khi đang gõ tìm kiếm (sẽ kiểm ở Bước 3).
- BƯỚC 2 – áp cache cho dữ liệu dùng chung (xong). Kết quả đo: 36 -> 22 request chạm DB (-39%): chuyen-tab-kho 10->5, vao-lai-trang 12->5, dung-chung-nhan-su 5->3; go-roi-xoa-tim và go-tang-dan giữ nguyên (là tìm kiếm trong danh sách phân trang, thuộc Bước 3/4).
  - File mới: `api/nhan-cache.js` (bảng nhãn NHAN + KHI_GHI "ghi gì thì làm cũ gì" + `ghi()`), `api/nguon.js` (`nguon(ten, tham, goi, {ttl, nhan})` = khóa + hàm tải + TTL + nhãn khai báo MỘT LẦN ở lớp api để mọi nơi dùng chung đúng khóa và đúng hình dạng kết quả), `useNguon(n)` trong hooks/useApi.js. Test: tests/nhan-cache.test.mjs, scripts/do-request/kiem-tra-cache-du-lieu-chung.mjs.
  - Nguồn dùng chung (TTL): danh mục (5 phút); nguyên liệu/nhà cung cấp/nhân viên/sản phẩm/ca cho ô chọn (1 phút); menu và tồn kho (15 giây vì tồn đổi theo từng order, kể cả từ thiết bị khác). Màn dùng: san-pham/index (dm, menu, nl), kho/PhieuNhapForm (ncc, nl), kho/LichSuNhapTab (ncc), khuyen-mai/index (sp), hoa-don/index (nhân viên), nhan-su/LichTuan (ca, nhân viên đang làm), nhan-su/CaLamViecTab (ca), kho/TonKhoTab.
  - TonKhoTab: trước đây 2 request mỗi lần mở (bảng có lọc + `chi_sap_het=true` cho cảnh báo). Nay cảnh báo = danh sách tồn kho ĐẦY ĐỦ lọc theo cờ `sap_het` (cùng quy tắc `so_luong_ton <= muc_ton_toi_thieu` của backend); khi chưa lọc thì bảng và cảnh báo dùng chung 1 mục cache = 1 request. Khi gõ tìm kiếm bảng vẫn gọi server theo từ khóa (Bước 3 sẽ lọc cục bộ).
  - TẤT CẢ hàm ghi ở lớp api (kho, san-pham, nhan-su, khuyen-mai, khach-hang) đã bọc `.then(ghi(KHI_GHI.x))`: ghi thành công thì `sauKhiGhi` bỏ kết quả mọi request đang bay và đánh dấu cũ các mục mang nhãn liên quan; component đang hiển thị tự tải lại. Ghi lỗi (ví dụ 409) không vô hiệu hóa gì. Hàm ghi MỚI phải bọc ghi(...), nếu không dữ liệu dùng chung sẽ cũ tới hết TTL.
  - Quy tắc hiển thị: HẾT HẠN thì hiện dữ liệu cũ ngay và làm mới nền; BỊ VÔ HIỆU HÓA (vừa ghi) thì KHÔNG hiện dữ liệu cũ, chờ dữ liệu mới. `reload()` dùng chung request đang bay (an toàn vì mỗi lần ghi đã bỏ các request bay trước đó) nên các `reload()` thủ công còn lại ở trang không gây request trùng với tự tải lại theo nhãn; sẽ gỡ dần ở Bước 4.
  - LỖI TÌM RA VÀ ĐÃ SỬA (lỗi của Bước 1, lộ ra khi bài kiểm tra trình duyệt chạy luồng ghi): `voHieu()` duyệt thẳng `kho.values()` trong khi hook được báo tin gọi `lay()` ngay lúc đó; `lay()` xóa rồi thêm lại khóa để đánh dấu "vừa dùng" nên mục bị đẩy xuống cuối Map và bị gặp lại mãi -> vòng lặp vô hạn, trang đứng hình sau khi thêm ca. Sửa: duyệt trên bản sao (`[...kho.values()]`) ở voHieu và sauKhiGhi. Test hồi quy: 'người nghe gọi lay() ngay trong lúc được báo tin...' (hoàn lại bản cũ thì test báo lỗi). Unit test Bước 1 không bắt được vì listener trong test không gọi lay.
  - Kiểm chứng: unit 17/17 (npm test), tích hợp 12 + 17 kiểm tra đạt, smoke-ui 90/90. Thử phá: bỏ `ghi()` khỏi taoNguyenLieu thì 4 kiểm tra FAIL (nguyên liệu mới không hiện trong ô chọn/cảnh báo, Tồn kho không tải lại); khôi phục thì đạt.
  - Chưa làm / hạn chế: danh sách có phân trang + tìm kiếm (Nguyên liệu, NCC, Sản phẩm, Khuyến mãi, Nhân viên, Tài khoản, Lịch sử nhập) chưa cache -> Bước 3/4. Các ô chọn giới hạn 100 dòng (như cũ). Hóa đơn tạo từ app điện thoại không đi qua lớp api của web nên menu/tồn kho chỉ cập nhật khi hết TTL (15 giây) hoặc khi có ghi từ web.
- BƯỚC 3 – tìm kiếm cục bộ cho bảng nhỏ (xong). Đo: 22 -> 4 request chạm DB so với baseline 36 (-89%): chuyen-tab-kho 1, vao-lai-trang 2, go-roi-xoa-tim 0, go-tang-dan 0, dung-chung-nhan-su 1. (Bộ đo không tính lần tải đầu mỗi kịch bản; "gõ/xóa/đổi trang" thành 0 request là phần tiết kiệm thật.)
  - Thuật toán: `nguonBang` (api/nguon.js) tải MỌI trang của bảng (backend giới hạn 100 dòng/trang, `layPhanTrang`) gộp thành MỘT mục cache `{data, tong_so_ban_ghi, daDu}`. `useBangNho` (hooks/useBangNho.js) lọc + đếm + phân trang trong bộ nhớ: gõ phím / đổi bộ lọc / sang trang = 0 request. `useDong` lấy mảng cho ô chọn, dùng CHUNG mục cache với trang danh sách.
  - Ngưỡng: bảng > 500 dòng thì chỉ lấy trang đầu, `daDu = false` và giao diện QUAY VỀ tìm ở máy chủ như trước (debounce 300ms, cache theo từng trang + từ khóa). Bảng lớn vì vậy tốn 2 request lúc vào (trang 100 dòng để biết quá lớn + trang hiển thị). Có thể đổi `toiDa` trong từng nguồn.
  - Áp cho: Nguyên liệu, Nhà cung cấp, Sản phẩm (+ bộ lọc danh mục, trạng thái), Nhân viên, Tài khoản; ô chọn ở PhieuNhapForm, Lịch sử nhập, Sản phẩm, Khuyến mãi, Hóa đơn, Lịch tuần. Tồn kho: lọc cục bộ từ mục `nguonTonKho` duy nhất (không còn request theo từ khóa).
  - Đã bỏ các nguồn `nguon*TatCa` / `nguonNhanVienDangLam` (thay bằng `*Bang`, `*MayChu`); thêm `utils/tim-kiem.js` (chuanHoa, khopTuKhoa, khopBoLoc, catTrang), `hooks/useTre.js`, tùy chọn `bat` của useApi.
  - GIẢ ĐỊNH CHƯA KIỂM CHỨNG TRÊN MYSQL THẬT: `chuanHoa` coi 'đ' = 'd' (kỳ vọng của utf8mb4_unicode_ci; utf8mb4_vietnamese_ci mới tách riêng). Sandbox không có MySQL nên CHƯA chạy được. Chạy `node scripts/kiem-tra-collation.js` (cần MySQL bật + backend/.env + `npm i` trong backend) để đối chiếu; lệch thì đặt `DUNG_D_GACH = false` trong utils/tim-kiem.js.
  - Khác biệt hành vi: tìm cục bộ so khớp chuỗi con trên các cột backend đang LIKE (tên; NCC: tên + SĐT; nhân sự: họ tên + SĐT + tên đăng nhập). Nếu backend thêm cột tìm kiếm thì phải thêm vào `truongTim` của trang.
  - Lỗi tìm ra: mock backend chuẩn hóa sai chữ Đ HOA (đổi đ->d trước khi hạ chữ thường) nên bài đối chiếu cục bộ-vs-máy chủ báo lệch ở "đường"; đã sửa mock (frontend đúng).
  - Kiểm chứng: unit 26/26; tích hợp 12 + 17 + 25 kiểm tra đạt (gồm đối chiếu 13 từ khóa cục bộ == máy chủ giả, bảng 600 dòng quay về máy chủ); smoke-ui 90/90. Thử phá: DUNG_D_GACH=false -> 1 unit FAIL; bỏ reset về trang 1 -> 12 kiểm tra FAIL (đã khôi phục).
  - Hạn chế: ô chọn chỉ thấy tối đa số dòng đã tải (500); dữ liệu đổi từ thiết bị khác chỉ cập nhật sau TTL (1 phút).
- BƯỚC 4 – các danh sách còn lại + bảng vô hiệu hóa (xong). Đo: 22 (Bước 2) -> 4 (Bước 3) -> 2 request chạm DB so với baseline 36 (-94%): chuyen-tab-kho 1, vao-lai-trang 1, 3 kịch bản còn lại 0.
  - Cache (từng bộ lọc / từng trang, khóa như Bước 1-2) thêm cho: Hóa đơn (danh sách + chi tiết), Lịch sử nhập (danh sách + chi tiết), Khuyến mãi (danh sách + chi tiết), Lịch tuần, Khách hàng (tìm theo từ khóa, top khách, lịch sử mua). Nguồn khai báo trong api/*.api.js (`nguonDsHoaDon`, `nguonPhieuNhap`, `nguonKhuyenMai`, `nguonLichTuan`, `nguonTimKhach`, ...). `useNguon(n, { bat })` cho phép tạm tắt (ô nhập sai, chưa có từ khóa).
  - Vì sao KHÔNG lọc cục bộ cho nhóm này: khuyến mãi lọc theo sản phẩm bằng JOIN ở máy chủ; phiếu nhập lọc theo khoảng ngày; hóa đơn tới 200 dòng/ngày và đổi liên tục; khách hàng tìm tối đa 20 kết quả. Chỉ cache theo khóa là đủ và an toàn.
  - TTL: hóa đơn HÔM NAY 15 giây (có order mới liên tục từ POS/app, web không có hàm ghi nào để biết), hóa đơn ngày cũ 1 phút; chi tiết hóa đơn 15 giây; chi tiết phiếu nhập 5 phút (phiếu đã lập không sửa được; đổi tên NCC vẫn làm cũ nhãn PHIEU_NHAP); còn lại 1 phút. Thêm nhãn HOA_DON (chưa hàm ghi nào dùng; có chỗ sẵn cho sau này).
  - Bảng vô hiệu hóa: KHI_GHI đã đủ cho mọi hàm ghi. Test mới `tests/ghi-day-du.test.mjs` quét mã nguồn: mọi `http.post/patch/put/xoa` trong src/api (trừ auth) phải bọc `.then(ghi(KHI_GHI.x))`, x phải tồn tại -> thêm hàm ghi mà quên bọc thì test đỏ.
  - `reload()` thủ công sau khi ghi: GIỮ NGUYÊN, không xóa. Lý do: đo cho thấy chúng không tốn thêm request (ghi() đã kích hoạt tải lại, reload() gộp vào request đang bay: thêm khách -> danh sách chỉ tải lại đúng 1 lần), và chúng còn cho `await` biết danh sách đã có dữ liệu mới trước khi chọn dòng vừa lưu. Chúng cũng là lưới an toàn: thử bỏ ghi() khỏi taoKhach thì bài trình duyệt vẫn qua (reload thủ công che lỗi), chỉ test quét mã nguồn mới bắt được.
  - Sửa 1 phép kiểm của smoke-ui.mjs: "Hóa đơn: nút Hôm nay quay lại hôm nay" trước đây dựa vào việc request cuối cùng mang ngày hôm nay; nay hôm nay được dùng lại từ cache (0 request) nên kiểm bằng ngày hiển thị trong ô `#hd-ngay` và nút "Hôm nay" biến mất. Đó là thay đổi hành vi có chủ đích, không phải lỗi.
  - Mock backend bổ sung: hóa đơn (+chi tiết), chi tiết phiếu nhập / khuyến mãi, khách hàng (tìm, top, lịch sử, POST có trạng thái).
  - Kiểm chứng: unit 28/28; tích hợp 12 + 17 + 25 + 15 kiểm tra đạt; smoke-ui 90/90 (sau khi sửa phép kiểm trên). Thử phá: bỏ ghi() khỏi taoKhach -> unit FAIL (đã khôi phục).
  - Chưa làm: trang Báo cáo (doanh thu, chi phí, xếp hạng) vẫn chưa cache. Đây là truy vấn tổng hợp nặng nhất nhưng phụ thuộc hóa đơn do POS/app tạo nên dữ liệu có thể cũ tới 1 phút; cần bạn quyết định chấp nhận độ trễ đó. Công thức sản phẩm, chi tiết khuyến mãi báo cáo hiệu quả cũng chưa cache.
- BƯỚC 4b – cache trang Báo cáo (xong, theo yêu cầu "chấp nhận độ trễ"). Đo kịch bản mới `xem-bao-cao` (Sản phẩm bán chạy → rời sang Sản phẩm → quay lại → đổi từ ngày rồi đổi lại): 11 -> 7 request chạm DB; riêng request báo cáo 7 -> 3 (4 request còn lại là lần đầu mở trang Sản phẩm, hợp lệ). Tổng 6 kịch bản: 47 -> 9 (-81%).
  - `nguonBaoCao(ten, tham, goi)` trong api/bao-cao.api.js: khóa = loại báo cáo + khoảng ngày + nhóm/top; TTL 1 phút; nhãn HOA_DON, PHIEU_NHAP, SAN_PHAM, DANH_MUC, NHAN_VIEN (nhập hàng, sửa sản phẩm / danh mục / nhân viên từ web làm cũ báo cáo ngay). Dùng cho DoanhThu (+ top 5), ChiPhiDoanhThu và 4 tab xếp hạng (XepHang, mỗi cấu hình có `ten`, `coTop`). Top 5 của tab Doanh thu và tab Sản phẩm bán chạy khi chọn top 5 dùng chung 1 mục cache.
  - ĐỘ TRỄ ĐƯỢC CHẤP NHẬN: hóa đơn do POS/app tạo, web không biết -> số liệu khoảng ngày có hôm nay có thể cũ tới 1 phút (hết hạn thì hiện số cũ ngay rồi làm mới nền).
  - Bộ đo: thêm kịch bản `xem-bao-cao`; baseline.json được bổ sung kịch bản này (đo trên mã trước khi cache báo cáo, vốn chưa từng được cache nên bằng baseline gốc), tổng baseline 36 -> 47.
  - LỖI TÌM RA 1 (hạ tầng đo, đã sửa): `chay.sh` chạy `npx vite preview` rồi `kill $PID` chỉ giết npx, tiến trình vite còn sống và chiếm cổng 4173; lần chạy sau `--strictPort` không bind được và bộ đo ÂM THẦM chạy trên server cũ. Tôi dính đúng lỗi này khi đo bản cũ để lấy baseline (số đo "sau" giống hệt "trước" là dấu hiệu), nên đã đo lại. Sửa: chạy `node node_modules/vite/bin/vite.js preview` trực tiếp để trap tắt đúng tiến trình, và DỪNG nếu cổng 4173 đang bận. Các số đo Bước 0-4 ở trên chạy trên server của chính thư mục dự án (cùng thư mục dist, build lại mỗi lần) nên không bị ảnh hưởng.
  - LỖI TÌM RA 2 (đã sửa, của Bước 4): `useApi` với `bat: false` khởi tạo `loading = true` rồi mới tắt trong effect, nên Tra cứu khách (chưa nhập từ khóa) nháy "đang tải" và smoke-ui rớt phép "chưa nhập từ khóa: hiện hướng dẫn tìm" (lần trước qua do may về thời điểm). Nay khởi tạo `loading = false` khi `bat === false`.
  - Kiểm chứng: unit 28/28; tích hợp 12 + 17 + 25 + 22 kiểm tra đạt; smoke-ui 90/90. Thử phá: đặt TTL báo cáo = 0 -> 4 kiểm tra FAIL (đã khôi phục).
  - Chưa làm: công thức sản phẩm, báo cáo hiệu quả của từng khuyến mãi, danh sách phân công trong LichLamViec ngoài lịch tuần; Bước 5 (ETag backend) và Bước 6 (đo lại, báo cáo cuối).
- BƯỚC 4c – cache báo cáo hiệu quả của từng khuyến mãi (KM-07) (xong). `nguonHieuQuaKhuyenMai(ma, {tu_ngay, den_ngay})` trong api/khuyen-mai.api.js: khóa theo mã khuyến mãi + khoảng ngày, TTL 1 phút, nhãn HOA_DON + KHUYEN_MAI (cùng chính sách độ trễ như trang Báo cáo; sửa khuyến mãi từ web làm cũ ngay). `HieuQua.jsx` dùng `useNguon(..., { bat: !sai })`: khoảng ngày sai thì không gọi API (giữ đúng hành vi cũ).
  - Test (kiem-tra-danh-sach-con-lai.mjs, mục 5b): mở khuyến mãi 1 request; mở lại trong TTL 0; đổi ngày +1; quay về khóa cũ 0; khoảng sai không gọi thêm. Thử phá: bỏ `bat: !sai` -> 1 kiểm tra FAIL (đã khôi phục). unit 28/28, tích hợp 4 bài đạt, smoke-ui 90/90.
  - TẠM BỎ QUA THEO YÊU CẦU: công thức sản phẩm (CongThucEditor, `xemCongThuc`). Nếu làm sau: cache theo mã sản phẩm, thêm nhãn CONG_THUC cho KHI_GHI.congThuc, nguyenLieu (đổi tên/đơn vị) và xóa nguyên liệu.
- BƯỚC 5 – đồng bộ phiên bản dữ liệu với backend (xong). KHÔNG làm ETag: Express đã tự sinh ETag yếu và trả 304 nhưng vẫn chạy truy vấn CSDL trước khi tính ETag, nên không giảm truy vấn; hướng "bộ đếm phiên bản" mới giảm được truy vấn VÀ giải được hạn chế cũ "đơn hàng từ app mobile chỉ hiện sau TTL" (app mobile gọi cùng backend nên mọi lần ghi đều đi qua).
  - Backend (6 test mới, không cần MySQL: `node --test tests/phien-ban.test.js tests/he-thong.test.js`): `src/utils/phien-ban.js` (bộ đếm trong bộ nhớ theo nhóm hoa-don / kho / san-pham (gồm /danh-muc) / nhan-su / khuyen-mai / khach-hang, kèm `may_chu` ngẫu nhiên mỗi lần khởi động), `src/middlewares/theo-doi-ghi.js` (mọi POST/PATCH/PUT/DELETE thành công, mã < 400, tăng bộ đếm ngay trước khi gửi phản hồi và đặt header `X-Phien-Ban: <may_chu>;<nhom>;<số>`), `app.js` gắn middleware và `cors({ exposedHeaders: ['X-Phien-Ban'] })`, HT-01 `GET /he-thong/trang-an` trả thêm `phien_ban: { may_chu, nhom: {...} }` (thêm trường, không đổi `trang_an`; không cache). SỬA 1 TEST CŨ: `tests/he-thong.test.js` đang so sánh nguyên văn thân phản hồi `{ trang_an: {} }`, nay kiểm `trang_an` rỗng và có `phien_ban`.
  - Frontend: `api/dong-bo.js` (không phụ thuộc React) nhận `phien_ban` từ mỗi lần hỏi trang-an (web đã hỏi khi đổi trang, khi tab hiện lại, mỗi 30 giây nên KHÔNG thêm request). Nhóm có bộ đếm tăng -> `voHieu` nhãn của nhóm (bảng `NHOM_MAY_CHU` trong api/nhan-cache.js, cố ý rộng hơn KHI_GHI); nhóm không tăng -> `cache.xacNhan` gia hạn mục cache (tổng tuổi tối đa 10 phút). `api/http.js` đọc header của chính lần ghi: nếu bộ đếm chỉ nhích đúng 1 thì coi là của mình (ghi() đã làm cũ rồi) để không tải lại lần hai; nhích hơn 1 nghĩa là có người ghi xen vào thì giữ mốc để lần hỏi sau phát hiện. Backend khởi động lại (may_chu đổi) -> coi mọi nhóm là đã đổi. Đăng nhập / đăng xuất xóa cả cache lẫn mốc (`xoaTatCaVaMoc`).
  - An toàn của việc gia hạn: chỉ gia hạn mục có nhãn, đang có dữ liệu, chưa bị vô hiệu hóa, KHÔNG đang tải, được tải SAU khi đã có mốc (mục tải trước mốc thì không biết có ghi xen giữa hay không), không đánh dấu `khongGiaHan`. `khongGiaHan` đặt cho dữ liệu phụ thuộc cả thời gian: menu, danh sách và chi tiết khuyến mãi (trạng thái đang chạy / sắp diễn ra / hết hạn tính theo giờ hiện tại).
  - Kết quả: số request trong bộ đo KHÔNG đổi (9, các kịch bản chỉ dài vài giây nên chưa chạm TTL); lợi ích nằm ở chỗ khác và được kiểm bằng test: (A) hóa đơn do người khác thêm hiện ngay trên trang đang mở khi web hỏi phiên bản, không đợi 15 giây; (C) sau 2 phút không ai ghi, danh sách NCC (TTL 1 phút) KHÔNG bị tải lại (backend cũ không có phien_ban thì tải lại như trước); (B) tự ghi không bị tải lại lần hai.
  - Kiểm chứng: unit frontend 46/46 (46 gồm 18 test mới của dong-bo); backend 15/15 cho 2 file chạy được không cần MySQL (các test backend khác cần MySQL nên CHƯA chạy được ở đây); tích hợp 12 + 17 + 25 + 22 + 12 đạt; smoke-ui 90/90. Thử phá: không làm cũ khi nhóm tăng -> 3 unit FAIL; ghi của mình luôn coi là mình -> 1 unit FAIL; bỏ nhận header ghi của mình -> test ca FAIL (tải lại đôi); bỏ đưa phien_ban vào dong-bo -> 4 kiểm tra FAIL (đều đã khôi phục). Một mutant tương đương (bỏ tham số `loaiTru` ở dong-bo) không bị bắt vì voHieu chạy trước; tham số được giữ làm lớp phòng thủ và test trực tiếp ở cache.xacNhan.
  - GIỚI HẠN: chỉ đúng khi backend chạy MỘT tiến trình (XAMPP + node src/server.js); chạy nhiều tiến trình (cluster/pm2) hoặc sửa tay CSDL thì bộ đếm không thấy -> vẫn còn TTL và trần 10 phút làm lưới an toàn. Mục tải trước khi có mốc (ngay sau đăng nhập) chưa được gia hạn cho tới lần tải kế. Thêm module ghi dữ liệu mới ở backend thì phải thêm tiền tố vào `TIEN_TO` (backend/src/utils/phien-ban.js) VÀ `NHOM_MAY_CHU` (frontend/src/api/nhan-cache.js); tests/dong-bo.test.mjs đọc danh sách nhóm của backend nên báo đỏ nếu hai bên lệch.
  - ĐÃ ĐÍNH CHÍNH một nhận định cũ: các phần trên ghi `/he-thong/trang-an` là "không chạm DB". Thực ra middleware `xac-thuc` tra bảng tài khoản theo khóa chính (`timTheoMaTaiKhoan`) trong MỌI request có đăng nhập, trang-an cũng vậy; đó là truy vấn khóa chính rất nhẹ nên bộ đo vẫn tách riêng, nhưng không phải "không chạm DB". Có thể giảm bằng cách cache tra cứu tài khoản vài giây ở backend (đánh đổi: tài khoản vừa bị khóa vẫn dùng được vài giây) — chưa làm.
- BƯỚC 5b – cache công thức sản phẩm, phương án B (xong). Thay vì 1 request/sản phẩm, tải MỌI công thức trong 1 request rồi tra cục bộ theo mã sản phẩm.
  - Backend: `GET /api/kho/cong-thuc` (kho.routes → controller.tatCaCongThuc → service.tatCaCongThuc → repo.layTatCaCongThuc: cùng JOIN và cột với `layCongThuc`, bỏ điều kiện theo sản phẩm, ORDER BY sản phẩm, nguyên liệu, `LIMIT 5001`). Trả `{ da_du, cong_thuc: [{ ma_san_pham, nguyen_lieu: [...] }] }`, chỉ gồm sản phẩm CÓ công thức. Quá 5000 dòng -> `da_du: false`, không trả dòng nào. Route khai báo TRƯỚC `/cong-thuc/:ma`, cùng quyền admin/quản lý. Test: `backend/tests/kho-cong-thuc-tat-ca.test.js` (7 test, không cần MySQL, repo được thay bản giả). CÂU SQL MỚI CHƯA CHẠY TRÊN MYSQL THẬT.
  - Frontend: nhãn mới `CONG_THUC`; `nguonCongThuc` (api/san-pham.api.js, TTL 5 phút, một mục cache). `KHI_GHI.congThuc = [CONG_THUC, MENU]`; `KHI_GHI.nguyenLieu` thêm CONG_THUC (đổi tên/đơn vị nguyên liệu làm công thức hiển thị sai); phiếu nhập KHÔNG làm cũ (không đổi tên/đơn vị); bán hàng (nhóm hoa-don) cũng không. `NHOM_MAY_CHU['kho']` gồm KHI_GHI.congThuc vì `PUT /kho/cong-thuc/:ma` bump nhóm 'kho' (trước đó nằm nhầm ở 'san-pham').
  - `CongThucEditor.jsx`: đọc mục chung, đổi sản phẩm = 0 request. Lưu xong `ghi()` làm cũ CONG_THUC nên mục chung tự tải lại đúng 1 lần (không gọi reload thêm). `da_du=false` -> quay về `xemCongThuc(ma)` từng sản phẩm (cách cũ).
  - SỬA TEST YẾU: `tests/dong-bo.test.mjs` ghi `congThuc: 'san-pham'` (sai, route thật bump 'kho'); đã sửa thành 'kho'.
  - Test trình duyệt `scripts/do-request/kiem-tra-cong-thuc.mjs` (đã nối vào `chay.sh kiem-tra`; mock có thêm GET/PUT công thức và tuỳ chọn `congThucQuaLon`): chưa mở sản phẩm = 0 request; mở 5 sản phẩm khác nhau = 1 request; lưu = +1 (không gọi riêng); thêm nguyên liệu rồi quay lại = +1; chế độ quay về = 1 request bị từ chối + 1/sản phẩm, lưu vẫn đúng. Thử phá: bỏ CONG_THUC khỏi `KHI_GHI.nguyenLieu` -> A7 FAIL (đã khôi phục). Unit 46/46, backend 22/22 (3 file không cần MySQL), tích hợp 6 bài đạt, smoke-ui 90/90.
  - GIỚI HẠN: mục công thức tải một lần có thể dài (≤5000 dòng) nhưng chỉ tải khi mở một sản phẩm đầu tiên; nhóm 'kho' tăng (nhập hàng từ máy khác) cũng làm cũ nó (rộng hơn cần thiết, chỉ tốn 1 request).
  - THỬ TRÊN CSDL THẬT (MariaDB 10.11, cùng loại XAMPP; script `scripts/chay-tren-mariadb.sh`): (1) `GET /kho/cong-thuc` chạy đúng, kết quả khớp từng `/cong-thuc/:ma` ở cả 4 sản phẩm có công thức, nhân viên 403, `PUT` trả `X-Phien-Ban: ...;kho;n`. (2) Toàn bộ test backend 244/244 (tuần tự, DB nạp từ schema+seed). (3) KẾT QUẢ QUAN TRỌNG của `kiem-tra-collation.js`: `utf8mb4_unicode_ci` KHÔNG coi `đ` = `d` (giả định cũ SAI): 12/684 cặp lệch -> đã đặt `DUNG_D_GACH = false` (frontend/src/utils/tim-kiem.js), sửa unit test và mock (`chuanHoa` giữ `đ`). Còn 2 cặp lệch (dữ liệu lưu dạng tổ hợp NFD): DB không khớp nhưng frontend khớp, tức frontend dễ tính hơn, không bỏ sót; dữ liệu seed không ở dạng này. Sau đổi: unit 46/46, tích hợp 6 bài đạt.
  - ĐÍNH CHÍNH: lần giao đầu của 5b tôi báo smoke-ui 90/90 nhưng script thật ra dừng ở phép thử công thức (dữ liệu giả của smoke chưa có `/kho/cong-thuc`; dòng `ok=4` bị bỏ qua). Đã thêm endpoint giả, smoke nay 90/90 THẬT, và `scripts/chay-smoke.sh` nay báo lỗi nếu script smoke chết giữa chừng thay vì in số ok.
  - Hệ quả của `đ` ≠ `d`: ô tìm kiếm gõ "duong" sẽ KHÔNG ra "Đường" (đúng như tìm ở máy chủ); gõ "đường" mới ra. Nếu muốn gõ không dấu vẫn ra chữ đ thì phải đổi collation cột sang `utf8mb4_vietnamese_ci` hoặc xử lý ở backend; chưa làm.

# BƯỚC 6 – ĐO LẠI CUỐI VÀ BÁO CÁO TỔNG KẾT
## Số liệu (request chạm DB, 7 kịch bản sau lần tải trang đầu; `ket-qua/baseline-7-code-goc.json` = code gốc, `ket-qua/sau-buoc-6.json` = bản cuối; cùng backend giả, cùng độ trễ)
| kịch bản | gốc | cuối | lặp gốc → cuối |
|---|---|---|---|
| chuyen-tab-kho | 10 | 1 | 3 → 0 |
| vao-lai-trang | 12 | 1 | 6 → 0 |
| go-roi-xoa-tim | 5 | 0 | 2 → 0 |
| go-tang-dan | 4 | 0 | 0 → 0 |
| dung-chung-nhan-su | 5 | 0 | 1 → 0 |
| xem-bao-cao | 11 | 7 | 2 → 0 |
| xem-cong-thuc (mới ở 5b, đo trên code gốc bằng cùng kịch bản) | 5 | 1 | 1 → 0 |
| CỘNG | 52 | 10 | -81% |
(6 kịch bản đầu: 47 → 9. Tiến trình theo bước cho 5 kịch bản đầu: 36 → 22 (B2) → 4 (B3) → 2 (B4).) Bước 5 không đổi số này (kịch bản chỉ dài vài giây); lợi ích của nó (thấy đơn từ app mobile ngay, không tải lại sau TTL khi không ai ghi) được kiểm bằng test, không bằng bộ đo. 16 request còn lại ngoài DB là /he-thong/trang-an và /auth/toi.
- 7 request còn lại của xem-bao-cao là request đầu tiên của từng báo cáo/khoảng ngày khác nhau (không thể tránh) + 1 menu/sản phẩm/nguyên liệu tải lần đầu khi qua màn khác.
## Kiến trúc cuối (frontend)
1. `api/cache.js`: khóa = đường dẫn + tham số; stale-while-revalidate khi hết hạn, KHÔNG hiện dữ liệu cũ khi vừa ghi; chia sẻ request đang bay; nhãn + `voHieu`; LRU 300; `xacNhan` gia hạn.
2. `api/nhan-cache.js`: `KHI_GHI` (ghi gì làm cũ gì, mọi hàm ghi phải bọc `ghi()`, có test quét tự động) và `NHOM_MAY_CHU` (nhóm bộ đếm backend → nhãn).
3. `api/nguon.js` (`nguon`, `nguonBang`) + hooks `useApi/useNguon/useBangNho/useDong`: hai kiểu cache — từng yêu cầu (theo khóa) và TOÀN BẢNG nhỏ (≤500 dòng, tải đủ rồi tìm/lọc/phân trang cục bộ, quá thì quay về máy chủ).
4. Backend: bộ đếm phiên bản theo nhóm (single process) qua `/he-thong/trang-an` + header `X-Phien-Ban`; `GET /kho/cong-thuc` gộp mọi công thức.
## Lỗi tôi tự gây ra rồi tự tìm ra (không giấu)
- 4b: `XepHang.jsx` có 2 khóa `ten` trùng trong cùng object (chuỗi tên báo cáo bị hàm đè lên): khóa cache của báo cáo vô tình chứa mã nguồn hàm. Chạy được nhưng sai ý; đã đổi chuỗi thành `ma`, build không còn cảnh báo "Duplicate key".
- Giả định `đ` = `d` sai (đã sửa ở 5b), báo smoke 90/90 khi script thật ra chết giữa chừng (đã sửa runner), xem các mục trước.
## Hạn chế còn lại
- Bộ đếm phiên bản chỉ đúng với MỘT tiến trình backend; sửa tay CSDL không bị phát hiện (còn TTL + trần 10 phút).
- Ô chọn (dropdown) chỉ thấy tối đa 500 dòng đã tải.
- `đ` ≠ `d` trong tìm kiếm (theo collation hiện tại); muốn gõ không dấu ra chữ đ cần đổi collation/backend.
- Mỗi request có đăng nhập vẫn tra tài khoản theo khóa chính ở `xac-thuc` (chưa cache; đánh đổi: tài khoản vừa khóa còn dùng được vài giây).
- Số đo dùng backend giả (đếm request, không đo thời gian MySQL thật); mobile app không đổi gì.
- Chưa làm: cache danh sách phân công ngoài lịch tuần.
## Chạy lại mọi thứ
- Đo: `bash frontend/scripts/do-request/chay.sh sau-buoc-6` (đặt nhãn mới để so). Kiểm tra tích hợp: `bash frontend/scripts/do-request/chay.sh kiem-tra`. Unit: `cd frontend && npm test` (46). Smoke: `bash scripts/chay-smoke.sh <nhãn>` (90; chạy từ thư mục gốc dự án). Backend không cần DB: `cd backend && node --test tests/phien-ban.test.js tests/he-thong.test.js tests/kho-cong-thuc-tat-ca.test.js`. Backend đầy đủ (cần MySQL): `cd backend && npm test`; trên Linux không có MySQL: `bash scripts/chay-tren-mariadb.sh`. Collation: `node scripts/kiem-tra-collation.js`.

# BƯỚC 7 – TÌM KIẾM TƯƠNG ĐỐI (không dấu, đ = d, hoa/thường), theo yêu cầu "ưu tiên phần tìm kiếm tương đối"
- Hiểu yêu cầu là: gõ không dấu / không gõ chữ đ vẫn ra kết quả (gõ "duong" ra "Đường"). Chưa làm: chịu gõ sai chính tả, xếp hạng theo độ giống (nếu cần thì nói).
- NGUYÊN NHÂN: thử trên MariaDB thật cho thấy `utf8mb4_unicode_ci` coi `đ` là chữ riêng; và `utf8mb4_vietnamese_ci` cũng KHÔNG gộp đ với d, nên đổi collation (đề xuất ở lần trước của tôi) KHÔNG giải quyết được. Đính chính đề xuất đó.
- CÁCH LÀM (không đổi schema): `backend/src/utils/tim-kiem.js` (`mauLike`: đổi đ/Đ → d/D ở từ khóa rồi escape % _ \; `khongD(cột)`: `REPLACE(REPLACE(cột,'đ','d'),'Đ','D')`). Áp dụng cho mọi chỗ tìm theo tên: nguyên liệu (danh sách và tồn kho), nhà cung cấp, sản phẩm (danh sách và menu), khách hàng, nhân viên. Số điện thoại, tên đăng nhập giữ nguyên. Frontend `DUNG_D_GACH = true` trở lại, nên tìm cục bộ và tìm ở máy chủ cho cùng kết quả.
- Đánh đổi: `REPLACE(...) LIKE '%...%'` không dùng được chỉ mục, nhưng `LIKE '%x%'` vốn đã không dùng chỉ mục nên không tệ hơn; bảng vài trăm dòng không đáng kể.
- KIỂM CHỨNG: `node scripts/kiem-tra-collation.js` nay dùng chính hàm SQL của backend: chỉ còn 2/684 cặp lệch (dữ liệu lưu dạng NFD; frontend dễ tính hơn, không bỏ sót), trước đó 12 cặp đ/d lệch. Test mới `backend/tests/tim-kiem-khong-dau.test.js` (5 test, cần MySQL): 8 cách gõ "đường" đều ra Đường ở danh sách và tồn kho, nhà cung cấp, khách, nhân viên, sản phẩm (thêm rồi xóa dữ liệu thử). Gọi API thật: `tu_khoa=duong|DUONG|đường` đều trả Đường. Toàn bộ backend 249/249 trên MariaDB; frontend unit 46/46; tích hợp 6 bài đạt; smoke 90/90. Thử phá: bỏ `khongD` ở nguyên liệu → 2 test FAIL (đã khôi phục).
- Cập nhật hạn chế Bước 6: mục "tìm kiếm phân biệt đ với d" không còn đúng.
- BƯỚC 7b – test tìm kiếm nhiều trường hợp (theo yêu cầu "test với nhiều case hơn đường"). `backend/tests/tim-kiem-nhieu-truong-hop.test.js` (8 test, cần MySQL; tự thêm ~55 tên có tiền tố ZZ vào 5 bảng rồi xóa sạch, kể cả khi lỗi):
  - Dữ liệu: tên phủ MỌI nguyên âm × 5 dấu thanh (À Á Ả Ã Ạ, Ă…, Â…, Ê…, Ô…, Ơ…, Ư…, Ỳ…), đ/Đ/d/D, trà đào, đậu phộng/đỗ/nành, hạt điều/dẻ, mứt dâu/dứa, đu đủ, Lê Đại Hành, phở/bún/cơm, số, ký tự đặc biệt (- ( ) , ; . ? & ').
  - Ma trận: ~2.100 từ khóa sinh tự động từ các tên (nguyên văn, bỏ dấu, HOA, thường, đổi đ↔d, từng từ, đoạn 1/2/3/5 ký tự ở vị trí khác nhau, thêm ký tự thừa, từng chữ cái, `% _ \ ' " ;-- 1=1`) × 6 nơi tìm (nguyên liệu danh sách, tồn kho, nhà cung cấp, khách hàng, nhân viên, sản phẩm). Mỗi từ khóa: kết quả của câu SQL THẬT == kết quả `chuanHoa` của frontend (có tính đúng phạm vi cột: tên + SĐT, nhân viên + tên đăng nhập). Kết quả: 0 lệch; ~1.870/2.100 từ khóa có kết quả (không phải phép thử rỗng).
  - Câu thật: "ca phe sua da", "tra dao cam sa", "dau phong", "hat dieu", "qua du du", "Le Dai Hanh", "bun dau mam tom", "o'brien", "a&b", "007"… phải ra; "%", "_", "d_ong", "d%g" KHÔNG được thành ký tự đại diện; 3 nhóm cách gõ khác nhau (hoa/thường/dấu/đ) phải cho CÙNG tập kết quả.
  - Thử phá, cả 4 đều bị bắt: bỏ khongD ở sản phẩm (1 test FAIL); escapeLike không escape (7 FAIL); khongD chỉ đổi đ thường, không đổi Đ hoa (8 FAIL); frontend DUNG_D_GACH=false (6 FAIL). Đã khôi phục.
  - Toàn bộ backend 257/257 trên MariaDB; frontend unit 46/46.
  - CHƯA bao phủ: dữ liệu lưu dạng NFD (đã biết, xem BƯỚC 7); từ khóa quá dài/ký tự emoji; MySQL 8.0 thật (đã thử trên MariaDB 10.11): collation unicode_ci của MySQL 8 giống 10.11 ở các ký tự Việt nhưng bạn nên chạy lại `node scripts/kiem-tra-collation.js` và test này trên máy XAMPP của bạn.
- KIỂM TRA LẠI TOÀN BỘ từ bản zip giải nén mới (`npm ci`, DB nạp lại từ schema+seed): backend 257/257 (cả `--test-concurrency=1` lẫn `npm test` mặc định song song), frontend unit 46/46, build không cảnh báo, tích hợp 6 bài đạt, smoke 90/90, đo request 10 (khớp Bước 6), collation 2/684 lệch (chỉ dữ liệu NFD). LỖI TÌM RA khi kiểm: `scripts/chay-smoke.sh` bản đã giao còn ghi cứng đường dẫn thư mục tạm của môi trường của tôi nên không chạy được trên máy bạn; đã viết lại tính đường dẫn theo vị trí script (`bash scripts/chay-smoke.sh <nhãn>` từ thư mục gốc dự án) và kiểm trên bản giải nén mới.


# ĐỢT YÊU CẦU MỚI (mục 4–8: Main-Sub, thống kê, tìm kiếm nâng cao, Excel, PDF) – làm từng bước, duyệt xong mới sang bước kế
Kế hoạch: B1 = mục 4 Main-Sub form Hóa đơn | B2 = mục 5 thống kê (khoảng ngày, tháng/quý/năm thu–chi–lợi nhuận, theo nhân viên × năm, theo khách × quý/năm, theo sản phẩm × quý cho giám đốc) | B3 = mục 6 tìm kiếm nâng cao (>, <, >=, <=; khách theo TP.HCM/Hà Nội) | B4 = mục 7 đọc/ghi Excel | B5 = mục 8 xuất PDF hóa đơn/phiếu + báo cáo in ấn.

## Bước 1 – Main-Sub form trang Hóa đơn (mục 4) (đã làm; test giao diện bằng dữ liệu giả)
- Hiện trạng: trang /hoa-don (Bước 15) ĐÃ là dạng bảng trái + panel phải, bấm hàng là xem, không có nút "Chi tiết". Bước này hoàn thiện cho đúng yêu cầu Main-Sub.
- Đã sửa (chỉ frontend, KHÔNG đổi backend/CSDL):
  1. `pages/hoa-don/index.jsx`: sub form LUÔN có nội dung: mặc định chọn sẵn hóa đơn đầu trang; đổi ngày/lọc/sang trang thì chọn lại hóa đơn đầu trang mới. Chọn theo mã (`chonMa`), nếu hóa đơn đã chọn không còn trên trang thì rơi về hóa đơn đầu. Thêm cột **Mã HĐ** (ma_hoa_don); cột cũ đổi tên "Số thứ tự" (so_thu_tu là số thứ tự trong ngày, khác mã hóa đơn).
  2. `pages/hoa-don/HoaDonPanel.jsx`: hiện "Mã hóa đơn: N" dưới tiêu đề; bỏ nút × đóng (sub form không đóng; prop `onDong` thành tùy chọn nên chỗ khác dùng vẫn được).
  3. `components/DataTable.jsx` (dùng chung): phím ↑/↓ chuyển sang hàng trước/sau VÀ chọn luôn. Bấm bất kỳ ô nào của hàng đã chọn được từ trước.
- Test: `scripts/smoke-ui.mjs` thêm 5 phép kiểm Main-Sub (chọn sẵn hóa đơn đầu, có cột Mã HĐ, không có nút Chi tiết, bấm ô bất kỳ, ↑/↓) và sửa 1 phép cũ (trước đây dựa vào "request cuối cùng" hdMo; nay chi tiết được tự chọn và lấy từ cache nên kiểm theo "Mã hóa đơn: 21" đang hiển thị). Kết quả: smoke 94/94, unit frontend 46/46, build qua. Chạy lại: `bash scripts/chay-smoke.sh buoc1`.
- Giới hạn: chưa xem bằng mắt ảnh chụp mới (chỉ test tự động); chưa chạy với backend/MySQL thật.

## Bước 1b – Chỉnh Main-Sub Hóa đơn theo góp ý (đã làm; test giao diện bằng dữ liệu giả)
- Yêu cầu: (1) rê chuột vào dòng nào cũng hiện chi tiết; (2) bảng hóa đơn đúng 4 cột theo thứ tự: Mã hóa đơn, Ngày tạo, Tổng tiền, Trạng thái; (3) trong chi tiết, thông tin sản phẩm đứng trước thông tin khác; (4) danh sách 3/5, chi tiết 2/5.
- Làm (chỉ frontend):
  1. `pages/hoa-don/index.jsx`: cột = Mã hóa đơn | Ngày tạo (dd/mm/yyyy hh:mm) | Tổng tiền | Trạng thái (bỏ cột Số thứ tự, Nhân viên, Khách, phương thức; các thông tin đó nằm trong chi tiết). Thứ tự ưu tiên của sub form: hóa đơn đang rê chuột > hóa đơn đã bấm chọn > hóa đơn đầu trang. Rê chuột đổi sau 120 ms (lướt nhanh không gọi API liên tục; chi tiết dùng cache TTL 15 giây); rời bảng thì về hóa đơn đã chọn; bấm một dòng = "ghim" hóa đơn đó.
  2. `components/DataTable.jsx` (dùng chung): thêm props tùy chọn `onReDong(dòng)` và `onRoiBang()`; trang khác không truyền thì không đổi.
  3. `pages/hoa-don/HoaDonPanel.jsx`: thứ tự mới: tiêu đề + Mã hóa đơn → danh sách món (số lượng × tên, đơn giá, ghi chú, khuyến mãi, thành tiền) → tiền hàng / giảm giá / tổng → trạng thái + thời gian, nhân viên, khách, thanh toán → nút In.
  4. `styles/index.css`: `.hai-cot-hd` chia theo `calc((100% - 24px) * 3/5)` và `* 2/5` (đo thực tế đúng 1,50). Lần đầu dùng `flex: 3 / flex: 2` bị lệch (đo 1,33) vì padding làm sai phép chia của flex nên đổi sang độ rộng cố định. Dưới 900px xếp dọc.
- Test: smoke-ui thêm kiểm tra tiêu đề 4 cột đúng thứ tự, món đứng trước tiền và thông tin chung, tỷ lệ 3:2 (sai số 0,05), rê chuột (nth 1 và 3) đổi sub form, rời bảng về hóa đơn đã chọn; sửa 2 phép cũ (kiểm khách lẻ / phương thức ở bảng, cột "Mã HĐ"). Kết quả: smoke 98/98, unit 46/46, build qua. Chạy lại: `bash scripts/chay-smoke.sh buoc1b`.
- Lưu ý: khi rê chuột qua dòng khác để đưa chuột sang panel bên phải thì sub form quay về hóa đơn đã chọn: muốn xem lâu/cuộn chi tiết một hóa đơn thì bấm vào dòng đó. Chưa xem ảnh chụp bằng mắt; chưa chạy với backend/MySQL thật.

## Bước 1c – Hóa đơn: lọc Năm/Quý/Tháng/Khoảng ngày; Sản phẩm + Khuyến mãi: hover xem chi tiết, tỷ lệ 3/5–2/5 (đã làm)
Yêu cầu: (a) Hóa đơn mặc định xem NĂM HIỆN HÀNH, có nút chọn Năm / Quý / Tháng và chọn từ ngày A → B (riêng cho Hóa đơn); (b) Sản phẩm và Khuyến mãi: rê chuột vào dòng nào hiện chi tiết dòng đó, danh sách 3/5 – chi tiết 2/5.

### (a) Hóa đơn
- **Backend** `GET /api/hoa-don` (POS-10), tương thích ngược với app mobile:
  - Thêm `tu_ngay`, `den_ngay` (YYYY-MM-DD, gồm CẢ HAI đầu; lọc theo `thoi_gian_tao`; được phép chỉ có một đầu). `ngay` (một ngày) giữ nguyên và loại trừ với hai tham số mới (400 nếu dùng cùng lúc; 400 nếu tu_ngay sau den_ngay hoặc ngày không tồn tại). Dùng lại `utils/loc-ngay.js`.
  - Khi có khoảng ngày: sắp MỚI NHẤT TRƯỚC (kiểu `ngay` vẫn sắp so_thu_tu tăng dần) và trả thêm `tong_hop` = `{ so_hoa_don, so_da_thanh_toan, doanh_thu, dang_xu_ly, da_huy }` tính trên TOÀN BỘ kết quả lọc (không chỉ trang hiện tại). `utils/phan-hoi.js`: `danhSach(res, data, tong, pt, them = {})` nhận trường thêm.
  - Quyền: nhân viên chỉ xin được khoảng đúng hôm nay (tu_ngay = den_ngay = hôm nay), còn lại 403 như quy tắc cũ của `ngay`.
  - Test mới `backend/tests/hoa-don-khoang-ngay.test.js` (8 test, dữ liệu cô lập năm 2033): năm/quý/tháng, biên 23:59:59 và 00:00:00, một đầu, phân trang + tong_hop, khoảng rỗng, tương thích `ngay`, 400, quyền. Toàn bộ backend: **265/265** trên MariaDB 10.11 thật (257 cũ + 8 mới).
- **Frontend** `pages/hoa-don/`: `BoLocThoiGian.jsx` (nút Năm / Quý / Tháng / Từ ngày – đến ngày + ô chọn năm/quý/tháng), `index.jsx` viết lại: mặc định `kieu='nam'` năm hiện hành; phân trang Ở MÁY CHỦ 15 dòng/trang (bỏ tải 200 + phân trang cục bộ); dải số liệu lấy từ `tong_hop`; khoảng tự chọn có từ ngày sau đến ngày thì báo lỗi và KHÔNG gọi API; đổi bộ lọc thì về trang 1. Logic tính khoảng ngày nằm ở `utils/khoang-thoi-gian.js` (hàm thuần: `locMacDinh`, `tinhKhoang`, `gomHomNay`, xử lý năm nhuận) + `tests/khoang-thoi-gian.test.mjs` (5 test). Bỏ nút ‹ ngày trước / ngày sau › / Hôm nay (đã thay bằng bộ lọc mới; muốn xem hôm nay: Từ ngày – đến ngày cùng một ngày).
- Cache: khoảng có gồm hôm nay thì TTL ngắn (15 giây), khoảng quá khứ TTL vừa (1 phút) (xem `gomHomNay`).

### (b) Sản phẩm, Khuyến mãi
- Cơ chế chung: `hooks/useReChuot.js` (rê chuột đặt `re` sau 120 ms, rời bảng thì bỏ). Bấm dòng = GHIM (mở panel sửa như cũ). Khi đang rê dòng KHÁC dòng đã ghim: cột phải hiện khung XEM NHANH chỉ đọc, còn panel sửa chỉ bị ẩn (`hidden`, vẫn mount) nên chữ đang gõ KHÔNG mất; rời bảng thì panel sửa hiện lại. Đang ở form "Thêm" thì tắt xem nhanh.
- `pages/san-pham/SanPhamXem.jsx`: tên, danh mục, trạng thái, giá bán, giá sau khuyến mãi, khuyến mãi đang áp (mức giảm/ly), công thức nguyên liệu, số ly pha được (dùng lại dữ liệu menu + cache công thức, không thêm API mới).
- `pages/khuyen-mai/KhuyenMaiXem.jsx`: tên, trạng thái, mức giảm, bắt đầu/kết thúc, sản phẩm áp dụng (GET /khuyen-mai/:ma), hiệu quả từ trước đến nay (KM-07, không lọc ngày). Mỗi dòng rê lần đầu gọi 2 API (đều có cache).
- Bố cục: `.hai-cot-32` + `.cot-phai` (CSS cuối `styles/index.css`): danh sách 3/5, chi tiết 2/5 của bề rộng (đã trừ khoảng cách 24px), đo thực tế 1,50; dưới 900px xếp dọc. Cột phải dính (sticky) khi cuộn.

### Test và giới hạn
- smoke-ui: **118/118** (thêm các phép: năm mặc định, Quý/Tháng/Năm/Khoảng ngày gửi đúng tham số, tháng 2/2024 = 29 ngày, từ>đến không gọi API, phân trang máy chủ 18 hóa đơn → 15 + 3 và tong_hop trên cả 18, hover Sản phẩm/Khuyến mãi, tỷ lệ 3:2, không mất chữ đang gõ). Unit frontend **51/51**, build qua. Ảnh chụp mới trong `frontend/scripts/anh-smoke/` (có `2b-san-pham-hover.png`, `7b-khuyen-mai-hover.png`). Hai phép smoke cũ bị đổi vì dựa vào "request cuối cùng" trong khi dữ liệu nay lấy từ cache; chuyển sang kiểm theo nội dung hiển thị.
- Chưa làm: giao diện này chưa chạy với backend thật qua trình duyệt (backend và giao diện được test riêng); màn hình điện thoại hẹp thì bảng Hóa đơn cuộn ngang (cột Tổng tiền/Trạng thái nằm ngoài khung nhìn đầu).
- Kế hoạch còn lại: B2 thống kê (mục 5) | B3 tìm kiếm nâng cao (mục 6, cần thêm cột tỉnh/thành cho KhachHang) | B4 Excel (mục 7) | B5 PDF + báo cáo in (mục 8).

## Bước 3a — Tìm nâng cao theo tổng tiền + bộ lọc thời gian dùng chung
**Backend** `GET /api/hoa-don`: thêm `toan_tu` (`gt` >, `lt` <, `gte` >=, `lte` <=) đi cùng `so_tien` (≥ 0). Whitelist ánh xạ sang ký hiệu SQL, giá trị luôn là tham số `?` (không nối chuỗi). Thiếu một trong hai → 400. Kết hợp được với tu_ngay/den_ngay, trang_thai, ma_nhan_vien; `tong_hop` và phân trang tính trên kết quả đã lọc. Test: `backend/tests/hoa-don-khoang-ngay.test.js` (11 test, có biên >/>=, </<=, 400, thử SQL injection, nhân viên 403). Toàn bộ backend: 268/268.
**Frontend**
- `utils/khoang-thoi-gian.js`: thêm kiểu `so_thang` = 3/6/9/12 tháng ĐẦU của năm đã chọn (01/01 → cuối tháng N). Quy ước: không phải cửa sổ trượt.
- `components/BoLocThoiGian.jsx` (chuyển từ pages/hoa-don): dùng chung cho Hóa đơn (`tiento="hd"`) và Báo cáo (`tiento="bc"`): Năm / Quý / Tháng / 3-6-9-12 tháng / Từ ngày–đến ngày.
- Hóa đơn: form "Tổng tiền [> < ≥ ≤] [số tiền] Tìm", nút "Bỏ lọc tổng tiền". Chỉ gửi khi bấm Tìm.
- Báo cáo: thay hai ô ngày bằng bộ lọc chung; mặc định năm hiện hành, gom theo THÁNG (cả năm gom theo ngày sẽ quá dày); vẫn bấm "Xem báo cáo" mới tải.
- Test: `frontend/tests/khoang-thoi-gian.test.mjs` 6 test; smoke 125/125 (chạy `bash scripts/chay-smoke.sh <nhãn>`).
**Chưa làm:** B2 thống kê (mục 5), B3 tỉnh/thành khách hàng (mục 6), B4 Excel, B5 PDF.

## Bước 3b — Tab "Sản phẩm" (Báo cáo): trái danh sách top theo tổng thu, phải biểu đồ cột
- Backend `GET /api/bao-cao/san-pham-ban-chay`: thêm `xep_theo` = `so_luong` (mặc định, giữ hành vi cũ, vẫn dùng cho thẻ "Bán chạy nhất" ở Tổng quan) | `doanh_thu` (top theo TỔNG THU, đồng hạng theo số ly rồi mã sản phẩm). Whitelist enum zod + map hằng số khi ghép ORDER BY; giá trị lạ -> 400. Test mới trong `backend/tests/bao-cao.test.js`.
- Frontend: `pages/bao-cao/SanPhamTop.jsx` (thay cấu hình 'san-pham' của XepHang.jsx; tab đổi tên "Sản phẩm"). Trái: bảng Hạng | Sản phẩm | Số ly | Tổng thu + dòng Tổng cộng. Phải: `CotChart` (biểu đồ cột) vẽ CÙNG mảng dữ liệu, cột i = dòng hạng i; nhãn trục X là hạng, rê/focus cột ra tên + tổng thu + số ly. Khoảng thời gian = bộ lọc chung (Năm/Quý/Tháng/3-6-9-12 tháng/từ–đến ngày), top = ô "Hiển thị" (mặc định 10).
- Sửa lỗi gặp khi làm: CotChart sập khi mảng rỗng (đang tải) -> chỉ vẽ khi có dữ liệu.
- Smoke 129/129; backend toàn bộ pass; frontend unit 52/52.

## Bước 3c — Danh mục / Phương thức thanh toán / Nhân viên (Báo cáo) chuyển sang bố cục giống tab Sản phẩm
- Component dùng chung `pages/bao-cao/HaiCotXepHang.jsx`: TRÁI bảng (Hạng + các cột + dòng Tổng cộng, mỗi cột khai báo `tong`), PHẢI biểu đồ cột `CotChart` vẽ cùng mảng dữ liệu (cột i = dòng hạng i, nhãn trục X là hạng, rê/focus ra chi tiết). Tỷ lệ 3/5 : 2/5, dưới 900px xếp dọc.
- `XepHang.jsx` (danh mục, phương thức, nhân viên) và `SanPhamTop.jsx` (sản phẩm) đều dùng component này; cột "Trung bình mỗi đơn" của nhân viên đổi thành "TB/đơn" cho vừa khung; Tổng cộng của TB/đơn = tổng doanh thu / tổng đơn.
- `CotChart` thêm prop `rong` (bề rộng viewBox, mặc định 760; khung hẹp với ≤ 12 cột dùng 460 để chữ không bị co nhỏ).
- Xóa `ThanhNgang` (biểu đồ thanh ngang) và CSS `.hbar` vì không còn nơi dùng. Lưu ý đã gặp: regex xóa CSS từng làm hỏng một dòng @media (mất dấu đóng), đã sửa và so sánh diff với bản gốc.
- Smoke 134/134 (có kiểm tra số cột biểu đồ = số dòng bảng ở cả 4 tab), frontend unit 52/52.

## Bước 3d — Bỏ tỷ lệ ở Danh mục, gom theo QUÝ, tab Khách hàng (Báo cáo)
- Tab Theo danh mục: bỏ cột/tooltip "Tỷ lệ", chỉ hiển thị doanh thu (API vẫn trả ty_le, giao diện không dùng). Tab Phương thức thanh toán giữ nguyên.
- Gom theo QUÝ: backend `nhom=quy` cho `/bao-cao/doanh-thu` và `/bao-cao/chi-phi-vs-doanh-thu` (nhãn kỳ `YYYY-Qn`, `CONCAT(YEAR(c),'-Q',QUARTER(c))`, sắp chữ cái đúng thứ tự thời gian). Frontend: `utils/format.js` thêm `TEN_NHOM_KY`, nhãn `Q1/2026` (trục) và `Quý 1/2026` (đầy đủ), `kyHienTai`, `dayDuKy` theo quý (điền quý trống = 0); thêm nút radio "Quý" cạnh Ngày/Tuần/Tháng ở hai tab.
- Tab Khách hàng (Báo cáo): dùng lại API KH-05 `/api/khach-hang/top` (admin/quản lý), cấu hình 'khach-hang' trong `XepHang.jsx` (cùng bố cục bảng + biểu đồ cột; cột Hạng, Khách hàng, Số điện thoại, Số đơn, Tổng chi tiêu; ô "Hiển thị" Top 5/10/20/50; khoảng thời gian là bộ lọc chung). Bỏ khách vãng lai. Tab "Khách thân thiết" cũ trong trang Khách hàng vẫn giữ.
- Test: backend 1 test mới (quý, ranh giới Q1/Q2, nhom=QUY -> 400); smoke 141/141.

## Bước 4 — Khuyến mãi theo HÓA ĐƠN và VOUCHER
**Quy tắc (đã chốt với người dùng):** KM hóa đơn tự áp theo điều kiện; voucher = mã code, giảm % hoặc số tiền, dùng lại không giới hạn (chỉ đếm lượt). Cộng dồn: KM sản phẩm → 1 KM hóa đơn tốt nhất → 1 voucher (tính trên phần còn lại). Mỗi bước làm tròn xuống đồng, chặn bởi `giam_toi_da` và số tiền còn lại (không âm). Voucher xét `don_toi_thieu` trên tiền hàng SAU giảm sản phẩm.
**CSDL (phải chạy lại `npm run db:init`, ví dụ `DB_USER=cafe DB_PASSWORD=cafe123`):** bảng mới `KhuyenMaiHoaDon`, `Voucher`; `HoaDon.ma_voucher`; `ChiTietHoaDon.giam_gia_hd` (phân bổ giảm cấp hóa đơn vào từng dòng, tỉ lệ, phần dư vào dòng lớn nhất → báo cáo BC-02/BC-03 vẫn cộng đúng doanh thu); `HoaDonDaThanhToan` thêm giam_gia_hoa_don, giam_gia_voucher, ma_km_hoa_don, ma_voucher (bản chụp bất biến). Seed: KM "từ 500.000đ giảm 5%" (tối đa 50.000đ), voucher CHAOBAN, GIAM20K, HETHAN.
**Backend:** module `uu-dai-hoa-don` (`/api/khuyen-mai-hoa-don`, `/api/voucher`: CRUD, admin+quản lý; xóa bản ghi đã dùng → 409 `UU_DAI_DA_DUOC_DUNG`, ngừng bằng PATCH ngay_ket_thuc). POS: `POST/DELETE /api/hoa-don/:ma/voucher`; chi tiết hóa đơn có `uu_dai` (xem trước khi đang mở, số đã chốt khi đã thanh toán). Thanh toán kiểm tra lại voucher → 409 (`VOUCHER_*`), order vẫn mở. Nhóm phiên bản `khuyen-mai` bump cả hai đường dẫn mới (`utils/phien-ban.js`).
**Web:** `/khuyen-mai/:tab?` 3 tab: Theo sản phẩm (trang cũ, `TheoSanPham.jsx`) / Theo hóa đơn / Voucher (`UuDaiHoaDon.jsx` dùng chung, cấu hình CFG); `api/uu-dai.api.js`, `KHI_GHI.uuDai` (nhãn KHUYEN_MAI). Chi tiết hóa đơn hiện giảm theo SP, KM hóa đơn, voucher, tổng. 
**Mobile:** màn order có dòng Nhập/Bỏ voucher (`HopVoucher.tsx`), hiện từng khoản giảm + "Khách phải trả", cảnh báo voucher hết hiệu lực; hóa đơn đã thanh toán hiện các khoản giảm; hộp thanh toán dùng `uu_dai.tong_phai_tra`.
**Giới hạn đã biết:** voucher không giới hạn lượt dùng (theo lựa chọn); danh sách order đang mở hiển thị tạm tính chưa gồm giảm cấp hóa đơn (chi tiết/xem trước thì có); chưa chạy tsc cho mobile (không có node_modules trong sandbox).
**Kiểm thử:** backend 278/278 (8 test mới `uu-dai-hoa-don.test.js`; cần `DB_USER/DB_PASSWORD/JWT_SECRET`), frontend unit 52/52, smoke UI 147 mục OK.

## Bước 4b — Giới hạn lượt dùng voucher (mỗi khách 1 lần trong một khoảng thời gian)
- CSDL (phải `npm run db:init` lại): `Voucher` thêm `so_luot_toi_da` (tổng lượt, NULL = không giới hạn), `moi_khach_toi_da` (số lần mỗi khách, NULL = không giới hạn), `chu_ky_ngay` (đếm trong N ngày gần nhất; NULL = cả thời gian hiệu lực của voucher; chỉ hợp lệ khi có `moi_khach_toi_da`). Seed: CHAOBAN 1 lần/khách + tối đa 200 lượt; GIAM20K 1 lần/khách mỗi 30 ngày.
- Quy tắc: lượt = hóa đơn ĐÃ THANH TOÁN (đọc `HoaDonDaThanhToan`); order đang mở chưa giữ chỗ. Có `moi_khach_toi_da` thì order phải gắn khách thành viên (khách lẻ -> 409 `VOUCHER_CAN_KHACH`). Lỗi mới: `VOUCHER_HET_LUOT`, `VOUCHER_KHACH_DA_DUNG`. Kiểm tra ở 3 chỗ: nhập mã, xem trước (canh_bao_voucher khi đổi khách/lượt hết), thanh toán (409, order vẫn mở).
- API tạo voucher: 3 trường mới mặc định null (không giới hạn); form web mặc định "mỗi khách 1 lần". PATCH đưa về null được; kiểm tra chéo bằng `loiCheo`.
- Đồng thời: thanh toán khóa dòng Voucher (FOR UPDATE) rồi đếm bằng `LOCK IN SHARE MODE`. Lỗi đã gặp: đếm bằng SELECT thường bị snapshot REPEATABLE READ nên hai thanh toán cùng lúc cùng qua được -> test đồng thời phát hiện, đã sửa.
- Web: form có nhóm "Giới hạn lượt dùng", bảng thêm cột Giới hạn, Lượt dùng hiện `7/200`. Mobile: hộp nhập voucher nhắc cần gắn khách; lỗi hiện theo thông báo của máy chủ.
- Test: backend 283/283 (5 test mới), frontend unit 52/52, smoke 148.

## Bước 4c — Tìm nâng cao cho Voucher và Khuyến mãi hóa đơn
- API `GET /api/voucher` và `GET /api/khuyen-mai-hoa-don` nhận thêm (kết hợp bằng VÀ): `q` (mã code + tên voucher / tên KM, không phân biệt dấu và đ/d, dùng `utils/tim-kiem`), `loai_giam`, `trang_thai`, `gia_tri_giam_toan_tu`+`gia_tri_giam`, `don_toi_thieu_toan_tu`+`don_toi_thieu`, `so_luot_dung_toan_tu`+`so_luot_dung` (toán tử: gt >, lt <, gte ≥, lte ≤, eq =; phải đi cùng giá trị), `hieu_luc_tu`/`hieu_luc_den` (YYYY-MM-DD; lấy bản ghi có thời gian áp dụng GIAO với khoảng, cho phép chỉ một đầu), `gioi_han` (khach | tong | khong, chỉ voucher). Toán tử và tên cột lấy từ danh sách trắng; giá trị đi qua tham số. `tong_so_ban_ghi` tính theo bộ lọc.
- Lưu ý: `gia_tri_giam` là % hoặc đồng tùy `loai_giam` nên nên lọc kèm loại (form hiện gợi ý đơn vị theo loại đã chọn).
- Web: `BoLocUuDai.jsx` (dùng chung 2 tab): từ khóa, trạng thái, loại giảm, giới hạn lượt (voucher), 3 ô toán tử + số, khoảng ngày hiệu lực; chỉ áp dụng khi bấm Tìm; chặn ngày ngược/số âm; nút Xóa bộ lọc; "Đang áp dụng N điều kiện". Lỗi đã gặp: id ô lọc trùng id ô trong form voucher (`ud-luot`) làm nhãn trỏ nhầm ô -> đổi tiền tố `loc-`.
- Test: backend 285/285 (2 test mới), frontend unit 52/52, smoke 151.

## Bước 5 — Đưa web khách hàng (đặt hàng online) vào bản này; kế hoạch voucher + nút phục vụ
**Yêu cầu (người dùng chốt):** đích = CNPM-main (bản này). Web khách hàng lấy từ bản CNPM cũ (có module `cong-khai`). Khi khách đặt đơn được dùng voucher; nhân viên nhận đơn bằng nút "Phục vụ đơn này".
**Phát hiện:** bản này ĐÃ có voucher (Bước 4/4b: `/api/voucher`, `POST/DELETE /api/hoa-don/:ma/voucher`, giới hạn lượt, KM hóa đơn) nhưng CHƯA có web khách. Bản CNPM cũ có web khách nhưng chưa có voucher => ghép hai bản, KHÔNG viết lại voucher.
**Kế hoạch:** 5a [XONG] copy web khách | 5b khách nhập voucher khi đặt (tái dùng `uuDaiService.kiemTraVoucherTheoCode`, xem trước tiền giảm, ghi vào hóa đơn) | 5c nút "Phục vụ đơn này" cho đơn online | 5d kiểm tra toàn bộ + đóng gói.

### 5a — Copy web khách hàng (đã làm, đã test)
- Backend: `modules/cong-khai/` (routes, controller, service, schema) + `tests/cong-khai.test.js`; gắn `router.use('/cong-khai', ...)` trong `routes.js`. API công khai (không đăng nhập): `GET /api/cong-khai/menu`, `POST /api/cong-khai/dat-hang` (giới hạn 8 đơn/10 phút/IP).
- Đặt đơn gọi lại `hoaDonService.taoOrder` (nên vẫn trừ kho, tự áp khuyến mãi sản phẩm, cấp số thứ tự). Order ở trạng thái `dang_pha_che`, nhân viên đại diện "Khách tự đặt (online)" (SĐT 0900000000, tự tạo ở lần đặt đầu). Khách có SĐT trùng thành viên thì gắn `ma_khach_hang` (được cộng điểm khi thanh toán).
- Frontend: `pages/cong-khai/DatHang.jsx` + `dat-hang.css`, `api/cong-khai.api.js`, ảnh `frontend/public/brewvie/` (7 file), route công khai `/dat-hang` trong `AppRoutes.jsx` (ngoài RequireRole).
- Đã đổi CRLF -> LF cho file copy để thống nhất với bản này.
- Script kiểm tra: `scripts/kiem-tra-cong-khai.sh`.
- Kiểm chứng: db:init + `npm test` 288/288 (285 cũ + 3 mới); đặt đơn thật qua API ra order #1 (2 Cà phê đen, KM sản phẩm giảm 5.000đ, tổng 45.000đ) và hiện ở `GET /api/hoa-don` với trạng thái dang_pha_che, nhân viên "Khách tự đặt (online)"; `vite build` thành công.
- Chưa làm: voucher ở trang khách (5b), nút phục vụ (5c). Hiện nhân viên đổi "Đã phục vụ" ở MOBILE (POS-07); web quản lý chỉ xem hóa đơn.
- Chưa test trên XAMPP thật của người dùng; chưa chạy smoke UI (smoke-ui.mjs) cho trang /dat-hang.

## Bước 5b — Tài khoản khách + bắt buộc đăng nhập khi đặt hàng (đã làm, đã test)
**Quyết định mới của người dùng:** chưa đăng nhập chỉ được XEM menu; phải đăng nhập mới được thêm vào giỏ, đặt hàng, dùng voucher. Nút "Phục vụ" nằm ở TRANG ORDER ONLINE trên app mobile của nhân viên: chọn một order online trong trang đó rồi bấm Phục vụ.
**Kế hoạch còn lại:** 5c voucher khi khách đặt (xem trước tiền giảm, ghi vào hóa đơn) | 5d giao diện web khách (đăng nhập/đăng ký, khóa giỏ khi chưa đăng nhập, ô voucher) | 5e mobile: trang "Order online" + nút Phục vụ (backend: lọc `nguon=online`, API phục vụ) | 5f kiểm tra toàn bộ + đóng gói.
**CSDL (phải `npm run db:init` lại, hoặc chạy `database/migration-dat-hang-online.sql` để giữ dữ liệu cũ):**
- `KhachHang.mat_khau_hash` (NULL = khách tạo tại quầy, chưa có tài khoản online).
- `HoaDon.nguon` ENUM('quay','online') mặc định 'quay'; `HoaDon.ma_nhan_vien_phuc_vu` + `thoi_gian_phuc_vu` (dành cho 5e, đã thêm sớm để khỏi phải db:init lần nữa); chỉ mục `idx_hoadon_nguon (nguon, trang_thai)`; FK `fk_hoadon_nv_phucvu`.
- Đã thử nâng cấp bằng migration trên CSDL dựng từ schema CŨ: cột và chỉ mục giống hệt schema.sql mới, dữ liệu cũ còn nguyên.
**Backend (`/api/cong-khai`):** `GET /menu` (công khai) | `POST /dang-ky` {ten_khach_hang, so_dien_thoai, mat_khau} | `POST /dang-nhap` {so_dien_thoai, mat_khau} | `GET /toi` (token khách) | `POST /dat-hang` (token khách) {items:[{ma_san_pham, so_luong, ghi_chu?}]} — KHÔNG còn gửi tên/SĐT; khách lấy từ token (gửi `ma_khach_hang` giả mạo bị bỏ qua).
- Token khách: JWT cùng khóa ký, có `loai: 'khach'`, `sub` = mã KHÁCH. `auth.service.xacThucToken` (nhân viên) TỪ CHỐI mọi token có `loai`, vì `sub` của khách có thể trùng mã tài khoản nhân viên (nếu không chặn, khách đăng ký có mã trùng sẽ thành admin). Test ép trùng số và đã thử ĐỘT BIẾN: bỏ chốt chặn -> test 7 fail.
- Mật khẩu khách: cùng luật `matKhauMoi` (8–72 ký tự, có chữ và số), băm bcrypt; sai mật khẩu và SĐT chưa đăng ký trả CÙNG một lỗi (401 SAI_THONG_TIN, có so sánh giả để thời gian không lộ).
- Giới hạn tần suất theo IP: đăng ký/đăng nhập 20 lần/10 phút; đặt hàng 8 lần/10 phút.
- Order đặt xong: `nguon='online'`, `dang_pha_che`, gắn `ma_khach_hang` của khách (nên được cộng điểm khi thanh toán), nhân viên tạo = "Khách tự đặt (online)", dòng đầu có ghi chú `[Online] tên - SĐT`. `hoaDonService.taoOrder` nhận thêm tham số `nguon` (mặc định 'quay' nên POS không đổi).
**Quyết định cần bạn duyệt:** (1) Khách đã được nhân viên tạo tại quầy (có SĐT, chưa có mật khẩu): đăng ký bằng đúng SĐT đó = nhận lại thẻ + giữ điểm/tên cũ (`da_co_the_thanh_vien: true`). Hệ quả: ai biết SĐT của khách quầy chưa đăng ký đều đăng ký trước được. Muốn chặt hơn thì cần mã xác nhận qua SMS hoặc nhân viên kích hoạt. (2) Chưa có đổi/quên mật khẩu khách.
**Test:** `tests/cong-khai.test.js` viết lại (9 test: menu công khai, đặt khi chưa đăng nhập/token nhân viên -> 401, kiểm tra đầu vào đăng ký, đăng ký/trùng 409, đăng nhập, nhận lại thẻ quầy, token không dùng lẫn, giỏ trống/sản phẩm lạ, đặt thành công đúng khách). Backend toàn bộ 294/294 (285 cũ + 9). Script: `scripts/kiem-tra-cong-khai.sh` (luồng đăng ký -> đặt -> đơn hiện ở nhân viên).
**Sự cố gặp khi làm:** `schema.sql` có `USE cafe_management`, nên lệnh thử migration ban đầu của tôi ghi đè nhầm CSDL cafe_management trong sandbox; đã `db:init` lại, không ảnh hưởng mã nguồn. Phép thử nâng cấp làm lại bằng `sed` đổi tên CSDL.
**Giới hạn đã biết (ĐÃ SỬA ở 5d):** trang `/dat-hang` (DatHang.jsx) vẫn gửi tên + SĐT kiểu cũ nên NÚT ĐẶT trên giao diện sẽ báo 401 cho đến khi làm 5d; xem menu vẫn chạy. Chưa test trên XAMPP thật của người dùng.

### 5b (bổ sung) — Đổi mật khẩu khách (đã làm, đã test)
**Người dùng chốt:** giữ nguyên cách "đăng ký bằng SĐT của khách quầy = nhận lại thẻ" (chưa cần SMS); làm ĐỔI mật khẩu; QUÊN mật khẩu để sau.
- `POST /api/cong-khai/doi-mat-khau` (token khách) {mat_khau_cu, mat_khau_moi}: sai mật khẩu cũ -> 401 `SAI_MAT_KHAU_CU`; mới trùng cũ -> 400 `MAT_KHAU_MOI_TRUNG_CU`; mới yếu/trường lạ -> 400; đúng -> 200 {da_doi, token MỚI}. Khóa dòng khách (FOR UPDATE) trong transaction.
- Token khách có thêm `pv` = dấu vân tay (sha256, 16 ký tự đầu) của băm mật khẩu hiện tại; `xacThucKhach` so với CSDL ở mỗi yêu cầu (1 truy vấn, thay cho truy vấn cũ). Đổi mật khẩu => băm đổi => MỌI token cũ bị từ chối ngay (401 `PHIEN_HET_HIEU_LUC`), kể cả token kẻ xấu đang giữ. Khác phía nhân viên (token còn sống đến khi hết hạn).
- Giới hạn tần suất tách ra `middlewares/gioi-han.js` (`taoGioiHan`), dùng cho đăng ký/đăng nhập/đổi mật khẩu (20 lần/10 phút/IP, chỉnh bằng env `CONG_KHAI_TOI_DA_DANG_NHAP`; test đặt 1000) và đặt hàng (8 lần/10 phút).
- Test: `cong-khai.test.js` thêm test 10 (đổi mật khẩu đủ nhánh: không token, token nhân viên, sai cũ, trùng cũ, yếu, trường lạ, lỗi không làm đổi gì, thành công làm token cũ chết/token mới sống/mật khẩu cũ không đăng nhập được); `gioi-han.test.js` mới (2 test, không cần CSDL). Đột biến: bỏ so sánh `pv` -> test 10 fail. Backend toàn bộ 297/297.
- **Lưu ý cho 5d (frontend):** `SAI_MAT_KHAU_CU` và `SAI_THONG_TIN` trả HTTP 401; client của KHÁCH không được coi 401 là "hết phiên -> đăng xuất" cho hai mã này (chỉ đăng xuất khi `TOKEN_KHONG_HOP_LE`, `TOKEN_HET_HAN`, `PHIEN_HET_HIEU_LUC`, `CHUA_DANG_NHAP`). Sau khi đổi mật khẩu thành công phải thay token đã lưu bằng token mới trả về.
- Chưa làm: quên mật khẩu (theo yêu cầu). Chưa test trên XAMPP thật của người dùng.

## Bước 5c — Voucher khi khách đặt hàng (đã làm, đã test)
**Yêu cầu:** khách ĐÃ ĐĂNG NHẬP được nhập voucher khi đặt; chưa đăng nhập chỉ xem. Tái dùng nghiệp vụ voucher có sẵn (Bước 4/4b), không viết lại.
**API mới / đổi (`/api/cong-khai`, đều cần token khách):**
- `POST /dat-hang/xem-truoc` {items, ma_code?} -> {tong_tien_hang, tong_giam_san_pham, tien_sau_giam_san_pham, uu_dai:{khuyen_mai_hoa_don, voucher:{ma_code,ten,so_tien}, tong_giam, tong_phai_tra}}. KHÔNG tạo đơn, KHÔNG trừ kho. Voucher sai -> lỗi có mã: 404 không tồn tại | 409 `VOUCHER_HET_HAN`, `VOUCHER_CHUA_BAT_DAU`, `VOUCHER_CHUA_DU_DIEU_KIEN`, `VOUCHER_HET_LUOT`, `VOUCHER_KHACH_DA_DUNG`, `VOUCHER_DANG_GIU_O_DON_KHAC`. Giới hạn 60 lần/10 phút/IP.
- `POST /dat-hang` {items, ma_code?}: ma_code tùy chọn, gõ thường/hoa đều nhận (tự IN HOA), để trống = không dùng. Có voucher thì phản hồi có thêm `uu_dai` (số tiền dự kiến; số chốt là lúc nhân viên thanh toán).
**Cách làm (`hoa-don.service`):** `taoOrder` nhận thêm `ma_code`; voucher được KIỂM TRA VÀ GẮN trong CÙNG transaction với tạo order + trừ kho => voucher sai thì không có đơn nào và kho không bị trừ (đã thử trên DB thật: tồn kho giữ nguyên). Mới: `xemTruocOrder`, `kiemTraVoucherOnline`, `layVaKiemTraSanPham` (tách từ taoOrder, hành vi cũ giữ nguyên), repo `demDonMoGiuVoucher`; `uuDaiService.luotDungCuaKhach`. Công thức xem trước = công thức tạo đơn thật (khuyến mãi sản phẩm -> khuyến mãi hóa đơn -> voucher).
**Luật thêm (quyết định của tôi, cần bạn duyệt):** lượt voucher chỉ bị tính lúc THANH TOÁN (luật cũ của POS). Nếu để nguyên, khách đặt nhiều đơn cùng giữ voucher "mỗi khách 1 lần" sẽ thấy giảm giá ở mọi đơn nhưng chỉ đơn thanh toán đầu tiên được giảm. Nên: voucher có `moi_khach_toi_da` chỉ được giữ trên số đơn CHƯA thanh toán/hủy bằng số lượt khách còn lại (409 `VOUCHER_DANG_GIU_O_DON_KHAC`); hủy đơn thì dùng lại được. Voucher chỉ giới hạn TỔNG lượt (`so_luot_toi_da`) thì vẫn không "giữ chỗ": nếu hết lượt trước khi nhân viên thanh toán, nhân viên phải bỏ voucher rồi thanh toán lại (đúng hành vi POS hiện tại).
**Nhân viên thấy gì:** đơn online đã gắn voucher; `GET /api/hoa-don/:ma` trả `uu_dai.voucher` (test đã kiểm). Thanh toán kiểm tra lại voucher nghiêm ngặt như mọi đơn.
**Kiểm tra:** `cong-khai.test.js` 17 test (thêm 8: xem trước, lỗi voucher, cộng dồn với KM hóa đơn của dữ liệu mẫu, đặt voucher sai không tạo đơn/không trừ kho, đặt có voucher + nhân viên thấy, đặt không voucher giữ nguyên, voucher 1 lần/khách + hủy đơn dùng lại). Đột biến: (1) bỏ luật giữ-voucher -> test 17 fail; (2) bỏ kiểm tra voucher trong transaction -> test 14, 15, 17 fail. Backend toàn bộ 304/304. `scripts/kiem-tra-cong-khai.sh` chạy thật với voucher mẫu CHAOBAN/HETHAN.
**Env mới:** `CONG_KHAI_TOI_DA_DAT_HANG` (mặc định 8 đơn/10 phút/IP), `CONG_KHAI_TOI_DA_DANG_NHAP` (20). Test đặt 1000.
**Cho 5d (frontend):** nút "Áp dụng" gọi `xem-truoc`; hiển thị `uu_dai`; lỗi voucher hiển thị `thong_bao` ngay dưới ô nhập, không xóa giỏ; khi bấm Đặt gửi cùng `ma_code`; nếu sau khi xem trước voucher mới hết hiệu lực thì `dat-hang` báo lỗi, giữ giỏ cho khách sửa. Chưa test trên XAMPP thật của người dùng.


## Bước 5d — Giao diện web khách + tách `/quan-ly` (đã làm, đã test)
**Yêu cầu:** trang khách là trang mặc định (vào `localhost:5173` là thấy); web quản lý chỉ vào bằng `/quan-ly`.

**Cách làm (frontend):**
- `src/main.jsx`: nếu `location.pathname` bắt đầu bằng `/quan-ly` -> render web quản lý cũ trong `<BrowserRouter basename="/quan-ly">`; ngược lại render trang khách. Hai bên là chunk lazy riêng (khách không tải mã quản lý). Mã quản lý GIỮ NGUYÊN (mọi `Link/navigate('/...')` tự cộng `/quan-ly`). Đã bỏ route `/dat-hang` khỏi `AppRoutes.jsx`.
- `api/cong-khai.api.js` (viết lại): client riêng cho khách, token khóa `khach_token` (tách `cafe_token` của nhân viên). 401 -> xóa token + mở hộp đăng nhập, TRỪ `SAI_THONG_TIN`, `SAI_MAT_KHAU_CU`.
- `pages/cong-khai/KhachAuthModal.jsx` (mới): đăng nhập / đăng ký / đổi mật khẩu (nhập lại mật khẩu mới; thành công thì thay token mới).
- `pages/cong-khai/DatHang.jsx`: chưa đăng nhập -> xem menu được, bấm thêm món/Buy now/đặt -> hộp đăng nhập; đã đăng nhập -> tên khách + menu (đổi mật khẩu, đăng xuất); giỏ có ô **Mã voucher + Áp dụng** (gọi `xem-truoc`, tự tính lại khi đổi giỏ), hiện giảm khuyến mãi hóa đơn/voucher, lỗi voucher hiện dưới ô nhập (không xóa giỏ); gửi đơn kèm `ma_code`. Mật khẩu tối thiểu 6 ký tự (khớp backend).
- Script `frontend/scripts/*.mjs`: URL mặc định -> `http://localhost:4173/quan-ly`. `cach_chay.md` cập nhật.

**Kiểm thử:** Playwright (backend + MariaDB thật): menu hiện khi chưa đăng nhập; thêm món -> hộp đăng nhập; đăng ký; voucher sai báo lỗi; CHAOBAN áp dụng (70.000 - 2.500 - 6.750 = 60.750₫); gửi đơn ra số thứ tự; F5 giữ đăng nhập; sai mật khẩu cũ KHÔNG đăng xuất; đổi mật khẩu xong token mới dùng được; `/quan-ly` -> `/quan-ly/dang-nhap`; không lỗi console. `smoke-ui` + `smoke-trang-an` (web quản lý) vẫn chạy hết "ok" dưới `/quan-ly`.
**Lưu ý:** khi triển khai tĩnh, máy chủ phải trả `index.html` cho cả `/quan-ly/*`. Chưa test trên XAMPP thật của người dùng. Còn lại: 5e mobile (Order online + nút Phục vụ), 5f kiểm tra tổng + đóng gói.


## Bước 5d+ — Cột ảnh sản phẩm + upload ở trang quản lý (đã làm, đã test)
**Trước đó:** bảng `SanPham` KHÔNG có cột ảnh (chỉ ảnh trang trí Brewvie gắn theo tên món trong frontend).

**CSDL:** `SanPham.hinh_anh VARCHAR(100) NULL` (chỉ lưu TÊN FILE). `schema.sql` đã thêm; DB cũ chạy `database/migration-anh-san-pham.sql` (1 lệnh ALTER).
**Backend:**
- File lưu ở `backend/uploads/san-pham/<ma>-<12 hex ngẫu nhiên>.<jpg|png|webp>` (đổi bằng env `UPLOAD_DIR`); `.gitignore` bỏ qua nội dung thư mục. Tên có chuỗi ngẫu nhiên -> mỗi lần đổi ảnh là URL mới, cache 30 ngày an toàn.
- `app.js`: `express.static` tại `/uploads` (công khai, `index:false`, `dotfiles:ignore`) vì khách chưa đăng nhập vẫn xem menu.
- API (admin + quản lý): `PUT /api/san-pham/:ma/anh` (body = nguyên file, Content-Type image/jpeg|png|webp, tối đa 2MB, KHÔNG cần thêm thư viện multer) và `DELETE /api/san-pham/:ma/anh`. Kiểu ảnh xác định bằng BYTE ĐẦU FILE (`utils/luu-anh.js`), không tin Content-Type/đuôi -> file HTML/GIF đội lốt bị 400. Quá 2MB -> 413 `FILE_QUA_LON`.
- Thứ tự an toàn: ghi file mới -> cập nhật cột -> xóa file cũ. Xóa sản phẩm cũng xóa file. Mọi API sản phẩm/menu (nhân viên + khách `cong-khai/menu`) trả thêm `hinh_anh` = `/uploads/san-pham/...` hoặc `null`.
**Frontend:** `vite.config.js` proxy thêm `/uploads`; `http.taiLen` + `urlAnh` (ghép theo máy chủ khi `VITE_API_URL` trỏ nơi khác). Trang Sản phẩm: cột "Ảnh" (thumbnail), panel có khung xem ảnh + Chọn/Đổi/Xóa ảnh (sửa: lưu ngay khi chọn; thêm mới: chọn trước, tải lên sau khi tạo sản phẩm). Trang khách: thẻ món và giỏ hàng dùng ảnh upload, không có thì dùng ảnh Brewvie/biểu tượng như cũ.
**Test:** `tests/san-pham-anh.test.js` (9 test; thư mục tạm): null ban đầu, upload + phục vụ không cần token, thay ảnh xóa file cũ, byte đầu giả, sai Content-Type/không body/413, phân quyền 401/403/404, path traversal, xóa ảnh, xóa sản phẩm xóa file. Mutation: bỏ xóa file cũ (3 test fail), bỏ kiểm byte đầu (1 fail), bỏ xóa file khi xóa sản phẩm (1 fail). Toàn backend **313/313**. Playwright: upload ở /quan-ly/san-pham -> thumbnail + panel -> trang khách `/` hiện ảnh, không lỗi console.
**Lưu ý:** khi triển khai thật, thư mục `backend/uploads` cần được giữ lại giữa các lần cập nhật/triển khai; nếu có reverse proxy, chuyển cả `/uploads` về backend.


## Bước 5e — Mobile: trang "Order online" + nút "Phục vụ đơn này" (đã làm, đã test)
**Yêu cầu:** trên app mobile của nhân viên có trang hiển thị order online; nhân viên chọn một order rồi bấm "Phục vụ đơn này" thì order đó được phục vụ.

**Backend (`modules/hoa-don`):**
- `GET /api/hoa-don/online` (mọi quyền đăng nhập; token khách bị 401): order `nguon='online'` đang **chờ** (KHÔNG giới hạn ngày, đơn cũ không bị bỏ sót) + đã phục vụ **hôm nay**; đơn chờ trước, cũ nhất trước, tối đa 100. Mỗi đơn đủ chi tiết: khách + SĐT, món/ghi chú, voucher, `uu_dai.tong_phai_tra`.
- `POST /api/hoa-don/:ma/phuc-vu`: chỉ order online đang `dang_pha_che`. Trong transaction: khóa dòng hóa đơn (FOR UPDATE) rồi `UPDATE ... WHERE trang_thai='dang_pha_che'` -> ghi `trang_thai='da_phuc_vu'`, `ma_nhan_vien_phuc_vu` (người bấm), `thoi_gian_phuc_vu`. Lỗi: 409 `ORDER_DA_PHUC_VU` ("Order này đã được <tên> phục vụ rồi") khi người khác bấm trước; 409 `KHONG_PHAI_ORDER_ONLINE` (order quầy); 409 `HOA_DON_DA_DONG` (đã hủy/thanh toán); 404.
- Chi tiết hóa đơn trả thêm `nguon`, `so_dien_thoai_khach`, `ma_nhan_vien_phuc_vu`, `ten_nhan_vien_phuc_vu`, `thoi_gian_phuc_vu`.
- `PATCH /:ma/trang-thai -> da_phuc_vu` (nút "Đã phục vụ" cũ) cũng ghi người/giờ phục vụ; khi gọi thêm ly làm order quay về `dang_pha_che` thì xóa dấu phục vụ (lần phục vụ sau ghi lại đúng).
- Sau khi phục vụ, quy trình còn lại như cũ: khách trả tiền tại quầy, nhân viên mở chi tiết order và thanh toán (voucher đã gắn từ lúc khách đặt).

**Mobile (`mobile/src`):** tab mới **Order online** (`app/(tabs)/online.tsx`, `api/hoa-don.ts`: `orderOnline`, `phucVuOrder`). Bộ lọc "Chờ phục vụ" / "Đã phục vụ hôm nay", huy hiệu số đơn chờ, thẻ đơn (khách, SĐT, món, voucher, tiền phải trả). **Chạm thẻ để chọn** -> thanh dưới hiện nút **Phục vụ đơn này** (+ liên kết "Xem chi tiết / thanh toán"). Đơn đã phục vụ chỉ có "Xem chi tiết" (không phục vụ lần 2). Lỗi 409 hiện đúng thông báo rồi tự tải lại danh sách. Tự làm mới mỗi 15 giây khi đang mở tab, kéo xuống để làm mới.

**Kiểm thử:** `tests/hoa-don-online.test.js` (8 test): danh sách (không lẫn order quầy, 401, token khách bị chặn), đơn chờ từ hôm qua vẫn hiện, phục vụ ghi đúng người/giờ, bấm lần 2 -> 409 kèm tên và không ghi đè, **2 nhân viên bấm cùng lúc x5 lần: đúng 1 thắng**, order quầy/đã hủy/không tồn tại, PATCH thủ công + quay về pha chế. Mutation: bỏ kiểm `nguon`, bỏ ghi người phục vụ ở PATCH, bỏ lọc `nguon` ở danh sách, bỏ xóa dấu phục vụ -> mỗi lần đúng 1 test fail. Toàn backend **321/321**. Mobile: `tsc` (chỉ còn lỗi kiểu màu ở `_layout.tsx` có từ trước, không do 5e), `eslint` sạch, `expo export --platform web` ok, `smoke-order-online` 10/10 (mới), smoke-web 30/30, smoke-goi-mon 31/31, smoke-thanh-toan 14/14, smoke-khach 15/15.
**Sửa script smoke cũ:** thêm tab "Order online" làm regex `/Order/` trùng 2 tab -> đổi thành `/Order(?! online)/`; và `nut('Tất cả')` trùng 2 nút (đã lỗi sẵn trước 5e, kiểm trên bản không có 5e) -> `.last()`.
**Chưa làm/để ý:** chưa chạy app thật trên điện thoại/Expo Go (chỉ bản web + API giả); chưa thông báo đẩy khi có đơn mới (hiện tự làm mới 15 giây). Còn lại: 5f kiểm tra tổng + đóng gói.


## Bước 5e+ — Trang khách: hero lấy ảnh sản phẩm, chuyển giữa các sản phẩm (đã làm, đã test)
**Lỗi:** hero cố định 5 ly Brewvie ghép theo TÊN (Mocha, Cappuccino, Latte, Espresso/Cà phê đen, Cold brew); ảnh tải lên không được dùng ở hero nên giao diện lệch/trống, và ảnh chụp chữ nhật không hợp kiểu "ly cắt nền".
**Sửa (`pages/cong-khai/DatHang.jsx`, `dat-hang.css`):**
- `tatCa` = mọi món còn hàng (tối đa 15), món có ảnh tải lên xếp trước, rồi món có ảnh Brewvie, còn lại theo thứ tự menu. Ảnh: ảnh tải lên > ảnh ly Brewvie theo tên > ảnh mặc định.
- Ảnh GIỮA (hero) = ảnh sản phẩm đang chọn, đổi mượt khi chọn món khác; tên/giá/mô tả bên phải đi theo. Món chưa có mô tả riêng dùng câu chung.
- Desktop: 5 ô theo đúng toạ độ thiết kế; có hơn 5 món thì hiện mũi tên ‹ › trượt qua toàn bộ món. Mobile: hàng cuộn ngang liệt kê mọi món.
- Ảnh tải lên (đường dẫn `/uploads/`) hiển thị dạng khung bo góc `object-fit: cover` (không dùng đổ bóng kiểu ly cắt nền), ẩn khói; ảnh Brewvie giữ nguyên kiểu cũ. Hiệu ứng bay vào giỏ cũng dùng ảnh sản phẩm.
**Kiểm tra:** Playwright desktop 1280 và mobile 390 với ảnh ngang/dọc: chọn món đổi ảnh giữa + tên, mũi tên trượt đúng, mua khi chưa đăng nhập vẫn hiện hộp đăng nhập, không lỗi console; kịch bản đăng ký/voucher/đặt hàng cũ vẫn qua.


## Bước 5f — Kiểm tra tổng thể + đóng gói (đã làm)
**Kết quả (DB dựng mới bằng `npm run db:init`, MariaDB 10.11):**
- Backend `npm test`: **321/321**.
- Migration: DB dựng từ schema GỐC (trước bước 5) + `migration-dat-hang-online.sql` + `migration-anh-san-pham.sql` so với `schema.sql` mới: cột, chỉ mục, ràng buộc **giống hệt**. Mỗi file chạy 1 lần (chạy lại báo trùng cột).
- E2E bằng curl (`scripts/kiem-tra-cong-khai.sh`, đã thêm bước Order online/phục vụ): chưa đăng nhập đặt -> 401; xem trước voucher; HETHAN -> 409; đặt với CHAOBAN; đặt tiếp -> 409 `VOUCHER_DANG_GIU_O_DON_KHAC`; nhân viên thấy order -> phục vụ -> `da_phuc_vu` + tên người; bấm lần 2 -> 409; token khách gọi API nhân viên -> 401.
- Web (Playwright): kịch bản khách (xem menu, khóa giỏ khi chưa đăng nhập, đăng ký, voucher, gửi đơn, F5 giữ phiên, đổi mật khẩu, `/quan-ly` -> đăng nhập) 12/12; upload ảnh ở quản lý -> hiện ở trang khách + hero chọn món/mũi tên/mobile, không lỗi console; `smoke-ui` 151 ok, `smoke-trang-an` 29 ok.
- Mobile: eslint sạch, `expo export --platform web` ok; smoke-web 30/30, goi-mon 31/31, thanh-toan 14/14, order-online 10/10, khach 15/15. `tsc` chỉ còn lỗi kiểu màu ở `app/(tabs)/_layout.tsx` có từ trước.
**Chưa kiểm được trong môi trường này (nên tự thử):** app mobile trên điện thoại/Expo Go thật; XAMPP/MySQL của máy bạn (đã test MariaDB 10.11); triển khai tĩnh cần SPA fallback cho `/quan-ly/*`; Google Fonts bị chặn trong sandbox nên chưa thấy phông thật.
**Chưa làm theo yêu cầu:** quên mật khẩu, xác thực SMS, thông báo đẩy đơn mới.
**Tổng các bước 5:** 5a web khách (cũ) → 5b tài khoản khách + order online → 5c voucher → 5d giao diện khách + `/quan-ly` → ảnh sản phẩm → 5e mobile Order online + Phục vụ → hero theo sản phẩm → 5f.

## Sửa lỗi thẻ món có ảnh (trang khách)
**Lỗi:** thẻ món có ảnh tải lên bị ảnh gốc kéo cao (ảnh `height:100%` trong ô lưới cao tự động), đẩy tên + loại món ra ngoài thẻ (chỉ còn thấy giá), nhãn SALE bị ảnh che.
**Sửa (`dat-hang.css`):** `.bw-card-pic img.bw-up` đặt `position:absolute; inset:0` trong khung cao cố định 130px (100px trên mobile), `object-fit: cover`; `.bw-badge{z-index:3}`. Kiểm tra bằng Playwright với ảnh vuông/ngang/dọc: 0 thẻ tràn (tên, giá luôn nằm trong thẻ) ở 1280px và 390px.

## Gắn nhân viên vào đơn online khi bấm "Phục vụ đơn này"
**Trước:** đơn online do tài khoản ảo "Khách tự đặt (online)" tạo nên `HoaDon.ma_nhan_vien` mãi là tài khoản ảo; người phục vụ chỉ nằm ở cột phụ `ma_nhan_vien_phuc_vu`.
**Nay (`hoa-don.repository.js › danhDauPhucVu`):** khi phục vụ, cùng câu UPDATE (nên cũng nguyên tử, người bấm sau không chiếm đơn) đặt `ma_nhan_vien` = nhân viên bấm CHỈ với đơn `nguon='online'`; order tại quầy giữ nguyên người tạo. Hệ quả: chi tiết/danh sách hóa đơn hiện đúng tên nhân viên, lọc `?ma_nhan_vien=` thấy đơn, và khi thanh toán `HoaDonDaThanhToan.ma_nhan_vien` (nguồn của báo cáo doanh thu theo nhân viên BC-06) là người phục vụ (đã kiểm: phục vụ bởi Quản lý, thanh toán bởi Nhân viên -> ghi nhận cho Quản lý). Cột `ma_nhan_vien_phuc_vu` + `thoi_gian_phuc_vu` vẫn giữ để biết giờ phục vụ. Không đổi schema.
**Test:** `hoa-don-online.test.js` 9 test (thêm: đơn online ban đầu thuộc tài khoản ảo, quầy giữ người tạo, lọc theo nhân viên, người thắng cuộc đua là người được gắn, người bấm sau không chiếm). Mutation (bỏ gắn nhân viên) -> 5 test fail. Backend 322/322.

## Bước 5i — Panel chi tiết cao cố định: hết giật khi rê chuột (Hóa đơn, Sản phẩm, Khuyến mãi)
**Lỗi:** panel chi tiết khi rê chuột cao theo độ dài nội dung, và lúc "Đang tải…" thì rất thấp, nên rê từ dòng ngắn sang dòng dài khung đổi chiều cao liên tục. Đo trên dữ liệu mẫu thật của bạn: panel Hóa đơn nhảy 598–714px, Sản phẩm 143–602px. Trang Khuyến mãi (tab "Theo sản phẩm") dùng cùng kiểu panel nên cũng giật (đo trên dữ liệu giả của script: 411–1043px).
**Sửa (`styles/index.css`):** lớp `.panel-on-dinh`: chiều cao cố định `min(720px, 100vh − 32px)`, nội dung dài cuộn bên trong panel, `scrollbar-gutter: stable` giữ bề rộng nội dung khi có thanh cuộn, phần tử con `flex-shrink: 0` (panel là cột flex, không để con co lại thay vì cuộn). Áp cho: `HoaDonPanel` + panel trống của Hóa đơn; `SanPhamXem`, `SanPhamPanel` (panel sửa) + panel trống của Sản phẩm; `KhuyenMaiXem`, `KhuyenMaiPanel` (panel sửa) + panel trống của Khuyến mãi (`TheoSanPham.jsx`). Xem nhanh, sửa và trống cùng một chiều cao.
- Quy tắc `.hai-cot-32 .cot-phai .panel` (overflow: visible) có độ ưu tiên cao hơn nên thêm `.hai-cot-32 .cot-phai .panel.panel-on-dinh` để vẫn cuộn bên trong.
- Dưới 900px (bố cục xếp dọc) panel giữ chiều cao tự nhiên (`height: auto`).
- In hóa đơn: `@media print { .panel-on-dinh { height: auto; overflow: visible } }` để bản in không bị cắt ở 720px.
- Không đổi: các tab "Theo hóa đơn" và "Voucher" (`UuDaiHoaDon.jsx`) và các trang khác (Khách hàng, Nhân sự, Kho) vì chỉ mở panel khi bấm, không rê chuột. Nếu muốn đồng nhất, thêm `panel-on-dinh` tương tự.
**Kiểm tra:** script mới `frontend/scripts/smoke-hover-panel.mjs` (API giả, nội dung dài ngắn rất khác nhau, có độ trễ giả để thấy "Đang tải…") rê qua 10 dòng × 2 vòng ở 1360×900 và 1 vòng ở 1360×700, đo chiều cao panel, chiều cao trang, vị trí + bề rộng bảng và panel, panel trống/sửa/xem nhanh cùng chiều cao, 800px không bị ép 720px, chế độ in không bị cắt. Trên bản gốc: 16 mục FAIL; sau khi sửa: 37/37 đạt (script chạy với thanh cuộn THẬT, vì Chromium headless mặc định ẩn thanh cuộn và che mất lỗi bên dưới). `smoke-ui` vẫn 151/151, `smoke-trang-an` 29/29, `npm test` frontend 52/52, build không lỗi, đã xem ảnh `anh-smoke/hover-panel-*.png`. Không chạy lại bộ test backend vì chỉ sửa frontend. Chạy lại: `cd frontend && npm run build && (npx vite preview --port 4173 &) && node scripts/smoke-hover-panel.mjs`.
**Chưa kiểm được:** trình duyệt Safari/Firefox (chỉ đo bằng Chromium); thanh cuộn kiểu cổ điển của Windows (gutter có thể rộng hơn macOS); dữ liệu thật dài hơn dữ liệu giả.
**Lỗi thanh cuộn kép (người dùng báo sau, panel sửa Khuyến mãi):** hiện 2 thanh cuộn chồng nhau (một trong panel, một ngoài). Nguyên nhân: panel sửa có `label.sr-only` là `position: absolute`; quy tắc `.hai-cot-32 .cot-phai .panel` ép panel `position: static` nên panel không phải khung chứa của label, `overflow` của panel không cắt được nó, label nằm ở độ sâu ~1772px làm `.cot-phai` cuộn theo (scrollHeight 1455 > 720). **Sửa:** `.hai-cot-32 .cot-phai .panel.panel-on-dinh { position: relative; top: auto }` (`top: auto` vì `.panel` nền có `top: 16px` cho sticky, nếu thiếu panel bị đẩy xuống 16px và lại sinh thanh cuộn ngoài). Script thêm mục "không có thanh cuộn kép" (cột phải không cuộn ngoài panel ở cả trạng thái trống, xem nhanh, sửa); đã thử đột biến: bỏ dòng sửa thì mục này FAIL, có dòng sửa thì đạt.


## Yêu cầu mới (web khách) — kế hoạch 5 bước, làm từng bước, dừng duyệt sau mỗi bước
Yêu cầu: trang sản phẩm có tìm kiếm nâng cao + lọc danh mục, trang xem đơn đặt hàng, trang chi tiết sản phẩm, cột mô tả sản phẩm.
- Bước 1: cột `mo_ta` (CSDL + backend + form quản lý) — **XONG (mục dưới)**
- Bước 2 (XONG): backend công khai: `GET /api/cong-khai/san-pham` (tìm nâng cao + lọc danh mục + sắp xếp + phân trang), `GET /san-pham/:ma`, `GET /don-hang` + `GET /don-hang/:ma` (đơn của khách đăng nhập)
- Bước 3 (XONG): frontend: định tuyến trang khách (`/san-pham`, `/san-pham/:ma`, `/don-hang`) + trang Sản phẩm
- Bước 4 (XONG): trang Chi tiết sản phẩm
- Bước 5 (XONG): trang Đơn hàng của tôi

## Bước 1 — Cột mô tả sản phẩm `SanPham.mo_ta` (đã làm, đã test)
- CSDL: `VARCHAR(500) NULL` đặt sau `hinh_anh` (schema.sql). seed.sql: 8 món có mô tả; du-lieu-bo-sung.sql: 20 món có mô tả. **DB đã có dữ liệu**: chạy MỘT LẦN `database/migration-mo-ta-san-pham.sql` (thêm cột + điền mô tả mẫu cho 28 món, chỉ khi `mo_ta` đang NULL nên không đè nội dung đã nhập). DB dựng mới bằng `npm run db:init` thì không cần.
- Backend (san-pham): repository (COT, INSERT, COT_SUA), schema zod `mo_ta`: chuỗi tối đa 500 ký tự, cắt khoảng trắng, rỗng/null = xóa (lưu NULL), không gửi khi sửa = giữ nguyên. Vì COT có mo_ta nên chi tiết, danh sách, menu nội bộ đều trả `mo_ta`.
- Backend (cong-khai): `GET /api/cong-khai/menu` trả thêm `mo_ta` (null nếu chưa có).
- Web quản lý (Sản phẩm): ô nhập Mô tả (đếm ký tự /500) trong panel thêm/sửa, cột "Mô tả" (cắt 2 dòng) trong bảng, mục Mô tả ở panel xem nhanh.
- Chưa dùng `mo_ta` ở giao diện KHÁCH (hero/thẻ món): để Bước 3–4.
- Test: `backend/tests/san-pham-mo-ta.test.js` (5 test). Backend 327/327 (MariaDB 10.11); frontend `vite build` ok, `npm test` 52/52. Migration: DB từ schema cũ + migration so với schema mới → `SHOW CREATE TABLE SanPham` giống hệt; chạy lần 2 báo trùng cột (đúng dự kiến).
- Chưa kiểm: giao diện form bằng trình duyệt thật; XAMPP của bạn.


## Bước 2–5 — Trang Sản phẩm (tìm nâng cao + lọc danh mục), Chi tiết sản phẩm, Đơn hàng của tôi (đã làm, đã test)
Người dùng bảo làm hết các bước còn lại một mạch (thay cho quy ước dừng sau mỗi bước).
**Backend (module cong-khai, không đổi schema):**
- `GET /api/cong-khai/san-pham` (công khai): `tu_khoa` (không phân biệt hoa/thường, dấu, đ/d; tách từ, MỌI từ phải khớp ở tên, mô tả hoặc tên danh mục), `ma_danh_muc`, `gia_tu`/`gia_den` (theo GIÁ SAU KHUYẾN MÃI), `chi_con_hang`, `chi_giam_gia`, `sap_xep` = mac_dinh|ten_az|ten_za|gia_tang|gia_giam|giam_nhieu, `trang`, `moi_trang` (mặc định 12, tối đa 48). Trả data[] + `tong_so_ban_ghi`, `trang`, `moi_trang`, `danh_muc[]` (kèm số món) và `khoang_gia` {min,max}. Sai tham số: 400 (gia_tu > gia_den, sap_xep lạ, moi_trang > 48...).
- `GET /api/cong-khai/san-pham/:ma` (công khai): chi tiết + `lien_quan[]` (tối đa 4 món cùng danh mục, món còn hàng xếp trước). Không có/ngừng bán: 404; mã không phải số: 400.
- `GET /api/cong-khai/don-hang` và `/don-hang/:ma` (cần token KHÁCH): đơn của CHÍNH khách, mới nhất trước, lọc `trang_thai`, phân trang (mặc định 10, tối đa 30). Đơn của người khác trả 404 y như đơn không tồn tại. Chỉ trả phần khách cần (so_thu_tu, trạng thái, món, giảm giá từng loại, voucher, tong_phai_tra); không lộ tên nhân viên; nhãn `[Online] tên - SĐT |` do hệ thống thêm vào ghi chú dòng đầu được bỏ, giữ ghi chú thật.
- Lọc/sắp xếp làm trong bộ nhớ trên kết quả `layMenu` (menu quán chỉ vài chục món và giá sau khuyến mãi phải tính theo giờ hiện tại). Nếu menu lên hàng nghìn món thì cần đưa xuống SQL.
- hoa-don: thêm `repo.dsMaTheoKhach`, `service.layDonCuaKhach`, `service.layDonCuaKhachChiTiet` (cong-khai gọi qua service, đúng quy ước ranh giới module). Menu công khai thêm `ma_danh_muc`.
- Test: `backend/tests/cong-khai-san-pham-don.test.js` (8 test). Đột biến (bỏ kiểm tra chủ đơn) -> 1 test fail; đã khôi phục.
**Frontend (địa chỉ gốc `/`, thư mục `frontend/src/pages/cong-khai/`):**
- `main.jsx` nạp `KhachApp.jsx` (BrowserRouter): `/` DatHang (trang chủ giữ nguyên), `/san-pham`, `/san-pham/:ma`, `/don-hang`. `/quan-ly/...` không đổi. Triển khai tĩnh vẫn cần SPA fallback cho `/san-pham/*`, `/don-hang` (như `/quan-ly/*`).
- File mới: `KhachApp.jsx`, `KhachKhung.jsx` (đầu trang + đăng nhập + chân trang cho 3 trang mới), `SanPham.jsx`, `ChiTietSanPham.jsx`, `DonHang.jsx`, `chung.jsx` (định dạng tiền, ảnh, phân trang, thông báo), `gio.js` (giỏ chung qua sessionStorage `bw_gio`), `khach-trang.css`. Sửa `cong-khai.api.js` (timSanPham, layChiTietSanPham, layDonHang, layChiTietDon) và `DatHang.jsx`.
- Trang Sản phẩm: bộ lọc nằm trên địa chỉ (`?q=&dm=&gia_tu=&gia_den=&con_hang=1&giam_gia=1&sx=&trang=`) nên F5/Quay lại/gửi link giữ nguyên; gõ tìm đợi 300ms; "Lọc nâng cao" gồm khoảng giá (+3 mức nhanh), còn hàng, đang giảm giá; có Xóa bộ lọc.
- Chi tiết: ảnh, giá + giá gốc + mức giảm, mô tả, chọn số lượng, thêm vào giỏ, món cùng danh mục. Chưa đăng nhập bấm thêm giỏ thì hiện hộp thoại đăng nhập (như trang chủ).
- Đơn hàng: lọc theo trạng thái, xem chi tiết từng đơn, tự làm mới 15 giây khi còn đơn "đang pha chế"; chưa đăng nhập hiện lời mời đăng nhập.
- Trang chủ: thẻ món bấm vào được (sang chi tiết) và hiện mô tả; khối "Current Pick" dùng mô tả thật (chia tối đa 3 dòng, cắt "…"); thêm liên kết "Tìm kiếm nâng cao và xem tất cả sản phẩm" + "Đơn hàng của tôi" dưới menu và trong menu tên khách. Biểu tượng giỏ ở trang mới dẫn về `/?gio=1` để mở ngăn kéo giỏ ở trang chủ (giỏ vẫn chỉ có một ngăn kéo duy nhất, ở trang chủ).
**Kết quả:** backend 335/335 (MariaDB 10.11); frontend `npm test` 52/52, `vite build` ok; Playwright 1280px và 390px (script tạm, không nằm trong project): 31/31 kiểm tra (tìm, đổi danh mục, lọc giá, sắp xếp, phân trang + nút Quay lại, thêm giỏ, mở giỏ, chi tiết, 404, đơn hàng, lọc trạng thái, không tràn ngang trên mobile), không lỗi console.
**Chưa kiểm:** XAMPP/Safari/Firefox thật; phông Google (bị chặn trong sandbox nên ảnh chụp dùng phông thay thế); test tự động cho giao diện khách chưa nằm trong project (smoke-ui hiện chỉ phủ web quản lý).


## Sửa 3 lỗi giao diện web khách (người dùng báo sau Bước 5)
1. **Giỏ hàng nhảy về trang chủ:** biểu tượng giỏ (và liên kết "Xem giỏ hàng" ở Chi tiết) trước đây là `<Link to="/?gio=1">`. Nay mở ngăn kéo giỏ ngay tại trang đang xem. File mới `pages/cong-khai/GioHang.jsx` (ngăn kéo + voucher + xem trước tiền + gửi đơn, dùng lại lớp `.bw-drawer…` của `dat-hang.css`); `gio.js` thêm `doiSoLuong`, `xoaMon`, `lamTrongGio`; `KhachKhung.jsx` giữ state `moGio`, đưa `moGioHang` + `lanDat` qua outlet context (gửi đơn xong thì `DonHang.jsx` tải lại). Trang chủ (`DatHang.jsx`) vẫn dùng ngăn kéo riêng (có hiệu ứng bay vào giỏ), chưa gộp chung; `?gio=1` vẫn được trang chủ hỗ trợ.
2. **Trang Đơn hàng, trạng thái trống:** chữ "Không có đơn nào ở trạng thái này." dính nút "Chọn món ngay". Thêm lớp `.kt-trong` (flex dọc, gap 22px) trong `khach-trang.css`.
3. **Khoảng giá thiếu "Tất cả":** thêm mức nhanh `['Tất cả', '', '']` đầu `KHOANG_GIA` trong `SanPham.jsx` (xóa gia_tu/gia_den trên địa chỉ; sáng khi chưa lọc giá).
Kiểm: `vite build` ok, `npm test` 0 fail; Playwright 1280px với API giả (script tạm, không nằm trong project): bấm giỏ ở /san-pham giữ nguyên địa chỉ và mở ngăn kéo 2 dòng, "Tất cả" xóa lọc giá, ảnh chụp trang Đơn hàng trống thấy chữ và nút tách nhau. **Chưa kiểm:** gửi đơn thật qua backend, mobile 390px.


## Web khách: thêm "Sản phẩm" vào thanh điều hướng + Việt hóa chữ tiếng Anh
- Thanh điều hướng trang chủ (`DatHang.jsx`, mảng `NAV`) nay có 6 mục: Trang chủ · Thực đơn · Sản phẩm (liên kết sang `/san-pham`, các mục còn lại cuộn trong trang) · Câu chuyện · Ưu đãi · Liên hệ. Tọa độ x chỉnh lại để vừa bố cục thiết kế; nút Đăng nhập/Đăng ký rộng hơn chút (`dat-hang.css`). Đầu trang các trang con (`KhachKhung.jsx`) đã có sẵn "Sản phẩm". Bản mobile của trang chủ vốn không có thanh điều hướng (chỉ logo, tìm kiếm, đăng nhập) nên không đổi; liên kết sang Sản phẩm nằm dưới phần thực đơn.
- Việt hóa (giữ nguyên tên thương hiệu Brewvie): Home/Menu/Our story/Rewards/Contact, Login/Sign up, "Great moments." → "Khoảnh khắc tuyệt vời." (chữ hero giảm cỡ 41→30 để vừa), tagline, Current Pick → Món đang chọn, BUY NOW/SOLD OUT → MUA NGAY/HẾT HÀNG, SALE → GIẢM GIÁ, tiêu đề các mục, "Your order/Order sent" → "Đơn của bạn/Đã gửi đơn", chân trang, tiêu đề tab, mô tả 5 ly nổi bật mặc định.
- Không đổi: tên món/danh mục lấy từ CSDL (Mocha, Cold Brew, Latte...) vì là dữ liệu của quán.
- Kiểm: `vite build` ok, `npm test` 0 fail; Playwright 1280px và 390px (API giả): nav hiển thị đủ 6 mục không đè, bấm "Sản phẩm" sang `/san-pham`. Chưa kiểm Safari/Firefox.


## Sửa: ảnh nhỏ trong giỏ hàng (ngăn kéo ở trang Sản phẩm / Chi tiết / Đơn hàng) bị trống
Nguyên nhân: `GioHang.jsx` dùng `AnhSp` (khung `.kt-anh` cao 150px, ảnh lazy, kích thước theo %) nhét vào ô `.bw-line-pic` 56px nên ảnh bị cắt mất. Sửa: component `AnhNho` trong `GioHang.jsx` vẽ thẳng `<img>` (ảnh tải lên phủ kín ô, ảnh ly Brewvie nằm giữa, không có ảnh thì biểu tượng ly), giống ngăn kéo ở trang chủ. Kiểm bằng Playwright (API giả): 3 dạng ảnh đều hiện đúng.


## Ca làm việc đã qua là lịch sử, không được xóa (NS-06)
- Quy tắc: phân công (PhanCong) có `ngay_lam` < hôm nay (theo CURDATE() của CSDL) KHÔNG được gỡ: `DELETE /api/nhan-su/phan-cong` trả **409 `PHAN_CONG_DA_QUA`**. Hôm nay và tương lai gỡ như cũ; bản ghi không tồn tại vẫn 404 (kể cả ngày đã qua). Áp dụng cho cả admin và quản lý. Trước đây ngày đã qua gỡ được và có test khẳng định điều đó; test đó đã đổi.
- Backend: `nhan-su.service.js` `goPhanCong` (so với `repo.homNay`), `nhan-su.repository.js` thêm `coPhanCong`. Test `nhan-su-lich.test.js`: test mới "ca của ngày đã qua là lịch sử" (admin + quản lý đều 409, bản ghi còn nguyên, 404 khi không có, hôm nay gỡ được) và tách riêng "validate query; quyền" dùng ngày tương lai.
- Frontend: `LichTuan.jsx` ẩn nút × ở các ô của ngày đã qua (tên mờ nhẹ, tooltip "Ca đã qua (lịch sử), không thể xóa"). Lỗi 409 từ máy chủ (nếu có) vẫn hiện qua toast.
- Việc khác vốn đã đúng: xóa ca (CaLamViec) bị chặn khi đã có phân công; nhân viên nghỉ việc chỉ bị gỡ lịch từ hôm nay trở đi.
- Dữ liệu thử: `database/du-lieu-lich-su-ca.sql` (14 ngày × 3 ca trước hôm nay, 5 nhân viên xoay vòng, INSERT IGNORE).
- **Chưa chạy được:** test backend và file SQL (sandbox không có MariaDB/MySQL; chỉ `node --check` cú pháp). Bạn chạy `cd backend && npm test` và import file SQL để xác nhận.


## Đơn khách đặt online: phải có nhân viên nhận trước khi thanh toán
Lỗi: ở tab Order thường, nhân viên bấm vào đơn khách đặt online (chưa ai nhận) vẫn mở chi tiết và thanh toán được, trong khi chưa có nhân viên nào phục vụ (đơn chưa được gắn người, báo cáo doanh thu theo nhân viên sai).
Quy tắc: đơn `nguon = 'online'` còn `dang_pha_che` = "chưa có người nhận". Chỉ nhận qua nút "Phục vụ đơn này" ở tab Order online.
- Mobile `order.tsx` (danh sách Order): bấm đơn online chưa nhận -> sang tab Order online với đơn đó đã chọn sẵn (chip ghi "Online · chờ nhận"). Đơn tại quầy và đơn online đã nhận mở chi tiết như cũ.
- Mobile `order/[ma].tsx` (chi tiết): nếu vẫn vào được (mở thẳng/liên kết cũ) thì tự chuyển sang Order online, không hiện nút Thanh toán.
- Mobile `online.tsx`: nhận param `chon` (+ `t` để lần sau vẫn chọn lại), chọn sẵn đơn, hiện hướng dẫn nhận đơn; đơn chưa nhận thì không có liên kết "Xem chi tiết / thanh toán" (chỉ có sau khi đã nhận). `api/hoa-don.ts`: thêm `chuaCoNguoiNhan()`, `OrderTom` có `nguon`, `ma_nhan_vien_phuc_vu`.
- Backend (chặn thật, không chỉ giao diện): `thanhToan` trả **409 `ORDER_ONLINE_CHUA_NHAN`** cho đơn online chưa nhận; danh sách `GET /hoa-don` trả thêm `nguon`, `ma_nhan_vien_phuc_vu`. Đơn quầy thanh toán như cũ.
- (Đã sửa ở mục dưới: thêm món cho đơn online đã nhận không còn bị coi là "chờ nhận" lại.)
- Test mới: `backend/tests/hoa-don-online.test.js` (2 test: chặn thanh toán rồi nhận thì thanh toán được; đơn quầy vẫn thanh toán thẳng) và `mobile/scripts/smoke-order-chuyen-online.mjs` (8 kiểm).
- Đã kiểm: eslint mobile sạch; `tsc` chỉ còn lỗi cũ ở `(tabs)/_layout.tsx`; smoke giao diện mới 8/8, `smoke-order-online` 10/10, `smoke-thanh-toan` 14/14, `smoke-web` 30/30 (có lúc rớt 1 kiểm do timeout/reload, chạy lại thì đạt). **Chưa chạy được:** test backend (không có MySQL ở máy mình, chỉ `node --check`), bạn chạy `cd backend && npm test`.


## Thêm món cho đơn online đã nhận: không đổi nhân viên
Lỗi: đơn online đã có nhân viên nhận, khi thêm món thì đơn quay về "đang pha chế" và bị XÓA người nhận/giờ nhận, nên phải nhận lại và có thể đổi sang người khác (HoaDon.ma_nhan_vien đổi theo, ảnh hưởng báo cáo doanh thu theo nhân viên).
Sửa:
- `hoa-don.repository.js` `doiTrangThai`: quay về đang pha chế thì order ONLINE giữ `ma_nhan_vien_phuc_vu` + `thoi_gian_phuc_vu` (order tại quầy vẫn xóa như cũ). `danhDauPhucVu`: người nhận/giờ nhận chỉ ghi lần đầu (COALESCE), người khác bấm phục vụ lại chỉ đổi trạng thái; `ma_nhan_vien` chỉ gắn lần đầu. Chú ý thứ tự cột trong SET (MySQL gán trái sang phải) đã ghi chú trong code.
- "Chưa có người nhận" nay = online và `ma_nhan_vien_phuc_vu` rỗng (không còn dựa vào trạng thái): `thanhToan` (409 `ORDER_ONLINE_CHUA_NHAN`) và mobile `chuaCoNguoiNhan()`. Đơn đã nhận + đang làm thêm món vẫn mở chi tiết và thanh toán bình thường.
- Mobile `online.tsx`: thẻ đơn hiện tên người đã nhận cả khi đang làm thêm món; thanh dưới chỉ dặn "nhận đơn trước" với đơn chưa ai nhận.
- Test: `hoa-don-online.test.js` sửa test cũ (trước đây khẳng định xóa dấu phục vụ) và thêm test "đã nhận rồi thêm món: không đổi nhân viên, thanh toán được". Chưa chạy được test backend (không có MySQL); chạy `cd backend && npm test`.

### Nhân viên khác không nhận được đơn đã có người nhận
`hoa-don.service.js` `kiemTraNguoiNhan`: đơn online đã có `ma_nhan_vien_phuc_vu` thì người KHÁC bấm "Phục vụ đơn này" hoặc đổi trạng thái sang da_phuc_vu đều nhận **409 `ORDER_DA_PHUC_VU`** kèm tên người nhận (kể cả khi đơn quay về đang pha chế vì thêm món); người đã nhận bấm lại thì được. Chỉ chặn việc NHẬN đơn; sửa/thêm món/thanh toán/hủy không đổi quy tắc. Mobile `online.tsx`: đơn do người khác nhận hiện "Đã do <tên> nhận", không có nút nhận. Test: `hoa-don-online.test.js` (cập nhật), `smoke-order-chuyen-online.mjs` (9 kiểm).

### Sửa tiếp (đã nhận thì CHỈ người nhận được xử lý đơn)
Lỗi sót: lần trước chỉ chặn việc NHẬN đơn, nên acc 1 nhận xong, acc 2 vẫn thêm món/thanh toán được. Nay chặn mọi thao tác sửa:
- `hoa-don.service.js`: `kiemTraNguoiPhuTrach` + tham số `nguoiDung` trong `khoaOrderDangMo`, truyền từ controller cho thêm/sửa/xóa món, đổi trạng thái (kể cả hủy, đã phục vụ), thanh toán, gắn khách, nhập/bỏ voucher. Đơn online đã có `ma_nhan_vien_phuc_vu` mà người gọi khác -> **409 `ORDER_DO_NGUOI_KHAC_PHU_TRACH`** kèm tên người phụ trách. Áp dụng cho MỌI quyền, kể cả quản lý và admin (muốn cho quản lý/admin xử lý thay thì thêm điều kiện quyền trong `kiemTraNguoiPhuTrach`). Đơn tại quầy và đơn online chưa ai nhận: không đổi.
- Mobile `order/[ma].tsx`: đơn do người khác nhận thì chỉ xem (ẩn Thanh toán/Thêm món/Hủy/sửa dòng), có thông báo người phụ trách.
- Test: `hoa-don-online.test.js` thêm test "đã nhận: người khác bị chặn 8 thao tác (quản lý, admin), người nhận làm được"; các test cũ sửa cho đúng người (người nhận mới thêm món/thanh toán). Chưa chạy được (không có MySQL): `cd backend && npm test`.
- Quan sát: đơn online chưa ai nhận vẫn bị sửa/hủy được (chỉ thanh toán bị chặn); nếu muốn chặn luôn thì nói mình.


## Khách ghi chú từng món khi gọi món online
- Web khách: mỗi dòng trong giỏ (ngăn kéo ở trang chủ `DatHang.jsx` và ở các trang con `GioHang.jsx`) có ô "Ghi chú (ít đường…)", tối đa 100 ký tự, mỗi món một ghi chú. Ghi chú lưu cùng giỏ trong sessionStorage `bw_gio_ghichu` (`gio.js`: `docGhiChu`, `datGhiChu`; tự bỏ khi món rời giỏ hoặc đặt xong) và gửi kèm `items[].ghi_chu` khi bấm "Gửi đơn" (món không ghi chú thì không gửi trường này). Xem trước tiền không gửi ghi chú.
- Backend không cần đổi: `POST /cong-khai/dat-hang` đã nhận `ghi_chu` từng dòng (đã có test `cong-khai-san-pham-don.test.js`); trang "Đơn hàng của tôi" đã hiện "Ghi chú: ...".
- Mobile nhân viên (`online.tsx`): thẻ đơn online hiện ghi chú của khách; bỏ nhãn hệ thống "[Online] tên - SĐT |" ở dòng đầu cho gọn (tên + SĐT đã nằm trên thẻ). Chi tiết order vẫn hiện nguyên ghi chú.
- Kiểm: Playwright (API giả) ở trang con và trang chủ: gõ ghi chú rồi Gửi đơn, body gửi lên đúng `ghi_chu` của từng món.


## Báo cáo: xuất Excel (bước 1 của "Excel + PDF")
- Nút **Xuất Excel** cạnh "Xem báo cáo" ở trang Báo cáo: tải 1 file `.xlsx` gồm 7 sheet (Doanh thu · Sản phẩm · Theo danh mục · Thanh toán · Chi phí & doanh thu · Theo nhân viên · Khách hàng) theo bộ lọc ĐÃ ÁP (khoảng ngày, gom theo, top). Dòng "Tổng" và cột tỷ lệ / trung bình / chênh lệch là công thức Excel (sửa số thì tự tính lại).
- Backend: `GET /api/bao-cao/xuat-excel?tu_ngay&den_ngay&nhom&top` (admin/quản lý, trả file nhị phân). Mới: `bao-cao.excel.js` (dựng workbook, hàm thuần), `service.xuatExcel` (gom 7 báo cáo), schema `xuatExcel`, controller `xuatExcel`; `app.js` CORS thêm `Content-Disposition`. Thư viện mới: **exceljs** (`cd backend && npm install`).
- Frontend: `api/http.js` `taiFile`, `api/bao-cao.api.js` `xuatExcel`, `utils/tai-xuong.js` `luuBlob`, nút + báo lỗi ở `pages/bao-cao/index.jsx`.
- Test: `backend/tests/bao-cao-excel.test.js` (5 test, không cần MySQL, đọc lại file để kiểm sheet/công thức). Đã kiểm: 5/5 đạt; LibreOffice tính lại 26 công thức, 0 lỗi; controller trả đúng header xlsx; `vite build` ok. **Chưa chạy được:** gọi thật qua MySQL/trình duyệt (sandbox không có MySQL) — bạn bấm thử nút trên máy.


## Sản phẩm: nhập từ Excel (SP-07) — bước 2
- Nút **Nhập từ Excel** ở màn Sản phẩm: tải file mẫu → chọn file → tự kiểm tra (xem trước từng dòng, CHƯA ghi gì) → bấm "Nhập N sản phẩm". Có dòng lỗi thì không nhập gì cả (tất cả hoặc không gì cả, trong 1 transaction).
- Cột: Danh mục · Tên sản phẩm · Giá bán (bắt buộc) · Trạng thái ("Đang bán"/"Ngừng bán", trống = đang bán) · Mô tả. Dòng tiêu đề tìm theo tên cột trong 15 dòng đầu; tối đa 500 dòng, file ≤ 2MB. Giá nhận số hoặc chữ kiểu "29.000đ"; số nguyên đồng 0–100.000.000.
- Danh mục chưa có thì tự tạo. Trùng = cùng danh mục + tên (không phân biệt hoa thường/dấu): chọn "bỏ qua" (mặc định) hoặc "cập nhật giá, mô tả, trạng thái". Trùng ngay trong file = lỗi.
- API: `POST /api/san-pham/nhap-excel?che_do=kiem_tra|nhap&trung=bo_qua|cap_nhat` (body = nguyên file .xlsx, Content-Type xlsx) và `GET /api/san-pham/mau-nhap-excel`, đều admin/quản lý; khai báo TRƯỚC `/:ma`.
- Code: backend `san-pham.nhap-excel.js` (đọc file, lập kế hoạch, dựng file mẫu — hàm thuần), `service.nhapExcel/fileMau`, `repo.dsTenSanPham`, schema `nhapExcelQuery`; frontend `NhapExcelDialog.jsx`, `san-pham.api.js` (`xemTruocNhapExcel`, `nhapSanPhamExcel`, `taiMauNhapExcel`), `http.guiFile`.
- Test: `backend/tests/san-pham-nhap-excel.test.js` (8 test, không cần MySQL: đọc/lỗi từng dòng/lập kế hoạch/file mẫu/service với repo giả). Đã kiểm: 8/8, `npm test` frontend 52/52, `vite build` ok, Playwright (trình duyệt thật + service thật, repo giả): tải mẫu, xem trước, nhập, file lỗi khóa nút. **Chưa chạy được:** ghi thật vào MySQL (không có MySQL ở sandbox) — chạy `cd backend && npm test`, rồi thử nhập file mẫu trên máy.

## Bước 17 – Báo cáo › tab Sản phẩm: top theo Tháng / Quý / Năm (bảng trái + biểu đồ cột nhóm phải)
- Backend: `GET /api/bao-cao/san-pham-theo-ky?xem=thang|quy|nam&nam=YYYY&top=5|10|20|50&xep_theo=doanh_thu|so_luong`
  (repo `sanPhamTheoKy`, service `gopTheoKy` thuần, test `tests/bao-cao-san-pham-ky.test.js`; test DB BC-02b nằm trong `bao-cao.test.js`).
- Frontend: `pages/bao-cao/SanPhamTop.jsx` (bộ lọc riêng, tab này không dùng bộ lọc ngày chung), `components/BieuDo.jsx` `CotChart` hỗ trợ cột nhóm + tooltip từng cột + rê chéo bảng/cột/chú giải.
- Màu theo THỨ HẠNG trong lần xem (8 màu + 2 xám sọc cho hạng 9–10), không theo sản phẩm. Kỳ có `*` = chưa kết thúc.
- Quý/Năm: bảng 3 : biểu đồ 2 cạnh nhau; Tháng (12 cột): bảng trên, biểu đồ dưới (chữ 13px cho vừa 1360px).
- "Xuất Excel" ở tab này xuất đúng khoảng năm đang xem.
- Lưu ý: kiểm tra smoke "rê/focus cột hôm nay… 1.750.000đ" (có từ trước) sẽ fail nếu chạy vào ngày 1–3 của tháng.


## Trang khách › Sản phẩm: tìm/lọc NHIỀU loại sản phẩm cùng lúc
- Giao diện (`frontend/src/pages/cong-khai/SanPham.jsx`): các nút danh mục nay bấm để bật/tắt, chọn được nhiều loại (vd Cà phê + Trà). "Tất cả" = bỏ chọn hết. Dòng kết quả ghi "N sản phẩm trong Cà phê, Trà". Kết hợp được với từ khóa, khoảng giá, còn hàng, giảm giá, sắp xếp, phân trang.
- Địa chỉ trang: `?dm=1,3` (link cũ `?dm=3` và link từ trang chi tiết vẫn đúng).
- API `GET /api/cong-khai/san-pham?ma_danh_muc=1,3` (cũng nhận lặp tham số `ma_danh_muc=1&ma_danh_muc=3`); khớp món thuộc BẤT KỲ loại nào đã chọn. Mã trùng được gộp, tối đa 30 mã; `x`, `1,,2`, `0` -> 400. Code: `cong-khai.schema.js` (`nhieuDanhMuc`), `cong-khai.service.js` (`timSanPham`), `api/cong-khai.api.js`.
- Test: `backend/tests/cong-khai-san-pham-don.test.js` thêm test lọc nhiều loại + 3 ca 400. Đã kiểm: schema (10 ca), `node --check`, `vite build` ok. **Chưa chạy được:** test DB (sandbox không có MySQL) — chạy `cd backend && npm test`.


## Hóa đơn (quản lý): tìm kết hợp AND / OR (yêu cầu đồ án mục 5)
- Màn Hóa đơn thêm ô **"Kết hợp: khớp tất cả (AND) / khớp bất kỳ (OR)"** (cạnh nút Tìm tổng tiền). Áp dụng cho 3 tiêu chí: trạng thái, nhân viên, tổng tiền (> < ≥ ≤). Ví dụ OR: "Đã hủy HOẶC tổng tiền ≥ 100.000". Khoảng thời gian (năm/quý/tháng/tùy chọn) luôn bắt buộc ở cả hai chế độ. Mặc định AND, hành vi cũ không đổi; chỉ 1 tiêu chí thì AND = OR.
- API: `GET /api/hoa-don?...&ket_hop=or|and` (sai -> 400). `tong_hop` và `tong_so_ban_ghi` tính theo cùng bộ lọc. Code: `hoa-don.schema.js` (`ket_hop`), `hoa-don.repository.js` `danhSach` (gom tiêu chí vào 1 cặp ngoặc rồi nối OR/AND, tham số vẫn truyền bằng dấu ?), `pages/hoa-don/index.jsx`.
- Test: `backend/tests/hoa-don-khoang-ngay.test.js` thêm 2 test (OR đúng/AND như cũ/OR không phá phạm vi ngày/tong_hop; ket_hop sai -> 400). Đã kiểm: schema, `node --check`, `vite build`. **Chưa chạy được:** test DB (sandbox không có MySQL) — chạy `cd backend && npm test`.


## Báo cáo: xuất PDF (yêu cầu đồ án mục 7) — cùng luồng và cùng số liệu với Excel
- Nút **Xuất PDF** cạnh "Xuất Excel" (cả ở các tab chung lẫn tab Sản phẩm). Cùng bộ lọc ĐÃ ÁP (khoảng ngày, gom theo, top), cùng 7 bảng như 7 sheet Excel; PDF khổ A4 ngang để in, có số trang, tự lặp tiêu đề cột khi sang trang, font DejaVu Sans (in đủ dấu tiếng Việt).
- API: `GET /api/bao-cao/xuat-pdf?tu_ngay&den_ngay&nhom&top` (admin/quản lý, dùng chung schema `xuatExcel`).
- **Cách đảm bảo số liệu khớp:** (1) `service.gomDuLieuXuat` là MỘT hàm gom dữ liệu cho cả Excel và PDF (cùng truy vấn, cùng bộ lọc); (2) `bao-cao.bang.js` dựng 7 bảng với MỌI giá trị tính sẵn (hạng, trung bình, tỷ lệ, chênh lệch, dòng Tổng) — PDF in thẳng bảng này, Excel lấy bảng này làm tiêu đề/cột/giá trị và làm kết quả đệm (`result`) của các ô công thức; (3) PDF hiển thị số y như định dạng Excel (`#,##0` làm tròn nửa ra xa số 0, `0.0%`). "Trung bình mỗi đơn" ở dòng Tổng = tổng doanh thu / tổng số đơn (không phải trung bình các trung bình).
- File: backend `bao-cao.bang.js` (mới), `bao-cao.pdf.js` (mới), `bao-cao.excel.js` (viết lại dùng bảng chung, công thức giữ nguyên), `bao-cao.service/controller/routes.js`, `assets/fonts/` (DejaVuSans + Bold). Thư viện mới: **pdfkit** (`cd backend && npm install`). Frontend: `api/bao-cao.api.js` `xuatPdf`, `pages/bao-cao/index.jsx`, `SanPhamTop.jsx`.
- Test: `backend/tests/bao-cao-pdf.test.js` (7 test, không cần MySQL: định dạng số, đối chiếu từng ô Excel với bảng PDF, dòng Tổng, PDF hợp lệ/rỗng/nhiều trang, header controller). Đã kiểm: 12/12 (PDF + Excel cũ 5/5), `npm test` frontend 52/52, `vite build` ok; xuất Excel rồi để LibreOffice TỰ TÍNH LẠI mọi công thức (bỏ kết quả đệm): 177/177 ô khớp bảng in PDF; xem trang PDF (tiếng Việt đủ dấu, kẻ bảng, số trang). **Chưa chạy được:** gọi thật qua MySQL/trình duyệt — chạy `cd backend && npm install && npm test`, rồi bấm thử "Xuất PDF" trên máy.


## Báo cáo: thu chi / doanh thu gom theo NĂM (yêu cầu đồ án mục 10)
- Ô "Gom theo" ở tab Doanh thu và tab Chi phí nhập và doanh thu có thêm **Năm** (cạnh Ngày, Tuần, Tháng, Quý). Biểu đồ, bảng, dải số liệu, tiêu đề ("... theo năm") và nhãn ("Năm 2024") đổi theo; năm hiện tại hiển thị mờ + "(chưa hết)" như tháng/quý đang chạy; năm không có dữ liệu = 0; năm lỗ có chênh lệch âm.
- API: `GET /api/bao-cao/doanh-thu` và `/chi-phi-vs-doanh-thu` nhận `nhom=nam` (kỳ `YYYY`, repository đã có sẵn biểu thức gom năm). `nhom=NAM`/`nhom=nguoi` vẫn bị 400. Xuất Excel và PDF dùng chung bảng số liệu nên cũng gom theo năm, nhãn "Năm 2024".
- File: backend `bao-cao.schema.js` (nhomEnum), `bao-cao.bang.js` (nhãn/tên nhóm), `bao-cao.repository.js` (chú thích); frontend `utils/format.js`, `pages/bao-cao/index.jsx`, `DoanhThu.jsx`, `ChiPhiDoanhThu.jsx`.
- Test: `backend/tests/bao-cao.test.js` (nhom=nam có dữ liệu, 400 cho giá trị sai — cần MySQL), `bao-cao-pdf.test.js` (nhãn, tổng, Excel/PDF), `bao-cao-excel.test.js`, `frontend/tests/gom-theo-nam.test.mjs`. Đã kiểm: backend offline 13/13, frontend 55/55, `vite build` ok. **Chưa chạy được:** test DB — chạy `cd backend && npm test`.


## Sửa 2 file test lỗi (kiểm tra trong sandbox, MariaDB 10.11)
- tests/phien-ban.test.js: app.js đã có thêm header Content-Disposition trong exposedHeaders nên regex cũ (mảng chỉ có X-Phien-Ban) không khớp. Đổi regex: chỉ cần X-Phien-Ban nằm trong mảng. Code app.js không đổi.
- tests/bao-cao.test.js: 2 test BC-02b (theo quý/năm 2031) lệch số vì 2 test đứng trước để lại hóa đơn trong quý 2/2031: "KH-05 top giới hạn..." (12 hóa đơn ở ngay(50) = 2031-04-22, 78 ly, 1.950.000đ) và "BC-02 đồng hạng số lượng" (ngay(60) = 2031-05-02, sản phẩm A 2 ly). Mỗi test giờ tự xóa hóa đơn tạm (xoaSnapshot + ChiTietHoaDon + HoaDon) ngay sau khi kiểm tra xong, trong khối finally. Code nghiệp vụ không đổi.
- Kết quả sau sửa (CSDL nạp sạch bằng npm run db:init): bao-cao 26/26 (chạy 2 lần liên tiếp đều qua), phien-ban 7/7; khuyen-mai, khuyen-mai-ap-dung, uu-dai-hoa-don, hoa-don-thanh-toan, khach-hang, bao-cao-* vẫn qua; không còn dữ liệu TEST_ hay hóa đơn năm 2031 sót lại.
- Còn tồn tại (chưa sửa, ngoài phạm vi): hoa-don-online.test.js bị treo vì bước dọn dữ liệu không xóa bảng HoaDonDaThanhToan (vướng khóa ngoại); san-pham.test.js và cong-khai-san-pham-don.test.js lỗi khi chạy sau test khác do dữ liệu TEST_ còn sót, nhưng qua khi chạy trên CSDL sạch.
- Lưu ý: các file test dùng chung một CSDL, nên chạy từng file sau db:init thay vì chạy cả bộ cùng lúc.

## Sửa tiếp 3 test còn lại (hoa-don-online, san-pham, cong-khai-san-pham-don) – gồm 1 lỗi CODE thật
- LỖI CODE: backend/src/modules/hoa-don/hoa-don.service.js. `themDong`, `suaDong`, `xoaDong` nhận `nguoiDung` nhưng gọi `trongOrder(ma, fn)` mà KHÔNG truyền `nguoiDung`, nên chốt "đơn online đã có người nhận thì chỉ người đó được xử lý" (409 ORDER_DO_NGUOI_KHAC_PHU_TRACH) không chạy cho 3 thao tác này: quản lý/admin vẫn thêm/sửa/xóa món được vào đơn của nhân viên khác. Sửa: đổi `});` cuối 3 hàm thành `}, nguoiDung);` (giống `doiTrangThai`). Ghi chú cũ ở mục "Sửa tiếp (đã nhận thì CHỈ người nhận...)" nói test này chưa chạy được vì không có MySQL; giờ đã chạy và qua.
- tests/hoa-don-online.test.js: `donDep` không xóa dòng trong HoaDonDaThanhToan (bảng chỉ-thêm, FK tới HoaDon) nên hook dọn lỗi, `pool.end()` không được gọi và tiến trình test treo. Sửa: gom mã hóa đơn của file (khách TEST_ON_* hoặc món TEST_ON_SP), gọi `xoaSnapshot` rồi mới xóa ChiTietHoaDon/HoaDon; `after` dùng try/finally để luôn đóng pool.
- san-pham.test.js và cong-khai-san-pham-don.test.js: không sửa gì; lỗi trước đó chỉ do TEST_ON_SP còn sót từ hoa-don-online. Hết sót thì qua.
- Kết quả: nạp CSDL sạch bằng npm run db:init, chạy lần lượt cả 34 file tests/*.test.js (mỗi file một lệnh `node --test <file>`) đều qua, không file nào lỗi hay treo; sau đó không còn khách/sản phẩm TEST_ hay hóa đơn năm 2031 trong CSDL.
- Cập nhật mục "Còn tồn tại" ở trên: không còn test lỗi đã biết. Vẫn nên chạy từng file thay vì cả bộ cùng lúc (các file dùng chung một CSDL).


## Chia 2 chế độ nạp CSDL + dữ liệu demo (du-lieu-bo-sung.sql bản mới)
- `npm run db:init` (cd backend): XÓA và dựng lại, nạp schema.sql + seed.sql + du-lieu-bo-sung.sql = DỮ LIỆU DEMO đầy đủ (30 sản phẩm/10 danh mục, 10 nhân viên + 10 tài khoản, 15 khách, 10 nhà cung cấp, 28 nguyên liệu, 10 khuyến mãi SP, 10 khuyến mãi hóa đơn, 10 voucher, 10 phiếu nhập, 28 hóa đơn lịch sử có snapshot).
- `npm run db:test`: XÓA và dựng lại, chỉ schema.sql + seed.sql (8 sản phẩm...). Dùng trước `npm test`: các file trong backend/tests giả định đúng bộ dữ liệu này (đã thử: 6 file lỗi nếu chạy sau db:init vì tổng tiền/số món/tài khoản nghiviec khác). Cả hai lệnh đều xóa toàn bộ dữ liệu cũ.
- scripts/db-init.js: tham số `--chi-mau` (schema+seed), `--schema-only`, mặc định = đủ demo. package.json thêm script `db:test`. Sửa cach_chay.md (hai lệnh, bảng tài khoản demo, mục Kiểm thử) và comment đầu các file test (`db:init` -> `db:test`).
- database/du-lieu-bo-sung.sql: thay bằng bản người dùng gửi (có danh mục Topping, đổi CRLF -> LF), kèm sửa: (1) điền khuyến mãi cho 14 dòng hóa đơn trước đó để NULL dù sản phẩm thuộc khuyến mãi đang chạy (Nước cam/ép ổi/dưa hấu -> "Giảm 4.000đ nước ép"; Matcha/Chocolate đá xay -> "Giảm 15% nhóm đá xay"; Sinh tố bơ -> "Giảm 5% sinh tố"), snapshot ChiTietHoaDonKhuyenMai tự sinh theo; (2) thêm công thức cho 2 topping (Trân châu trắng: Trân châu 30g; Kem cheese: Phô mai kem 25g + Kem tươi 20ml); (3) ghi chú đầu file nói rõ mật khẩu cả 7 tài khoản mới và cách dùng 2 chế độ.
- Kiểm tra: chạy lại file demo lần 2 số dòng/tồn kho không đổi; bộ kiểm tra SQL 16 mục đều 0 lỗi (riêng mục 9 còn 2 = Bánh tiramisu, Croissant của seed chưa có công thức, giữ nguyên); sau db:test cả 34 file test đều qua.
- Lưu ý còn lại: (1) 2 dòng "Trà đào cam sả" (đơn 3 và 18) chỉ áp "Giảm 5.000đ trà trái cây", không áp thêm khuyến mãi mẫu "Khuyến mãi đã hết hạn" (hết hạn đúng lúc nạp); (2) hai hóa đơn "hôm nay" (08:15, 09:40) sẽ có giờ ở tương lai nếu nạp trước giờ đó.


## Phân trang mục "Thực đơn" ở trang chủ khách (/)
- Vấn đề: trang chủ (frontend/src/pages/cong-khai/DatHang.jsx) vẽ toàn bộ món của nhóm/từ khóa đang chọn nên menu càng nhiều món thì trang càng dài (trang /san-pham đã có phân trang từ trước).
- Sửa DatHang.jsx: hằng MOI_TRANG_MENU = 8 (lưới 4 cột x 2 hàng trên máy tính, 2 cột x 4 hàng trên điện thoại); menu đã tải đủ nên cắt ở trình duyệt (danhSachTrang). Dùng lại component PhanTrang trong chung.jsx (giống trang Sản phẩm). Đổi nhóm hoặc gõ tìm kiếm thì về trang 1; trang vượt quá số trang thì lùi về trang cuối; đổi trang thì cuộn về đầu mục Thực đơn; nếu chỉ có 1 trang thì không hiện thanh phân trang. Hiệu ứng hiện dần (bw-reveal) chạy lại cho các món ở trang mới (đổi deps của IntersectionObserver sang danhSachTrang). Mục "Sản phẩm nổi bật" ở đầu trang không đổi (đã giới hạn 15 món).
- Sửa khach-trang.css: luật `.kt-pt button:hover` (chữ vàng) đè lên `.is-on` (chữ nâu trên nền vàng) khiến số trang đang chọn bị mất chữ khi chuột còn đang trỏ vào; đổi thành `:hover:not(:disabled):not(.is-on)`. Lỗi có sẵn, cũng ảnh hưởng trang Sản phẩm.
- Kiểm tra: build vite thành công; frontend `node --test` 55/55; Playwright trên dữ liệu demo (29 món còn bán -> 4 trang: 8+8+8+5) cả 1366px và 390px đều qua 20/20 bước: trang 1 = 8 món, sang trang 2 khác trang 1, trang cuối 5 món và khóa nút Sau, chọn nhóm "Trà trái cây" (4 món) thì mất phân trang, về "Tất cả" về trang 1, tìm "matcha" vẫn lọc trên toàn menu, không lỗi JS.
- Muốn đổi số món mỗi trang: sửa MOI_TRANG_MENU ở đầu DatHang.jsx.

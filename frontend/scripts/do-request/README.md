# Bộ đo request /api (phục vụ tối ưu tái sử dụng dữ liệu)

Đếm số request mà giao diện gửi đi trong các kịch bản dùng thực tế, **không cần backend/MySQL** (backend giả trong `du-lieu-gia.mjs`).
Mỗi request chạm DB = 1 lần backend chạy SQL. Dùng để so sánh trước/sau mỗi bước tối ưu.

```
frontend/scripts/do-request/
├── chay.sh            # build + vite preview (4173) + chạy đo + tắt preview
├── dem-request.mjs    # kịch bản + bộ đếm + báo cáo + so với baseline
├── kiem-tra-cache-ca.mjs          # tích hợp Bước 1: danh sách ca (tươi / hết hạn / ghi xong / đăng xuất)
├── kiem-tra-cache-du-lieu-chung.mjs # tích hợp Bước 2: nguyên liệu, NCC, danh mục, menu, sản phẩm, tồn kho + vô hiệu hóa theo nhãn
├── kiem-tra-tim-kiem-cuc-bo.mjs   # tích hợp Bước 3: tìm/phân trang cục bộ = 0 request, kết quả == máy chủ giả, bảng 600 dòng quay về máy chủ
├── kiem-tra-dong-bo.mjs           # tích hợp Bước 5: người khác ghi -> cập nhật ngay; tự ghi không tải đôi; gia hạn cache (đồng hồ giả); backend cũ
├── kiem-tra-danh-sach-con-lai.mjs # tích hợp Bước 4: hóa đơn, phiếu nhập, khuyến mãi, lịch tuần, khách hàng (cache theo bộ lọc, chi tiết, ghi làm cũ) + trang Báo cáo
├── du-lieu-gia.mjs    # backend giả (lọc, phân trang, tìm không dấu như MySQL)
├── ket-qua/           # baseline.json, sau-buoc-N.json
└── README.md
```

Chạy (từ thư mục `frontend/`; cần playwright + chromium, `require('playwright')` phải tìm thấy được):

```bash
bash scripts/do-request/chay.sh baseline        # đo trước khi tối ưu (đã chạy, kết quả lưu sẵn)
bash scripts/do-request/chay.sh sau-buoc-1      # sau mỗi bước: tự in bảng so với baseline
bash scripts/do-request/chay.sh kiem-tra        # chạy cả 5 bài kiểm tra tích hợp trên trình duyệt
npm test                                        # unit test lõi cache (api/cache.js), không cần trình duyệt
```

Kịch bản: `chuyen-tab-kho`, `vao-lai-trang`, `go-roi-xoa-tim`, `go-tang-dan`, `dung-chung-nhan-su`.
Lần tải trang đầu của mỗi kịch bản không được tính (ai cũng phải tải lần đầu); chỉ đếm các thao tác sau đó.

Quy ước số liệu
- **chạm DB**: request GET/ghi xuống backend rồi MySQL.
- **không chạm DB**: `/he-thong/trang-an` (backend đọc file `config/trang-an.json`; frontend cố ý hỏi lại mỗi lần đổi trang để ẩn/hiện trang kịp thời) và `/auth/toi`.
- **lặp**: request có cùng (phương thức + đường dẫn + tham số) đã gửi trước đó trong cùng kịch bản. Đây là cận dưới của phần tiết kiệm được.

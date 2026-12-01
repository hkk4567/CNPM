-- =====================================================================
-- schema.sql – CSDL cafe_management (MySQL/MariaDB, XAMPP)
-- Nguồn: docs/cafe_erd.mmd. Chạy: import file này TRƯỚC seed.sql.
-- CẢNH BÁO: các lệnh DROP TABLE bên dưới xóa sạch dữ liệu cũ (chỉ dùng khi dev).
-- =====================================================================
CREATE DATABASE IF NOT EXISTS cafe_management
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cafe_management;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS HoaDonDaThanhToan, ChiTietHoaDonKhuyenMai, ChiTietNhap, PhieuNhap, CongThuc, NguyenLieu, NhaCungCap,
  PhanCong, TaiKhoan, NhanVien, CaLamViec, ChiTietHoaDon, HoaDon,
  KhuyenMaiSanPham, KhuyenMai, KhuyenMaiHoaDon, Voucher, KhachHang, SanPham, DanhMuc;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------- BÁN HÀNG ----------
CREATE TABLE DanhMuc (
  ma_danh_muc   INT AUTO_INCREMENT PRIMARY KEY,
  ten_danh_muc  VARCHAR(100) NOT NULL,
  UNIQUE KEY uq_danhmuc_ten (ten_danh_muc)
) ENGINE=InnoDB;

CREATE TABLE SanPham (
  ma_san_pham   INT AUTO_INCREMENT PRIMARY KEY,
  ma_danh_muc   INT NOT NULL,
  ten_san_pham  VARCHAR(150) NOT NULL,
  gia_ban       DECIMAL(12,2) NOT NULL,
  trang_thai    ENUM('con_ban','ngung_ban') NOT NULL DEFAULT 'con_ban',
  hinh_anh      VARCHAR(100) NULL,                           -- chỉ TÊN FILE ảnh (backend/uploads/san-pham/); NULL = chưa có ảnh
  mo_ta         VARCHAR(500) NULL,                           -- mô tả ngắn hiển thị ở trang khách; NULL = chưa có mô tả
  CONSTRAINT ck_sanpham_gia CHECK (gia_ban >= 0),
  KEY idx_sanpham_danhmuc (ma_danh_muc),
  CONSTRAINT fk_sanpham_danhmuc FOREIGN KEY (ma_danh_muc) REFERENCES DanhMuc(ma_danh_muc)
) ENGINE=InnoDB;

-- ---------- KHÁCH HÀNG ----------
CREATE TABLE KhachHang (
  ma_khach_hang  INT AUTO_INCREMENT PRIMARY KEY,
  ten_khach_hang VARCHAR(100) NOT NULL,
  so_dien_thoai  VARCHAR(15)  NOT NULL,
  diem_tich_luy  INT NOT NULL DEFAULT 0,
  mat_khau_hash  VARCHAR(100) NULL,                          -- bcrypt; NULL = khách tạo tại quầy, chưa có tài khoản đặt hàng online
  CONSTRAINT ck_khachhang_diem CHECK (diem_tich_luy >= 0),
  UNIQUE KEY uq_khachhang_sdt (so_dien_thoai)
) ENGINE=InnoDB;

-- ---------- NHÂN SỰ ----------
CREATE TABLE CaLamViec (
  ma_ca              INT AUTO_INCREMENT PRIMARY KEY,
  ten_ca             VARCHAR(50) NOT NULL,
  thoi_gian_bat_dau  TIME NOT NULL,
  thoi_gian_ket_thuc TIME NOT NULL
) ENGINE=InnoDB;

CREATE TABLE NhanVien (
  ma_nhan_vien   INT AUTO_INCREMENT PRIMARY KEY,
  ho_ten         VARCHAR(100) NOT NULL,
  chuc_vu        VARCHAR(50)  NOT NULL,
  so_dien_thoai  VARCHAR(15),
  trang_thai     ENUM('dang_lam','nghi_viec') NOT NULL DEFAULT 'dang_lam'
) ENGINE=InnoDB;

CREATE TABLE TaiKhoan (
  ma_tai_khoan    INT AUTO_INCREMENT PRIMARY KEY,
  ma_nhan_vien    INT NOT NULL,
  ten_dang_nhap   VARCHAR(50)  NOT NULL,
  mat_khau_hash   VARCHAR(255) NOT NULL,
  quyen_truy_cap  ENUM('admin','quan_ly','nhan_vien') NOT NULL,
  UNIQUE KEY uq_taikhoan_tendangnhap (ten_dang_nhap),
  UNIQUE KEY uq_taikhoan_nhanvien (ma_nhan_vien),            -- quan hệ 1-1 (||--o|)
  CONSTRAINT fk_taikhoan_nhanvien FOREIGN KEY (ma_nhan_vien) REFERENCES NhanVien(ma_nhan_vien)
) ENGINE=InnoDB;

CREATE TABLE PhanCong (
  ma_nhan_vien INT  NOT NULL,
  ma_ca        INT  NOT NULL,
  ngay_lam     DATE NOT NULL,
  PRIMARY KEY (ma_nhan_vien, ma_ca, ngay_lam),               -- chặn xếp trùng (NS-05)
  KEY idx_phancong_ca (ma_ca),
  CONSTRAINT fk_phancong_nhanvien FOREIGN KEY (ma_nhan_vien) REFERENCES NhanVien(ma_nhan_vien),
  CONSTRAINT fk_phancong_ca       FOREIGN KEY (ma_ca)        REFERENCES CaLamViec(ma_ca)
) ENGINE=InnoDB;

-- ---------- ƯU ĐÃI CẤP HÓA ĐƠN ----------
-- Hai loại giảm trên CẢ ĐƠN (khác KhuyenMai = giảm theo sản phẩm). Thứ tự tính khi thanh toán: giảm theo sản phẩm -> khuyến mãi hóa đơn
-- (tự động, chọn một khuyến mãi lợi nhất) -> voucher (nhân viên nhập mã) tính trên số còn lại. Luôn làm tròn xuống đồng, tổng giảm không vượt tiền hàng.
CREATE TABLE KhuyenMaiHoaDon (
  ma_km_hoa_don   INT AUTO_INCREMENT PRIMARY KEY,
  ten_khuyen_mai  VARCHAR(150) NOT NULL,
  loai_giam       ENUM('phan_tram','so_tien') NOT NULL,
  gia_tri_giam    DECIMAL(12,2) NOT NULL,
  don_toi_thieu   DECIMAL(12,2) NOT NULL DEFAULT 0,          -- chỉ áp khi tiền hàng (sau giảm theo sản phẩm) >= mức này
  giam_toi_da     DECIMAL(12,2) NULL,                        -- trần số tiền giảm (NULL = không giới hạn)
  ngay_bat_dau    DATETIME NOT NULL,
  ngay_ket_thuc   DATETIME NOT NULL,
  CONSTRAINT ck_kmhd_gia_tri CHECK (gia_tri_giam > 0),
  CONSTRAINT ck_kmhd_phan_tram CHECK (loai_giam <> 'phan_tram' OR gia_tri_giam <= 100),
  CONSTRAINT ck_kmhd_toi_thieu CHECK (don_toi_thieu >= 0),
  CONSTRAINT ck_kmhd_toi_da CHECK (giam_toi_da IS NULL OR giam_toi_da > 0),
  CONSTRAINT ck_kmhd_ngay CHECK (ngay_bat_dau < ngay_ket_thuc)
) ENGINE=InnoDB;

CREATE TABLE Voucher (
  ma_voucher      INT AUTO_INCREMENT PRIMARY KEY,
  ma_code         VARCHAR(30) NOT NULL,                      -- mã nhân viên nhập, lưu IN HOA, duy nhất
  ten_voucher     VARCHAR(150) NOT NULL,
  loai_giam       ENUM('phan_tram','so_tien') NOT NULL,
  gia_tri_giam    DECIMAL(12,2) NOT NULL,
  don_toi_thieu   DECIMAL(12,2) NOT NULL DEFAULT 0,
  giam_toi_da     DECIMAL(12,2) NULL,
  ngay_bat_dau    DATETIME NOT NULL,
  ngay_ket_thuc   DATETIME NOT NULL,
  so_luot_toi_da   INT NULL,                                 -- tổng số lượt (hóa đơn đã thanh toán) tối đa của voucher; NULL = không giới hạn
  moi_khach_toi_da INT NULL,                                 -- mỗi khách thành viên dùng tối đa bao nhiêu lần; NULL = không giới hạn (khi có giá trị, order phải gắn khách)
  chu_ky_ngay      INT NULL,                                 -- khoảng thời gian tính giới hạn theo khách: N ngày gần nhất; NULL = cả thời gian hiệu lực của voucher
  UNIQUE KEY uq_voucher_code (ma_code),
  CONSTRAINT ck_vc_luot CHECK (so_luot_toi_da IS NULL OR so_luot_toi_da > 0),
  CONSTRAINT ck_vc_moi_khach CHECK (moi_khach_toi_da IS NULL OR moi_khach_toi_da > 0),
  CONSTRAINT ck_vc_chu_ky CHECK (chu_ky_ngay IS NULL OR (chu_ky_ngay > 0 AND moi_khach_toi_da IS NOT NULL)),
  CONSTRAINT ck_vc_gia_tri CHECK (gia_tri_giam > 0),
  CONSTRAINT ck_vc_phan_tram CHECK (loai_giam <> 'phan_tram' OR gia_tri_giam <= 100),
  CONSTRAINT ck_vc_toi_thieu CHECK (don_toi_thieu >= 0),
  CONSTRAINT ck_vc_toi_da CHECK (giam_toi_da IS NULL OR giam_toi_da > 0),
  CONSTRAINT ck_vc_ngay CHECK (ngay_bat_dau < ngay_ket_thuc)
) ENGINE=InnoDB;

-- ---------- HÓA ĐƠN ----------
CREATE TABLE HoaDon (
  ma_hoa_don              INT AUTO_INCREMENT PRIMARY KEY,
  ma_khach_hang           INT NULL,                          -- NULL = khách vãng lai
  ma_nhan_vien            INT NOT NULL,                      -- nhân viên nhập order
  so_thu_tu               INT NOT NULL,                      -- reset mỗi ngày (xử lý ở service)
  thoi_gian_tao           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  trang_thai              ENUM('dang_pha_che','da_phuc_vu','da_thanh_toan','huy')
                          NOT NULL DEFAULT 'dang_pha_che',
  phuong_thuc_thanh_toan  ENUM('tien_mat','chuyen_khoan','vi') NULL,
  tong_tien               DECIMAL(12,2) NOT NULL DEFAULT 0,
  ma_voucher              INT NULL,                          -- voucher nhân viên đã nhập cho order đang mở (kiểm tra lại lúc thanh toán)
  nguon                   ENUM('quay','online') NOT NULL DEFAULT 'quay', -- online = khách tự đặt trên web (phải đăng nhập)
  ma_nhan_vien_phuc_vu    INT NULL,                          -- nhân viên bấm "Phục vụ đơn này" (đơn online)
  thoi_gian_phuc_vu       DATETIME NULL,
  CONSTRAINT ck_hoadon_tong CHECK (tong_tien >= 0),
  KEY idx_hoadon_khachhang (ma_khach_hang),
  KEY idx_hoadon_nhanvien  (ma_nhan_vien),
  KEY idx_hoadon_thoigian  (thoi_gian_tao),                  -- báo cáo theo ngày, danh sách order hôm nay
  KEY idx_hoadon_trangthai (trang_thai),
  KEY idx_hoadon_nguon     (nguon, trang_thai),             -- danh sách order online đang chờ
  CONSTRAINT fk_hoadon_khachhang FOREIGN KEY (ma_khach_hang) REFERENCES KhachHang(ma_khach_hang),
  CONSTRAINT fk_hoadon_nhanvien  FOREIGN KEY (ma_nhan_vien)  REFERENCES NhanVien(ma_nhan_vien),
  CONSTRAINT fk_hoadon_voucher   FOREIGN KEY (ma_voucher)    REFERENCES Voucher(ma_voucher),
  CONSTRAINT fk_hoadon_nv_phucvu FOREIGN KEY (ma_nhan_vien_phuc_vu) REFERENCES NhanVien(ma_nhan_vien)
) ENGINE=InnoDB;

-- ---------- KHUYẾN MÃI ----------
CREATE TABLE KhuyenMai (
  ma_khuyen_mai   INT AUTO_INCREMENT PRIMARY KEY,
  ten_khuyen_mai  VARCHAR(150) NOT NULL,
  loai_giam       ENUM('phan_tram','so_tien') NOT NULL,
  gia_tri_giam    DECIMAL(12,2) NOT NULL,
  ngay_bat_dau    DATETIME NOT NULL,
  ngay_ket_thuc   DATETIME NOT NULL,
  CONSTRAINT ck_km_gia_tri CHECK (gia_tri_giam > 0),
  CONSTRAINT ck_km_phan_tram CHECK (loai_giam <> 'phan_tram' OR gia_tri_giam <= 100),
  CONSTRAINT ck_km_ngay CHECK (ngay_bat_dau < ngay_ket_thuc)
) ENGINE=InnoDB;

CREATE TABLE KhuyenMaiSanPham (
  ma_khuyen_mai INT NOT NULL,
  ma_san_pham   INT NOT NULL,
  PRIMARY KEY (ma_khuyen_mai, ma_san_pham),
  KEY idx_kmsp_sanpham (ma_san_pham),
  CONSTRAINT fk_kmsp_khuyenmai FOREIGN KEY (ma_khuyen_mai) REFERENCES KhuyenMai(ma_khuyen_mai) ON DELETE CASCADE,
  CONSTRAINT fk_kmsp_sanpham   FOREIGN KEY (ma_san_pham)   REFERENCES SanPham(ma_san_pham)
) ENGINE=InnoDB;

CREATE TABLE ChiTietHoaDon (
  ma_chi_tiet    INT AUTO_INCREMENT PRIMARY KEY,
  ma_hoa_don     INT NOT NULL,
  ma_san_pham    INT NOT NULL,
  so_luong       INT NOT NULL,
  don_gia        DECIMAL(12,2) NOT NULL,                     -- snapshot giá lúc bán
  giam_gia       DECIMAL(12,2) NOT NULL DEFAULT 0,           -- snapshot TỔNG số tiền đã giảm của dòng = so_luong * tổng mức giảm mỗi ly (chi tiết từng mã: ChiTietHoaDonKhuyenMai)
  giam_gia_hd    DECIMAL(12,2) NOT NULL DEFAULT 0,           -- phần giảm cấp HÓA ĐƠN (khuyến mãi hóa đơn + voucher) phân bổ theo tỷ lệ vào dòng này lúc thanh toán; để báo cáo theo sản phẩm/danh mục vẫn khớp doanh thu
  ghi_chu        VARCHAR(255) NULL,
  CONSTRAINT ck_cthd_soluong CHECK (so_luong >= 1),
  CONSTRAINT ck_cthd_gia CHECK (don_gia >= 0 AND giam_gia >= 0 AND giam_gia_hd >= 0),
  KEY idx_cthd_hoadon   (ma_hoa_don),
  KEY idx_cthd_sanpham  (ma_san_pham),
  CONSTRAINT fk_cthd_hoadon    FOREIGN KEY (ma_hoa_don)    REFERENCES HoaDon(ma_hoa_don),
  CONSTRAINT fk_cthd_sanpham   FOREIGN KEY (ma_san_pham)   REFERENCES SanPham(ma_san_pham)
) ENGINE=InnoDB;

-- Một sản phẩm có thể áp NHIỀU mã khuyến mãi cùng lúc (cộng dồn trên giá gốc). Mỗi dòng bảng này = một mã được áp cho một dòng hóa đơn,
-- lưu MỨC GIẢM TRÊN MỖI LY (snapshot lúc gọi món). Tổng giảm của mã trên dòng = muc_giam_moi_ly * ChiTietHoaDon.so_luong;
-- lượt sử dụng của mã = SUM(ChiTietHoaDon.so_luong) (đếm theo ly). Xóa dòng hóa đơn thì xóa theo; mã đã được dùng thì không xóa được (KM-03).
CREATE TABLE ChiTietHoaDonKhuyenMai (
  ma_chi_tiet      INT NOT NULL,
  ma_khuyen_mai    INT NOT NULL,
  muc_giam_moi_ly  DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (ma_chi_tiet, ma_khuyen_mai),
  KEY idx_cthdkm_khuyenmai (ma_khuyen_mai),
  CONSTRAINT ck_cthdkm_muc CHECK (muc_giam_moi_ly > 0),
  CONSTRAINT fk_cthdkm_chitiet  FOREIGN KEY (ma_chi_tiet)   REFERENCES ChiTietHoaDon(ma_chi_tiet) ON DELETE CASCADE,
  CONSTRAINT fk_cthdkm_khuyenmai FOREIGN KEY (ma_khuyen_mai) REFERENCES KhuyenMai(ma_khuyen_mai)
) ENGINE=InnoDB;

-- ---------- KHO & NHẬP HÀNG ----------
CREATE TABLE NhaCungCap (
  ma_ncc         INT AUTO_INCREMENT PRIMARY KEY,
  ten_ncc        VARCHAR(150) NOT NULL,
  so_dien_thoai  VARCHAR(15),
  dia_chi        VARCHAR(255)
) ENGINE=InnoDB;

CREATE TABLE NguyenLieu (
  ma_nguyen_lieu     INT AUTO_INCREMENT PRIMARY KEY,
  ten_nguyen_lieu    VARCHAR(100) NOT NULL,
  don_vi_tinh        VARCHAR(20)  NOT NULL,
  so_luong_ton       DECIMAL(14,3) NOT NULL DEFAULT 0,       -- KHÔNG được âm (ck_nl_ton): chốt chặn cuối của quy tắc "không đủ nguyên liệu"
  muc_ton_toi_thieu  DECIMAL(14,3) NOT NULL DEFAULT 0,
  CONSTRAINT ck_nl_ton CHECK (so_luong_ton >= 0),
  CONSTRAINT ck_nl_mintoi CHECK (muc_ton_toi_thieu >= 0),
  UNIQUE KEY uq_nguyenlieu_ten (ten_nguyen_lieu)
) ENGINE=InnoDB;

CREATE TABLE CongThuc (
  ma_san_pham     INT NOT NULL,
  ma_nguyen_lieu  INT NOT NULL,
  dinh_luong      DECIMAL(14,3) NOT NULL,                    -- cho 1 đơn vị sản phẩm
  PRIMARY KEY (ma_san_pham, ma_nguyen_lieu),
  KEY idx_congthuc_nguyenlieu (ma_nguyen_lieu),
  CONSTRAINT ck_congthuc_dl CHECK (dinh_luong > 0),
  CONSTRAINT fk_congthuc_sanpham    FOREIGN KEY (ma_san_pham)    REFERENCES SanPham(ma_san_pham),
  CONSTRAINT fk_congthuc_nguyenlieu FOREIGN KEY (ma_nguyen_lieu) REFERENCES NguyenLieu(ma_nguyen_lieu)
) ENGINE=InnoDB;

CREATE TABLE PhieuNhap (
  ma_phieu_nhap   INT AUTO_INCREMENT PRIMARY KEY,
  ma_ncc          INT NOT NULL,
  ma_nhan_vien    INT NOT NULL,
  ngay_nhap       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  tong_tien_nhap  DECIMAL(14,2) NOT NULL DEFAULT 0,
  CONSTRAINT ck_phieunhap_tong CHECK (tong_tien_nhap >= 0),
  KEY idx_phieunhap_ncc (ma_ncc),
  KEY idx_phieunhap_nhanvien (ma_nhan_vien),
  KEY idx_phieunhap_ngay (ngay_nhap),
  CONSTRAINT fk_phieunhap_ncc      FOREIGN KEY (ma_ncc)       REFERENCES NhaCungCap(ma_ncc),
  CONSTRAINT fk_phieunhap_nhanvien FOREIGN KEY (ma_nhan_vien) REFERENCES NhanVien(ma_nhan_vien)
) ENGINE=InnoDB;

CREATE TABLE ChiTietNhap (
  ma_phieu_nhap   INT NOT NULL,
  ma_nguyen_lieu  INT NOT NULL,
  so_luong_nhap   DECIMAL(14,3) NOT NULL,
  don_gia_nhap    DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (ma_phieu_nhap, ma_nguyen_lieu),
  KEY idx_ctn_nguyenlieu (ma_nguyen_lieu),
  CONSTRAINT ck_ctn_sl CHECK (so_luong_nhap > 0),
  CONSTRAINT ck_ctn_gia CHECK (don_gia_nhap >= 0),
  CONSTRAINT fk_ctn_phieunhap  FOREIGN KEY (ma_phieu_nhap)  REFERENCES PhieuNhap(ma_phieu_nhap),
  CONSTRAINT fk_ctn_nguyenlieu FOREIGN KEY (ma_nguyen_lieu) REFERENCES NguyenLieu(ma_nguyen_lieu)
) ENGINE=InnoDB;
-- =================================================================
-- BẢNG LƯU TRỮ HÓA ĐƠN ĐÃ THANH TOÁN (READ-ONLY)
-- =================================================================
CREATE TABLE HoaDonDaThanhToan (
    ma_hoa_don INT PRIMARY KEY,
    ma_khach_hang INT,
    ma_nhan_vien INT,
    so_thu_tu INT,
    thoi_gian_tao DATETIME,
    thoi_gian_thanh_toan DATETIME DEFAULT CURRENT_TIMESTAMP,
    phuong_thuc_thanh_toan VARCHAR(50) NOT NULL,
    tong_tien_hang DECIMAL(12,2) NOT NULL,
    tong_giam_gia DECIMAL(12,2) DEFAULT 0,                 -- giảm theo SẢN PHẨM
    giam_gia_hoa_don DECIMAL(12,2) NOT NULL DEFAULT 0,     -- giảm do khuyến mãi hóa đơn (tự động)
    giam_gia_voucher DECIMAL(12,2) NOT NULL DEFAULT 0,     -- giảm do voucher
    ma_km_hoa_don INT NULL,
    ma_voucher INT NULL,
    tong_tien DECIMAL(12,2) NOT NULL,                      -- = tong_tien_hang - tong_giam_gia - giam_gia_hoa_don - giam_gia_voucher
    diem_cong INT DEFAULT 0,
    FOREIGN KEY (ma_km_hoa_don) REFERENCES KhuyenMaiHoaDon(ma_km_hoa_don),
    FOREIGN KEY (ma_voucher) REFERENCES Voucher(ma_voucher),
    FOREIGN KEY (ma_hoa_don) REFERENCES HoaDon(ma_hoa_don),
    FOREIGN KEY (ma_khach_hang) REFERENCES KhachHang(ma_khach_hang),
    FOREIGN KEY (ma_nhan_vien) REFERENCES NhanVien(ma_nhan_vien)
);

-- =================================================================
-- TRIGGER CHẶN UPDATE CHO BẢNG HOADONDATHANHTOAN (MariaDB/MySQL)
-- =================================================================
CREATE TRIGGER trg_readonly_hoadondathanhtoan_update
BEFORE UPDATE ON HoaDonDaThanhToan
FOR EACH ROW
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LỖI: Bảng HoaDonDaThanhToan chỉ được phép thêm mới, tuyệt đối không được sửa hay xóa!';

-- =================================================================
-- TRIGGER CHẶN DELETE CHO BẢNG HOADONDATHANHTOAN (MariaDB/MySQL)
-- =================================================================
CREATE TRIGGER trg_readonly_hoadondathanhtoan_delete
BEFORE DELETE ON HoaDonDaThanhToan
FOR EACH ROW
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'LỖI: Bảng HoaDonDaThanhToan chỉ được phép thêm mới, tuyệt đối không được sửa hay xóa!';

-- =================================================================
-- MIGRATION: NẠP NGƯỢC DỮ LIỆU CŨ TỪ BẢNG HOADON (NẾU CÓ)
-- =================================================================
INSERT IGNORE INTO HoaDonDaThanhToan (
    ma_hoa_don, ma_khach_hang, ma_nhan_vien, so_thu_tu, 
    thoi_gian_tao, thoi_gian_thanh_toan, phuong_thuc_thanh_toan, 
    tong_tien_hang, tong_giam_gia, tong_tien, diem_cong
)
SELECT 
    h.ma_hoa_don, h.ma_khach_hang, h.ma_nhan_vien, h.so_thu_tu, 
    h.thoi_gian_tao, 
    h.thoi_gian_tao AS thoi_gian_thanh_toan, 
    COALESCE(h.phuong_thuc_thanh_toan, 'tien_mat') AS phuong_thuc_thanh_toan, 
    COALESCE(c.tien_hang, h.tong_tien) AS tong_tien_hang, 
    COALESCE(c.giam_gia, 0) AS tong_giam_gia, 
    h.tong_tien, 
    0 AS diem_cong 
FROM HoaDon h
LEFT JOIN (
    SELECT ma_hoa_don, 
           SUM(so_luong * don_gia) AS tien_hang, 
           SUM(giam_gia) AS giam_gia 
    FROM ChiTietHoaDon 
    GROUP BY ma_hoa_don
) c ON h.ma_hoa_don = c.ma_hoa_don
WHERE h.trang_thai = 'da_thanh_toan';
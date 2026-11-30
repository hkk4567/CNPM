// uu-dai-hoa-don – schema kiểm tra đầu vào (zod) cho HAI loại ưu đãi cấp hóa đơn: khuyến mãi hóa đơn (tự động) và voucher (nhập mã).
const { z } = require('zod');

const so = (ten, kieu = 'nguyên dương') => ({ error: `${ten} phải là số ${kieu}` });
const ma = z.object({ ma: z.coerce.number(so('mã')).int(so('mã')).positive(so('mã')) });

// Cùng định dạng ngày giờ với schema khuyến mãi theo sản phẩm (giờ máy chủ nếu không có múi giờ)
const thoiDiem = ten => z.string({ error: `${ten} phải là chuỗi ngày giờ` }).trim()
  .regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/, `${ten} phải có dạng YYYY-MM-DDTHH:mm[:ss] (có thể kèm múi giờ)`)
  .transform(s => new Date(s.replace(' ', 'T')))
  .refine(d => !Number.isNaN(d.getTime()), `${ten} không hợp lệ`);

const tien = (ten, toiDa = 1_000_000_000) => z.number({ error: `${ten} phải là số` }).min(0, `${ten} không được âm`).max(toiDa, `${ten} quá lớn`);

const truongChung = {
  loai_giam: z.enum(['phan_tram', 'so_tien'], { error: 'loai_giam phải là phan_tram hoặc so_tien' }),
  gia_tri_giam: z.number({ error: 'gia_tri_giam phải là số' }).gt(0, 'gia_tri_giam phải lớn hơn 0').max(1_000_000_000, 'gia_tri_giam quá lớn'),
  don_toi_thieu: tien('don_toi_thieu'),
  giam_toi_da: z.number({ error: 'giam_toi_da phải là số' }).gt(0, 'giam_toi_da phải lớn hơn 0').max(1_000_000_000, 'giam_toi_da quá lớn').nullable(),
  ngay_bat_dau: thoiDiem('ngay_bat_dau'),
  ngay_ket_thuc: thoiDiem('ngay_ket_thuc'),
};
const ten150 = ten => z.string({ error: `${ten} phải là chuỗi` }).trim().min(1, `${ten} không được rỗng`).max(150, `${ten} tối đa 150 ký tự`);
const soNguyenDuong = (ten, toiDa) => z.number({ error: `${ten} phải là số nguyên dương` }).int(`${ten} phải là số nguyên`).min(1, `${ten} tối thiểu là 1`).max(toiDa, `${ten} tối đa ${toiDa}`);
// Giới hạn lượt dùng voucher: NULL = không giới hạn
const truongLuot = {
  so_luot_toi_da: soNguyenDuong('so_luot_toi_da', 1_000_000).nullable(),
  moi_khach_toi_da: soNguyenDuong('moi_khach_toi_da', 1000).nullable(),
  chu_ky_ngay: soNguyenDuong('chu_ky_ngay', 3650).nullable(),
};
const maCode = z.string({ error: 'ma_code phải là chuỗi' }).trim().toUpperCase()
  .regex(/^[A-Z0-9_-]{3,30}$/, 'ma_code gồm 3–30 ký tự chữ không dấu, số, gạch ngang hoặc gạch dưới');

// Kiểm tra chéo dùng cho cả tạo (trên dữ liệu đầy đủ) và sửa (service gọi lại trên dữ liệu đã gộp với bản ghi cũ)
const thongBaoPhanTram = 'gia_tri_giam theo phần trăm phải trong khoảng (0, 100]';
const thongBaoNgay = 'ngay_bat_dau phải trước ngay_ket_thuc';
const loiCheo = d => {
  if (d.loai_giam === 'phan_tram' && d.gia_tri_giam > 100) return { path: 'gia_tri_giam', thong_bao: thongBaoPhanTram };
  if (d.ngay_bat_dau >= d.ngay_ket_thuc) return { path: 'ngay_bat_dau', thong_bao: thongBaoNgay };
  if (d.chu_ky_ngay != null && d.moi_khach_toi_da == null) return { path: 'chu_ky_ngay', thong_bao: 'chu_ky_ngay chỉ dùng được khi có moi_khach_toi_da' };
  return null;
};
const chapNhanNeuHopLe = tao => tao
  .refine(d => d.loai_giam !== 'phan_tram' || d.gia_tri_giam <= 100, { error: thongBaoPhanTram, path: ['gia_tri_giam'] })
  .refine(d => d.ngay_bat_dau < d.ngay_ket_thuc, { error: thongBaoNgay, path: ['ngay_bat_dau'] })
  .refine(d => d.chu_ky_ngay == null || d.moi_khach_toi_da != null, { error: 'chu_ky_ngay chỉ dùng được khi có moi_khach_toi_da', path: ['chu_ky_ngay'] });

// Khi tạo: don_toi_thieu mặc định 0, giam_toi_da mặc định không giới hạn
const mauTao = ten => ({ ...truongChung, [ten]: ten150(ten), don_toi_thieu: truongChung.don_toi_thieu.default(0), giam_toi_da: truongChung.giam_toi_da.default(null) });
const taoKhuyenMaiHoaDon = chapNhanNeuHopLe(z.object(mauTao('ten_khuyen_mai')).strict({ error: 'Có trường không được hỗ trợ' }));
const taoVoucher = chapNhanNeuHopLe(z.object({ ma_code: maCode, ...mauTao('ten_voucher'),
  so_luot_toi_da: truongLuot.so_luot_toi_da.default(null), moi_khach_toi_da: truongLuot.moi_khach_toi_da.default(null), chu_ky_ngay: truongLuot.chu_ky_ngay.default(null) }).strict({ error: 'Có trường không được hỗ trợ' }));

const sua = truong => z.object(truong).partial().strict({ error: `Chỉ được sửa ${Object.keys(truong).join(', ')}` })
  .refine(o => Object.keys(o).length > 0, { error: 'Cần ít nhất một trường để sửa' });
const suaKhuyenMaiHoaDon = sua({ ...truongChung, ten_khuyen_mai: ten150('ten_khuyen_mai') });
const suaVoucher = sua({ ...truongChung, ...truongLuot, ten_voucher: ten150('ten_voucher') }); // ma_code không đổi được (đã phát cho khách/nhân viên)

// Tìm nâng cao: các điều kiện kết hợp bằng VÀ. Toán tử bằng tên (gt >, lt <, gte >=, lte <=, eq =) để khỏi vướng ký tự < > trong URL;
// mỗi toán tử phải đi cùng giá trị của nó. gia_tri_giam là % hoặc đồng tùy loai_giam -> nên lọc kèm loai_giam. gioi_han chỉ có nghĩa với voucher.
const toanTu = ten => z.enum(['gt', 'lt', 'gte', 'lte', 'eq'], { error: `${ten} phải là gt, lt, gte, lte hoặc eq` }).optional();
const soLoc = ten => z.coerce.number({ error: `${ten} phải là số` }).min(0, `${ten} không được âm`).max(1_000_000_000, `${ten} quá lớn`).optional();
const ngayLoc = ten => z.string({ error: `${ten} phải là chuỗi ngày` }).regex(/^\d{4}-\d{2}-\d{2}$/, `${ten} phải có dạng YYYY-MM-DD`)
  .refine(v => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), `${ten} không hợp lệ`).optional();
const danhSachQuery = z.object({
  trang_thai: z.enum(['sap_dien_ra', 'dang_chay', 'het_han'], { error: 'trang_thai phải là sap_dien_ra, dang_chay hoặc het_han' }).optional(),
  q: z.string().trim().max(100, 'q tối đa 100 ký tự').optional(),
  loai_giam: z.enum(['phan_tram', 'so_tien'], { error: 'loai_giam phải là phan_tram hoặc so_tien' }).optional(),
  gia_tri_giam_toan_tu: toanTu('gia_tri_giam_toan_tu'), gia_tri_giam: soLoc('gia_tri_giam'),
  don_toi_thieu_toan_tu: toanTu('don_toi_thieu_toan_tu'), don_toi_thieu: soLoc('don_toi_thieu'),
  so_luot_dung_toan_tu: toanTu('so_luot_dung_toan_tu'), so_luot_dung: soLoc('so_luot_dung'),
  hieu_luc_tu: ngayLoc('hieu_luc_tu'), hieu_luc_den: ngayLoc('hieu_luc_den'),   // voucher/khuyến mãi có thời gian áp dụng GIAO với khoảng này
  gioi_han: z.enum(['khach', 'tong', 'khong'], { error: 'gioi_han phải là khach, tong hoặc khong' }).optional(),
  trang: z.coerce.number(so('trang')).int(so('trang')).min(1, 'trang tối thiểu là 1').optional(),
  moi_trang: z.coerce.number(so('moi_trang')).int(so('moi_trang')).min(1, 'moi_trang tối thiểu là 1').max(100, 'moi_trang tối đa 100').optional(),
})
  .refine(o => !!o.gia_tri_giam_toan_tu === (o.gia_tri_giam !== undefined), { error: 'gia_tri_giam_toan_tu và gia_tri_giam phải đi cùng nhau', path: ['gia_tri_giam_toan_tu'] })
  .refine(o => !!o.don_toi_thieu_toan_tu === (o.don_toi_thieu !== undefined), { error: 'don_toi_thieu_toan_tu và don_toi_thieu phải đi cùng nhau', path: ['don_toi_thieu_toan_tu'] })
  .refine(o => !!o.so_luot_dung_toan_tu === (o.so_luot_dung !== undefined), { error: 'so_luot_dung_toan_tu và so_luot_dung phải đi cùng nhau', path: ['so_luot_dung_toan_tu'] })
  .refine(o => !o.hieu_luc_tu || !o.hieu_luc_den || o.hieu_luc_tu <= o.hieu_luc_den, { error: 'hieu_luc_tu phải trước hoặc bằng hieu_luc_den', path: ['hieu_luc_tu'] });

// POST /api/hoa-don/:ma/voucher
const nhapVoucher = z.object({ ma_code: maCode }).strict({ error: 'Chỉ nhận ma_code' });

module.exports = { maCode, ma, taoKhuyenMaiHoaDon, suaKhuyenMaiHoaDon, taoVoucher, suaVoucher, danhSachQuery, nhapVoucher, loiCheo };

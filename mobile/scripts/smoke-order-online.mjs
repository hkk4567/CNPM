// Kiểm thử giao diện màn "Order online" (chọn đơn -> "Phục vụ đơn này") trên bản web, API giả lập tại chỗ.
// Chạy: npm run build-web && PW_DIR=<thư mục có playwright> node scripts/smoke-order-online.mjs
import { khoiDong, ok, loi } from './lib-smoke.mjs';

const { trang, kiem, chup, gia, ketThuc, URL_APP } = await khoiDong({ cong: 4177, tienTo: 'online-' });
const NV = { ma_tai_khoan: 5, ma_nhan_vien: 7, ho_ten: 'Nguyễn Văn An', quyen_truy_cap: 'nhan_vien' };
const dong = (ma, ten, sl, gc = null) => ({ ma_chi_tiet: ma, ma_san_pham: ma, ten_san_pham: ten, so_luong: sl, don_gia: 30000, giam_gia: 0, ghi_chu: gc, thanh_tien: sl * 30000, khuyen_mai: [] });
const hom = new Date().toISOString();
const orders = [
  { ma_hoa_don: 1, so_thu_tu: 11, thoi_gian_tao: hom, trang_thai: 'dang_pha_che', nguon: 'online', ten_khach_hang: 'Lê Thu Hà', so_dien_thoai_khach: '0912345678', chi_tiet: [dong(1, 'Cà phê sữa', 2), dong(2, 'Trà đào', 1, 'ít đá')], tong_tien_tam_tinh: 90000, uu_dai: { voucher: { ma: 1, ma_code: 'CHAOBAN', ten: 'x', so_tien: 9000 }, khuyen_mai_hoa_don: null, tong_giam: 9000, tong_phai_tra: 81000 } },
  { ma_hoa_don: 2, so_thu_tu: 12, thoi_gian_tao: hom, trang_thai: 'dang_pha_che', nguon: 'online', ten_khach_hang: 'Trần Minh', so_dien_thoai_khach: '0987654321', chi_tiet: [dong(3, 'Bạc xỉu', 1)], tong_tien_tam_tinh: 30000, uu_dai: null },
  { ma_hoa_don: 3, so_thu_tu: 13, thoi_gian_tao: hom, trang_thai: 'dang_pha_che', nguon: 'online', ten_khach_hang: 'Phạm Lan', so_dien_thoai_khach: '0933333333', chi_tiet: [dong(4, 'Latte', 1)], tong_tien_tam_tinh: 30000, uu_dai: null },
];
const goi = [];
await gia(async (p, rq) => {
  const m = rq.method();
  if (p === '/auth/dang-nhap') return ok({ token: 'tok-an', nguoi_dung: NV });
  if (rq.headers()['authorization'] !== 'Bearer tok-an') return loi(401, 'CHUA_DANG_NHAP', 'Chưa đăng nhập');
  if (p === '/auth/toi') return ok(NV);
  if (p === '/san-pham/menu') return ok([]);
  if (p === '/nhan-su/lich-tuan') return ok([], {});
  if (p === '/hoa-don/online' && m === 'GET') return ok(orders.filter((o) => o.trang_thai !== 'huy'));
  const k = p.match(/^\/hoa-don\/(\d+)\/phuc-vu$/);
  if (k && m === 'POST') {
    goi.push(p);
    const o = orders.find((x) => x.ma_hoa_don === Number(k[1]));
    if (o.ma_hoa_don === 2) { o.trang_thai = 'da_phuc_vu'; o.ten_nhan_vien_phuc_vu = 'Quản Lý B'; o.thoi_gian_phuc_vu = hom; return loi(409, 'ORDER_DA_PHUC_VU', 'Order này đã được Quản Lý B phục vụ rồi'); }
    o.trang_thai = 'da_phuc_vu'; o.ten_nhan_vien_phuc_vu = NV.ho_ten; o.thoi_gian_phuc_vu = hom;
    return ok(o);
  }
  return undefined;
});
const coChu = async (t) => (await trang.locator('body').innerText()).includes(t);
const nut = (ten) => trang.getByRole('button', { name: ten, exact: true });

try {
  await trang.goto(URL_APP);
  await trang.getByLabel('Tên đăng nhập').fill('an');
  await trang.getByLabel('Mật khẩu', { exact: true }).fill('matkhau1');
  await trang.getByRole('button', { name: 'Đăng nhập' }).click();
  await trang.getByRole('tab', { name: /Order online/ }).click();
  await trang.getByText('Lê Thu Hà').waitFor();

  kiem('có tab "Order online"; đầu trang báo 3 đơn chờ', (await trang.getByLabel('3 đơn chờ phục vụ').count()) === 1);
  kiem('thẻ đơn: khách + SĐT, món kèm ghi chú, voucher, số tiền phải trả', (await coChu('Lê Thu Hà · 0912345678')) && (await coChu('2 × Cà phê sữa')) && (await coChu('1 × Trà đào (ít đá)')) && (await coChu('Voucher CHAOBAN')) && (await coChu('81.000đ')));
  kiem('chưa chọn đơn nào -> chưa có nút "Phục vụ đơn này"', (await nut('Phục vụ đơn này').count()) === 0);
  await chup('01-danh-sach');

  await trang.getByRole('button', { name: 'Order online 11' }).click();
  kiem('chọn đơn #11 -> hiện thanh dưới với nút "Phục vụ đơn này"', (await nut('Phục vụ đơn này').count()) === 1 && (await coChu('Order #11 · 81.000đ')));
  await chup('02-da-chon');
  await nut('Phục vụ đơn này').click();
  await trang.getByText('Đã phục vụ order #11').waitFor();
  kiem('bấm -> POST /hoa-don/1/phuc-vu đúng một lần', goi.length === 1 && goi[0] === '/hoa-don/1/phuc-vu', JSON.stringify(goi));
  await trang.getByLabel('2 đơn chờ phục vụ').waitFor();   // danh sách tự tải lại sau khi phục vụ
  kiem('đơn #11 biến khỏi "Chờ phục vụ", còn 2 đơn chờ, thanh dưới đóng', !(await coChu('Lê Thu Hà')) && (await trang.getByLabel('2 đơn chờ phục vụ').count()) === 1 && (await nut('Phục vụ đơn này').count()) === 0);

  // đơn #12: người khác phục vụ trước -> 409
  await trang.getByRole('button', { name: 'Order online 12' }).click();
  await nut('Phục vụ đơn này').click();
  await trang.getByText('Order này đã được Quản Lý B phục vụ rồi').waitFor();
  await trang.getByLabel('1 đơn chờ phục vụ').waitFor();
  kiem('người khác phục vụ trước: hiện đúng thông báo 409, đơn #12 rời danh sách chờ', !(await coChu('Trần Minh')) && (await trang.getByLabel('1 đơn chờ phục vụ').count()) === 1);
  await chup('03-xung-dot');

  await nut('Đã phục vụ hôm nay').click();
  await trang.getByText('Lê Thu Hà').waitFor();
  kiem('tab "Đã phục vụ hôm nay": thấy #11 (Nguyễn Văn An) và #12 (Quản Lý B), không thấy đơn đang chờ', (await coChu('Nguyễn Văn An')) && (await coChu('Quản Lý B')) && (await coChu('Trần Minh')) && !(await coChu('Phạm Lan')));
  await trang.getByRole('button', { name: 'Order online 11' }).click();
  kiem('đơn đã phục vụ: nút là "Xem chi tiết" (không phục vụ lần 2)', (await nut('Phục vụ đơn này').count()) === 0 && (await nut('Xem chi tiết').count()) === 1);
  await chup('04-da-phuc-vu');
} catch (e) { kiem('kịch bản chạy hết', false, e.message); }
await ketThuc();

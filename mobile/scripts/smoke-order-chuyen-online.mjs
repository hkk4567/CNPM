// Kiểm thử giao diện: bấm đơn khách đặt online CHƯA có nhân viên nhận ở màn Order -> chuyển sang Order online (đơn đã chọn sẵn), không thanh toán được;
// nhận đơn xong thì mở chi tiết và thanh toán được. Đơn tại quầy mở chi tiết như cũ. API giả lập tại chỗ.
// Chạy: npm run build-web && PW_DIR=<thư mục có playwright> node scripts/smoke-order-chuyen-online.mjs
import { khoiDong, ok, loi } from './lib-smoke.mjs';

const { trang, kiem, chup, gia, ketThuc, URL_APP } = await khoiDong({ cong: 4178, tienTo: 'chuyen-' });
const NV = { ma_tai_khoan: 5, ma_nhan_vien: 7, ho_ten: 'Nguyễn Văn An', quyen_truy_cap: 'nhan_vien' };
const dong = (ma, ten, sl) => ({ ma_chi_tiet: ma, ma_san_pham: ma, ten_san_pham: ten, so_luong: sl, don_gia: 30000, giam_gia: 0, ghi_chu: null, thanh_tien: sl * 30000, khuyen_mai: [] });
const hom = new Date().toISOString();
const don = (ma, stt, nguon, ten) => ({
  ma_hoa_don: ma, so_thu_tu: stt, thoi_gian_tao: hom, trang_thai: 'dang_pha_che', phuong_thuc_thanh_toan: null, nguon,
  ma_khach_hang: null, ten_khach_hang: ten, so_dien_thoai_khach: nguon === 'online' ? '0912345678' : null, ma_nhan_vien: 1, ten_nhan_vien: nguon === 'online' ? 'Khách tự đặt (online)' : 'Nguyễn Văn An',
  ma_nhan_vien_phuc_vu: null, ten_nhan_vien_phuc_vu: null, thoi_gian_phuc_vu: null, so_mon: 2, tong_tien: 60000,
  chi_tiet: [dong(ma, 'Cà phê sữa', 2)], tong_tien_hang: 60000, tong_giam_gia: 0, tong_tien_tam_tinh: 60000, uu_dai: null,
});
// đơn #24: online, Quản Lý B đã nhận rồi nhưng vừa thêm món nên quay về 'đang pha chế' -> nhân viên khác không nhận được nữa
const daNhan = { ...don(4, 24, 'online', 'Phạm Lan'), ma_nhan_vien_phuc_vu: 99, ten_nhan_vien_phuc_vu: 'Quản Lý B', thoi_gian_phuc_vu: hom };
const orders = [don(1, 21, 'online', 'Lê Thu Hà'), don(2, 22, 'quay', null), don(3, 23, 'online', 'Trần Minh'), daNhan];
const goi = [];
await gia(async (p, rq) => {
  const m = rq.method();
  if (p === '/auth/dang-nhap') return ok({ token: 'tok-an', nguoi_dung: NV });
  if (rq.headers()['authorization'] !== 'Bearer tok-an') return loi(401, 'CHUA_DANG_NHAP', 'Chưa đăng nhập');
  if (p === '/auth/toi') return ok(NV);
  if (p === '/san-pham/menu') return ok([]);
  if (p === '/nhan-su/lich-tuan') return ok([], {});
  if (p === '/hoa-don/online' && m === 'GET') return ok(orders.filter((o) => o.nguon === 'online'));
  if (p === '/hoa-don' && m === 'GET') return ok(orders, { tong_so_ban_ghi: orders.length });
  const pv = p.match(/^\/hoa-don\/(\d+)\/phuc-vu$/);
  if (pv && m === 'POST') {
    goi.push(p);
    const o = orders.find((x) => x.ma_hoa_don === Number(pv[1]));
    Object.assign(o, { trang_thai: 'da_phuc_vu', ma_nhan_vien_phuc_vu: NV.ma_nhan_vien, ten_nhan_vien_phuc_vu: NV.ho_ten, thoi_gian_phuc_vu: hom });
    return ok(o);
  }
  const ct = p.match(/^\/hoa-don\/(\d+)$/);
  if (ct && m === 'GET') { const o = orders.find((x) => x.ma_hoa_don === Number(ct[1])); return o ? ok(o) : loi(404, 'KHONG_TIM_THAY', 'Không có'); }
  return undefined;
});
const coChu = async (t) => (await trang.locator('body').innerText()).includes(t);
const nut = (ten) => trang.getByRole('button', { name: ten, exact: true });
const tabOrder = () => trang.getByRole('tab', { name: /Order(?! online)/ }).click();

try {
  await trang.goto(URL_APP);
  await trang.getByLabel('Tên đăng nhập').fill('an');
  await trang.getByLabel('Mật khẩu', { exact: true }).fill('matkhau1');
  await trang.getByRole('button', { name: 'Đăng nhập' }).click();
  await tabOrder();
  await trang.getByRole('button', { name: 'Order 21' }).waitFor();
  kiem('danh sách Order: đơn online chưa nhận ghi "Online · chờ nhận", đơn quầy vẫn "Đang pha chế"', (await coChu('Online · chờ nhận')) && (await coChu('Đang pha chế')));
  await chup('01-danh-sach-order');

  // 1) bấm đơn online chưa có người nhận -> sang Order online, đơn đã chọn sẵn
  await trang.getByRole('button', { name: 'Order 21' }).click();
  await trang.getByRole('button', { name: 'Phục vụ đơn này', exact: true }).waitFor();
  kiem('bấm đơn online chưa nhận -> sang màn Order online, thanh dưới có nút "Phục vụ đơn này", chưa có "Thanh toán"',
    (await trang.getByRole('heading', { name: 'Order online' }).count() + (await coChu('Order online') ? 1 : 0)) > 0 && (await nut('Phục vụ đơn này').count()) === 1 && (await nut('Thanh toán').count()) === 0);
  kiem('có hướng dẫn nhận đơn và đơn #21 đang được chọn', (await coChu('chưa có nhân viên nhận')) && (await coChu('Order #21')));
  await chup('02-sang-order-online');

  // 2) nhận đơn -> mở chi tiết thì thanh toán được
  await nut('Phục vụ đơn này').click();
  await trang.getByText('Đã phục vụ order #21').waitFor();
  kiem('bấm Phục vụ đơn này -> POST đúng một lần', goi.length === 1 && goi[0] === '/hoa-don/1/phuc-vu', JSON.stringify(goi));
  await tabOrder();
  await trang.getByRole('button', { name: 'Order 21' }).click();
  await nut('Thanh toán').waitFor();
  kiem('đơn đã được nhận: mở chi tiết bình thường, có nút Thanh toán', (await nut('Thanh toán').count()) === 1 && (await coChu('Order #21')));
  await chup('03-chi-tiet-sau-khi-nhan');

  // 3) đơn tại quầy: vào thẳng chi tiết như cũ
  await trang.goBack();
  await trang.getByRole('button', { name: 'Order 22' }).click();
  await nut('Thanh toán').waitFor();
  kiem('đơn tại quầy: vào thẳng chi tiết, có Thanh toán (không bị chuyển)', (await nut('Thanh toán').count()) === 1 && (await coChu('Order #22')));

  // 4) mở thẳng chi tiết một đơn online chưa nhận (liên kết cũ/đang mở sẵn) -> bị chuyển sang Order online, không thấy Thanh toán
  await trang.goto(`${URL_APP}/order/3`);
  await trang.getByRole('button', { name: 'Phục vụ đơn này', exact: true }).waitFor({ timeout: 8000 });
  kiem('mở thẳng chi tiết đơn online chưa nhận -> chuyển sang Order online, không có nút Thanh toán', (await nut('Thanh toán').count()) === 0 && (await coChu('Order #23')));
  await chup('04-mo-thang-chi-tiet');

  // 5) đơn do người khác đã nhận (đang làm thêm món): tab Order online không có nút nhận cho nhân viên này
  await trang.getByRole('tab', { name: /Order online/ }).click();
  await trang.getByRole('button', { name: 'Order online 24' }).click();
  await trang.getByText('Đã do Quản Lý B nhận').waitFor();
  kiem('đơn đã có người khác nhận: không có nút "Phục vụ đơn này", ghi rõ tên người nhận', (await nut('Phục vụ đơn này').count()) === 0 && (await coChu('Đã do Quản Lý B nhận')));
  await chup('05-nguoi-khac-nhan');
  // 6) mở chi tiết đơn do người khác nhận: chỉ xem, không có Thanh toán / Thêm món / Hủy
  await tabOrder();
  await trang.getByRole('button', { name: 'Order 24' }).click();
  await trang.getByText('Bạn chỉ xem được').waitFor();
  kiem('chi tiết đơn do người khác nhận: chỉ xem, không có Thanh toán/Thêm món/Hủy order', (await nut('Thanh toán').count()) === 0 && (await nut('Thêm món').count()) === 0 && (await nut('Hủy order').count()) === 0 && (await coChu('Quản Lý B')));
  await chup('06-chi-tiet-chi-xem');
} catch (e) { kiem('kịch bản chạy hết', false, e.message); await chup('loi').catch(() => {}); }
await ketThuc();

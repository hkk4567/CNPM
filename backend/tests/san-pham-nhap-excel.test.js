// Test nhập sản phẩm từ Excel (SP-07). Không cần MySQL: đọc file/lập kế hoạch là hàm thuần; phần ghi kiểm bằng repo + transaction giả.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'khoa-chi-dung-cho-test';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const nx = require('../src/modules/san-pham/san-pham.nhap-excel');
const schema = require('../src/modules/san-pham/san-pham.schema');

// Dựng file như người dùng điền: tiêu đề ở dòng 5 (như file mẫu), dữ liệu từ dòng 6
async function taoFile(dong, { hangTieuDe = 5, cot = ['Danh mục', 'Tên sản phẩm', 'Giá bán', 'Trạng thái', 'Mô tả'] } = {}) {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Sản phẩm');
  ws.getCell(1, 1).value = 'Hướng dẫn...';
  cot.forEach((c, i) => { ws.getCell(hangTieuDe, i + 1).value = c; });
  dong.forEach((r, j) => r.forEach((v, i) => { if (v !== undefined) ws.getCell(hangTieuDe + 1 + j, i + 1).value = v; }));
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const DM = [{ ma_danh_muc: 1, ten_danh_muc: 'Cà phê' }, { ma_danh_muc: 2, ten_danh_muc: 'Trà' }];
const CO = [{ ma_san_pham: 10, ma_danh_muc: 1, ten_san_pham: 'Cà phê sữa đá' }];

test('docFile: đọc đúng, giá dạng chuỗi "29.000đ", trạng thái tiếng Việt, bỏ dòng trống', async () => {
  const { dong } = await nx.docFile(await taoFile([['Cà phê', 'Bạc xỉu', 32000, 'Ngừng bán', 'Nhiều sữa'], [], ['Trà', 'Trà đào', '29.000đ'], ['TRÀ', 'Trà vải', 30000, 'dang ban']]));
  assert.equal(dong.length, 3);
  assert.deepEqual([dong[0].so_dong, dong[0].gia, dong[0].trang_thai, dong[0].mo_ta], [6, 32000, 'ngung_ban', 'Nhiều sữa']);
  assert.equal(dong[1].so_dong, 8); assert.equal(dong[1].gia, 29000); assert.equal(dong[1].trang_thai, undefined);
  assert.equal(dong[2].trang_thai, 'con_ban');
  assert.ok(dong.every(d => d.loi.length === 0));
});

test('docFile: báo lỗi từng dòng (thiếu tên, giá sai, giá âm, trạng thái lạ, quá dài)', async () => {
  const { dong } = await nx.docFile(await taoFile([['Cà phê', '', 1000], ['Cà phê', 'A', 'abc'], ['Cà phê', 'B', -5], ['Cà phê', 'C', 100, 'hết'], ['Cà phê', 'x'.repeat(151), 100], ['', 'D', 100], ['Cà phê', 'E', 10.5]]));
  assert.match(dong[0].loi[0], /Thiếu tên/); assert.match(dong[1].loi[0], /phải là số/); assert.match(dong[2].loi[0], /từ 0/);
  assert.match(dong[3].loi[0], /Trạng thái/); assert.match(dong[4].loi[0], /tối đa 150/); assert.match(dong[5].loi[0], /Thiếu danh mục/); assert.match(dong[6].loi[0], /nguyên/);
});

test('docFile: file sai mẫu / không phải xlsx / rỗng đều có thông báo rõ', async () => {
  await assert.rejects(nx.docFile(Buffer.from('khong phai excel')), e => /không phải Excel/.test(e.thongBao));
  await assert.rejects(nx.docFile(await taoFile([], { cot: ['A', 'B'] })), e => /dòng tiêu đề/.test(e.thongBao));
  await assert.rejects(nx.docFile(await taoFile([['x', 'y', 1]], { cot: ['Tên sản phẩm', 'Mô tả'] })), e => /Thiếu cột bắt buộc: Danh mục, Giá bán/.test(e.thongBao));
  await assert.rejects(nx.docFile(await taoFile([])), e => /không có dòng sản phẩm/.test(e.thongBao));
});

test('lapKeHoach: thêm / bỏ qua trùng / cập nhật trùng / danh mục mới / trùng trong file (không phân biệt hoa thường, dấu)', async () => {
  const { dong } = await nx.docFile(await taoFile([['cà phê', 'CA PHE SUA DA', 35000], ['Trà', 'Trà đào', 29000], ['Sinh tố', 'Bơ', 40000], ['SINH TỐ', 'Xoài', 40000], ['Trà', 'trà ĐÀO', 1]]));
  const bo = nx.lapKeHoach(dong, DM, CO, 'bo_qua');
  assert.deepEqual(bo.chi_tiet.map(c => c.hanh_dong), ['bo_qua', 'them', 'them', 'them', 'loi']);
  assert.match(bo.chi_tiet[4].loi[0], /Trùng với dòng 7/);
  assert.deepEqual(bo.danh_muc_moi, ['Sinh tố']); assert.equal(bo.so_loi, 1);
  const cn = nx.lapKeHoach(dong, DM, CO, 'cap_nhat');
  assert.equal(cn.chi_tiet[0].hanh_dong, 'cap_nhat'); assert.equal(cn.chi_tiet[0].ma_san_pham, 10); assert.equal(cn.se_cap_nhat, 1);
});

test('dungFileMau: có sheet Sản phẩm + Danh mục, tiêu đề dòng 5, và đọc lại được bằng docFile khi điền thêm', async () => {
  const buf = await nx.dungFileMau(DM);
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
  assert.deepEqual(wb.worksheets.map(w => w.name), ['Sản phẩm', 'Danh mục']);
  assert.equal(wb.getWorksheet('Sản phẩm').getCell('B5').value, 'Tên sản phẩm');
  assert.equal(wb.getWorksheet('Danh mục').getCell('A3').value, 'Trà');
  await assert.rejects(nx.docFile(buf), e => /không có dòng sản phẩm/.test(e.thongBao)); // ví dụ ở dòng 3 KHÔNG bị tính là dữ liệu
  wb.getWorksheet('Sản phẩm').getCell('A6').value = 'Trà'; wb.getWorksheet('Sản phẩm').getCell('B6').value = 'Trà chanh'; wb.getWorksheet('Sản phẩm').getCell('C6').value = 25000;
  assert.equal((await nx.docFile(Buffer.from(await wb.xlsx.writeBuffer()))).dong.length, 1);
});

// ----- Service với repo + transaction giả: kiểm tất cả-hoặc-không-gì và thứ tự ghi -----
function nap() {
  const goi = [];
  const stub = (m, o) => { const p = require.resolve(m); require.cache[p] = { id: p, filename: p, loaded: true, exports: o }; };
  stub('../src/utils/transaction', { withTransaction: async fn => fn({}) });
  stub('../src/modules/khuyen-mai/khuyen-mai.service', {});
  stub('../src/modules/san-pham/san-pham.repository', {
    dsDanhMuc: async () => DM, dsTenSanPham: async () => CO,
    taoDanhMuc: async t => { goi.push(['dm', t]); return 99; },
    taoSanPham: async d => { goi.push(['them', d]); return 500 + goi.length; },
    suaSanPham: async (ma, d) => { goi.push(['sua', ma, d]); },
  });
  delete require.cache[require.resolve('../src/modules/san-pham/san-pham.service')];
  return { service: require('../src/modules/san-pham/san-pham.service'), goi };
}

test('service.nhapExcel: kiem_tra không ghi gì; nhap ghi đúng danh mục mới + sản phẩm + cập nhật', async () => {
  const { service, goi } = nap();
  const f = await taoFile([['Trà', 'Trà đào', 29000, 'Ngừng bán', 'Mát'], ['Sinh tố', 'Bơ', 40000], ['Cà phê', 'cà phê sữa đá', 36000]]);
  const xem = await service.nhapExcel(f, { che_do: 'kiem_tra', trung: 'cap_nhat' });
  assert.deepEqual([xem.da_nhap, xem.se_them, xem.se_cap_nhat, goi.length], [false, 2, 1, 0]);
  const kq = await service.nhapExcel(f, { che_do: 'nhap', trung: 'cap_nhat' });
  assert.equal(kq.da_nhap, true);
  assert.deepEqual(goi.map(g => g[0]), ['dm', 'them', 'them', 'sua']);
  assert.deepEqual(goi[0], ['dm', 'Sinh tố']);
  assert.deepEqual([goi[1][1].ma_danh_muc, goi[1][1].trang_thai, goi[1][1].mo_ta], [2, 'ngung_ban', 'Mát']);
  assert.equal(goi[2][1].ma_danh_muc, 99);
  assert.deepEqual(goi[3], ['sua', 10, { gia_ban: 36000, mo_ta: null }]);
});

test('service.nhapExcel: có dòng lỗi thì KHÔNG ghi gì (da_nhap=false); file hỏng -> 400', async () => {
  const { service, goi } = nap();
  const kq = await service.nhapExcel(await taoFile([['Trà', 'Trà tốt', 1000], ['Trà', 'Trà lỗi', 'x']]), { che_do: 'nhap' });
  assert.deepEqual([kq.da_nhap, kq.so_loi, goi.length], [false, 1, 0]);
  await assert.rejects(service.nhapExcel(Buffer.from('xx'), {}), e => e.status === 400);
  await assert.rejects(service.nhapExcel(Buffer.alloc(0), {}), e => e.status === 400);
});

test('schema nhapExcelQuery', () => {
  assert.equal(schema.nhapExcelQuery.safeParse({ che_do: 'nhap', trung: 'cap_nhat' }).success, true);
  assert.equal(schema.nhapExcelQuery.safeParse({}).success, true);
  assert.equal(schema.nhapExcelQuery.safeParse({ che_do: 'xoa' }).success, false);
});

// Bố cục dùng chung cho các tab xếp hạng của Báo cáo (Sản phẩm, Danh mục, Phương thức thanh toán, Nhân viên):
// TRÁI = bảng xếp hạng (Hạng + các cột + dòng Tổng cộng), PHẢI = biểu đồ cột vẽ CÙNG mảng dữ liệu (cột i = dòng hạng i). Dưới 900px xếp dọc.
// cot: [{ khoa, tieuDe, canPhai?, hienThi?(r), tong?(ds) }] — cột đầu là tên; cột nào có tong thì dòng Tổng cộng hiện giá trị đó.
// ky: dữ liệu cho CotChart [{ khoa, nhan, gia: [số], tip }] — nhãn trục X là hạng.
import { CotChart, MAU } from '../../components/BieuDo.jsx';

export default function HaiCotXepHang({ tieuDe, tieuDeBieuDo, cot, ds, khoaDong, ky, moTa, chuThich, chuThichBieuDo = 'Trục ngang là hạng trong bảng bên trái; rê chuột vào cột để xem chi tiết.' }) {
  return (
    <div className="hai-cot bc-sp">
      <section className="the bd-the" aria-label={tieuDe}>
        <h2 className="bc-sp-tieu-de">{tieuDe}</h2>
        <div className="bang-boc">
          <table className="bang bang-nho" aria-label={tieuDe}>
            <thead><tr><th scope="col">Hạng</th>{cot.map(c => <th key={c.khoa} scope="col" className={c.canPhai ? 'phai' : undefined}>{c.tieuDe}</th>)}</tr></thead>
            <tbody>
              {ds.map((r, i) => (
                <tr key={r[khoaDong]}><td>{i + 1}</td>{cot.map(c => <td key={c.khoa} className={c.canPhai ? 'phai' : undefined}>{c.hienThi ? c.hienThi(r) : r[c.khoa]}</td>)}</tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>Tổng cộng</th>
                {cot.slice(1).map(c => <td key={c.khoa} className={c.canPhai ? 'phai' : undefined}>{c.tong ? <strong>{c.tong(ds)}</strong> : ''}</td>)}
              </tr>
            </tfoot>
          </table>
        </div>
        {chuThich && <p className="goi-y">{chuThich}</p>}
      </section>
      <section className="the bd-the" aria-label={`Biểu đồ cột: ${tieuDeBieuDo ?? tieuDe}`}>
        <h2 className="bc-sp-tieu-de">{tieuDeBieuDo ?? tieuDe}</h2>
        <CotChart rong={ky.length > 12 ? 760 : 460} ky={ky} chuoi={[{ ten: tieuDeBieuDo ?? tieuDe, mau: MAU.chinh }]} moTa={moTa} />
        <p className="goi-y">{chuThichBieuDo}</p>
      </section>
    </div>
  );
}

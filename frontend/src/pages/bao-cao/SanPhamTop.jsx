// Tab "Sản phẩm" của Báo cáo: TOP sản phẩm theo THÁNG / QUÝ / NĂM. TRÁI = bảng (Hạng, Sản phẩm, từng kỳ, Tổng cộng), PHẢI = biểu đồ cột nhóm
// (mỗi nhóm là một kỳ; trong nhóm mỗi cột là một sản phẩm theo thứ tự hạng, cùng mảng dữ liệu với bảng). Chế độ Tháng có 12 cột nên bảng và biểu đồ xếp dọc.
// Tab này có bộ lọc RIÊNG (Xem theo / Năm hoặc Từ năm–Đến năm / Hiển thị / Số liệu), không dùng bộ lọc ngày chung của trang Báo cáo. Tháng/Quý chọn MỘT năm; chế độ Năm chọn KHOẢNG năm (mặc định: từ đầu → năm nay). Mọi ô đổi là áp ngay;
// nút "Xem báo cáo" tải lại số liệu mới nhất. Xếp hạng theo TỔNG của số liệu đang chọn (doanh thu hoặc số ly).
import { useState } from 'react';
import { useNguon } from '../../hooks/useApi.js';
import { nguonSanPhamTheoKy } from '../../api/bao-cao.api.js';
import { ChiSo, CotChart, MAU_NHOM, coSoc } from '../../components/BieuDo.jsx';
import { homNay, soThuong, tien } from '../../utils/format.js';
import { thongBaoLoi } from '../../utils/loi.js';

const XEM = [['thang', 'Tháng'], ['quy', 'Quý'], ['nam', 'Năm']];
const TEN_XEM = { thang: 'tháng', quy: 'quý', nam: 'năm' };
const KIEU = [['doanh_thu', 'Doanh thu'], ['so_luong', 'Số ly']];
const soGon = n => (n >= 1000 ? `${(n / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}k` : String(n));
const hinhMau = i => ({ background: coSoc(i) ? `repeating-linear-gradient(45deg, ${MAU_NHOM[i]} 0 3px, transparent 3px 5px)` : MAU_NHOM[i], outline: coSoc(i) ? `1px solid ${MAU_NHOM[i]}` : undefined });

// 'YYYY-MM' | 'YYYY-Qn' | 'YYYY' -> { nhan (trục/bảng), dai (chú giải) }
function nhanKy(ky, xem) {
  if (xem === 'thang') return { nhan: `T${Number(ky.slice(5))}`, dai: `Tháng ${Number(ky.slice(5))}/${ky.slice(0, 4)}` };
  if (xem === 'quy') return { nhan: `Q${ky.slice(6)}`, dai: `Quý ${ky.slice(6)}/${ky.slice(0, 4)}` };
  return { nhan: ky, dai: `Năm ${ky}` };
}
// Kỳ chứa ngày hôm nay (chưa kết thúc nên số liệu còn tăng) -> đánh dấu *
function kyHienTai(xem) {
  const h = homNay(); const y = h.slice(0, 4); const m = Number(h.slice(5, 7));
  return xem === 'thang' ? `${y}-${h.slice(5, 7)}` : xem === 'quy' ? `${y}-Q${Math.ceil(m / 3)}` : y;
}

export default function SanPhamTop({ xuat, dangXuat }) {
  const namNay = Number(homNay().slice(0, 4));
  const [loc, setLoc] = useState({ xem: 'quy', nam: namNay, top: '10', kieu: 'doanh_thu', tuNam: '', denNam: namNay }); // tuNam '' = từ năm có dữ liệu đầu tiên (như trước khi có ô chọn khoảng)
  const [noiBat, setNoiBat] = useState(-1);                 // chỉ số hạng (0-based) đang rê, dùng chung bảng / biểu đồ / chú giải
  const dat = phan => { setLoc(x => ({ ...x, ...phan })); setNoiBat(-1); };
  const { xem, nam, top, kieu, tuNam, denNam } = loc;
  const khoangSai = xem === 'nam' && tuNam !== '' && Number(tuNam) > Number(denNam);   // Từ năm sau Đến năm -> không gọi máy chủ
  const bc = useNguon(nguonSanPhamTheoKy({ xem, nam, top: Number(top), xep_theo: kieu, tu_nam: tuNam === '' ? undefined : Number(tuNam), den_nam: Number(denNam) }), { bat: !khoangSai });
  const kq = bc.data;
  const ds = kq?.du_lieu ?? [];
  // Nhãn, cột, tiêu đề lấy theo CHÍNH số liệu đang hiện (kq.xem / kq.nam), không theo nút vừa bấm: lúc đang tải số mới, bảng vẫn là số cũ nên nhãn phải khớp số cũ.
  const xemD = kq?.xem ?? xem; const namD = kq?.nam ?? nam;
  const dsNam = []; for (let n = namNay; n >= namNay - 9; n--) dsNam.push(n);
  for (const n of [Number(tuNam), Number(denNam), nam]) if (n && !dsNam.includes(n)) dsNam.push(n);
  dsNam.sort((a, b) => b - a);

  const laThu = kieu === 'doanh_thu';
  const gt = (s, i) => s.theo_ky[i][kieu];
  const tongSp = s => s.tong[kieu];
  const hien = n => (laThu ? tien(n) : soThuong(n));
  const hienBang = n => (laThu ? soThuong(Math.round(n / 1000)) : soThuong(n));   // bảng tính bằng nghìn đồng cho vừa khung; số đầy đủ nằm ở chú giải biểu đồ
  const cot = (kq?.cot ?? []).map(k => ({ ky: k, ...nhanKy(k, xemD), dang: k === kyHienTai(xemD) }));
  const tongCot = i => ds.reduce((t, s) => t + gt(s, i), 0);
  const tongTat = ds.reduce((t, s) => t + tongSp(s), 0);
  const phamVi = xemD === 'nam' ? (cot.length > 1 ? `${cot[0].ky}–${cot[cot.length - 1].ky}` : (cot[0]?.ky ?? '')) : String(namD);
  const tuaDe = `Top ${ds.length || top} sản phẩm theo ${TEN_XEM[xemD]} – ${laThu ? 'doanh thu' : 'số ly'} ${phamVi}${laThu ? ' (nghìn đồng)' : ''}`;
  const tuaDeBd = `${laThu ? 'Doanh thu' : 'Số ly'} từng sản phẩm theo ${TEN_XEM[xemD]}`;
  const tot = tongCot ? cot.map((_, i) => tongCot(i)) : [];
  const tot1 = tot.length ? tot.indexOf(Math.max(...tot)) : -1;
  const coDang = cot.some(c => c.dang);

  // Biểu đồ: cùng mảng ds với bảng, cột r của mỗi kỳ = dòng hạng r+1
  const chuoi = ds.map((s, r) => ({ ten: s.ten_san_pham, mau: MAU_NHOM[r], soc: coSoc(r) }));
  const ky = cot.map((c, i) => ({
    khoa: c.ky, nhan: `${c.nhan}${c.dang ? '*' : ''}`, gia: ds.map(s => gt(s, i)),
    tipCot: ds.map((s, r) => ({ tieuDe: `${r + 1}. ${s.ten_san_pham}`, dong: [
      { mau: MAU_NHOM[r], nhan: c.dai, giaTri: hien(gt(s, i)) },
      { nhan: laThu ? 'Số ly' : 'Doanh thu', giaTri: laThu ? soThuong(s.theo_ky[i].so_luong) : tien(s.theo_ky[i].doanh_thu) },
      { nhan: `Cả ${xemD === 'nam' ? 'các năm' : namD}`, giaTri: hien(tongSp(s)) },
    ] })),
  }));
  const moTa = `${tuaDeBd}: ${ds.map((s, r) => `${r + 1}. ${s.ten_san_pham} tổng ${hien(tongSp(s))}`).join('; ')}`;

  // Xuất Excel/PDF (7 bảng) theo khoảng đang xem: Tháng/Quý = cả năm đã chọn, Năm = khoảng năm đã chọn (gom theo quý)
  const locExcel = xem === 'nam'
    ? { tu_ngay: tuNam === '' ? undefined : `${tuNam}-01-01`, den_ngay: `${denNam}-12-31`, nhom: 'quy', top }   // khoảng năm đã chọn (Từ đầu = không giới hạn đầu dưới)
    : { tu_ngay: `${nam}-01-01`, den_ngay: `${nam}-12-31`, nhom: xem, top };

  return (
    <>
      <form className="bo-loc bo-loc-bc" onSubmit={e => { e.preventDefault(); bc.reload(); }} noValidate>
        <fieldset className="truong" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="nhan" style={{ padding: 0, marginBottom: 8 }}>Xem theo</legend>
          <div className="hang-nut" role="group" aria-label="Xem theo" style={{ gap: 8 }}>
            {XEM.map(([k, t]) => <button key={k} type="button" className={`btn${xem === k ? ' btn-primary' : ''}`} aria-pressed={xem === k} onClick={() => dat({ xem: k })}>{t}</button>)}
          </div>
        </fieldset>
        {xem !== 'nam' && (
          <div className="truong">
            <label htmlFor="sp-nam">Năm</label>
            <select id="sp-nam" className="o-nhap" value={nam} onChange={e => dat({ nam: Number(e.target.value) })}>{dsNam.map(n => <option key={n} value={n}>Năm {n}</option>)}</select>
          </div>
        )}
        {xem === 'nam' && (
          <>
            <div className="truong">
              <label htmlFor="sp-tu-nam">Từ năm</label>
              <select id="sp-tu-nam" className="o-nhap" value={tuNam} onChange={e => dat({ tuNam: e.target.value === '' ? '' : Number(e.target.value) })} aria-invalid={khoangSai}>
                <option value="">Từ đầu</option>
                {dsNam.map(n => <option key={n} value={n}>Năm {n}</option>)}
              </select>
            </div>
            <div className="truong">
              <label htmlFor="sp-den-nam">Đến năm</label>
              <select id="sp-den-nam" className="o-nhap" value={denNam} onChange={e => dat({ denNam: Number(e.target.value) })} aria-invalid={khoangSai}>{dsNam.map(n => <option key={n} value={n}>Năm {n}</option>)}</select>
            </div>
          </>
        )}
        <div className="truong">
          <label htmlFor="sp-top">Hiển thị</label>
          <select id="sp-top" className="o-nhap" value={top} onChange={e => dat({ top: e.target.value })}>{['5', '10'].map(n => <option key={n} value={n}>Top {n}</option>)}</select>
        </div>
        <fieldset className="truong" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="nhan" style={{ padding: 0, marginBottom: 8 }}>Số liệu</legend>
          <div className="hang-nut" role="group" aria-label="Số liệu" style={{ gap: 8 }}>
            {KIEU.map(([k, t]) => <button key={k} type="button" className={`btn${kieu === k ? ' btn-primary' : ''}`} aria-pressed={kieu === k} onClick={() => dat({ kieu: k })}>{t}</button>)}
          </div>
        </fieldset>
        <button type="submit" className="btn btn-primary" disabled={khoangSai}>Xem báo cáo</button>
        <button type="button" className="btn" onClick={() => xuat(locExcel)} disabled={!!dangXuat || khoangSai} title="Tải file Excel gồm cả 7 báo cáo, theo năm / khoảng năm đang xem">{dangXuat === 'excel' ? 'Đang xuất…' : 'Xuất Excel'}</button>
        <button type="button" className="btn" onClick={() => xuat(locExcel, 'pdf')} disabled={!!dangXuat || khoangSai} title="Tải file PDF (để in) gồm cả 7 báo cáo, cùng khoảng và số liệu với Excel">{dangXuat === 'pdf' ? 'Đang xuất…' : 'Xuất PDF'}</button>
      </form>

      {khoangSai && <div className="banner banner-loi" role="alert"><span>“Từ năm” đang sau “Đến năm”.</span></div>}
      {bc.error && <div className="banner banner-loi" role="alert"><span>{thongBaoLoi(bc.error)}</span><button type="button" className="link-nut" onClick={bc.reload}>Thử lại</button></div>}
      <div className={bc.loading && bc.data ? 'dang-tai' : undefined} aria-busy={bc.loading} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <ChiSo muc={[
          { nhan: `${laThu ? 'Tổng thu' : 'Tổng số ly'} (trong danh sách)`, giaTri: hien(tongTat), phu: xemD === 'nam' ? `Năm ${phamVi}` : `Năm ${namD}` },
          { nhan: `${xemD === 'thang' ? 'Tháng' : xemD === 'quy' ? 'Quý' : 'Năm'} bán tốt nhất`, giaTri: tot1 >= 0 && ds.length ? cot[tot1].dai : '—', phu: tot1 >= 0 && ds.length ? hien(tot[tot1]) : undefined },
          { nhan: `${laThu ? 'Thu' : 'Bán'} nhiều nhất`, giaTri: ds[0]?.ten_san_pham ?? '—', phu: ds[0] ? hien(tongSp(ds[0])) : undefined },
        ]} />
        {!ds.length ? <div className="the bang-rong">{bc.data ? `Chưa có sản phẩm nào được bán trong ${xemD === 'nam' ? 'các năm' : `năm ${namD}`}. Thử chọn năm khác.` : 'Đang tải…'}</div> : (
          <div className={`hai-cot bc-sp bc-sp-ky${xemD === 'thang' ? ' bc-sp-doc' : ''}`}>
            <section className="the bd-the" aria-label={tuaDe}>
              <h2 className="bc-sp-tieu-de">{tuaDe}</h2>
              <div className="bang-boc">
                <table className="bang bang-nho" aria-label={tuaDe}>
                  <thead><tr><th scope="col">Hạng</th><th scope="col">Sản phẩm</th>{cot.map(c => <th key={c.ky} scope="col" className="phai">{c.nhan}{c.dang ? '*' : ''}</th>)}<th scope="col" className="phai bc-tc">Tổng cộng</th></tr></thead>
                  <tbody>
                    {ds.map((s, r) => (
                      <tr key={s.ma_san_pham} className={noiBat === r ? 'bc-re' : undefined} onMouseEnter={() => setNoiBat(r)} onMouseLeave={() => setNoiBat(-1)}>
                        <td>{r + 1}</td>
                        <td><span className="bc-cham" style={hinhMau(r)} aria-hidden="true" /><strong>{s.ten_san_pham}</strong></td>
                        {cot.map((c, i) => <td key={c.ky} className="phai">{hienBang(gt(s, i))}</td>)}
                        <td className="phai bc-tc"><strong>{hienBang(tongSp(s))}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colSpan={2}>Tổng cộng</th>
                      {cot.map((c, i) => <td key={c.ky} className="phai"><strong>{hienBang(tongCot(i))}</strong></td>)}
                      <td className="phai">{hienBang(tongTat)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="goi-y">Xếp theo tổng {xemD === 'nam' ? 'các năm' : `cả năm ${namD}`} (đã trừ khuyến mãi), chỉ tính hóa đơn đã thanh toán.{coDang ? ' Kỳ có dấu * chưa kết thúc nên số liệu còn tăng.' : ''}</p>
            </section>
            <section className="the bd-the" aria-label={`Biểu đồ cột: ${tuaDeBd}`}>
              <h2 className="bc-sp-tieu-de">{tuaDeBd}</h2>
              <CotChart rong={xemD === 'thang' ? 1180 : 480} ky={ky} chuoi={chuoi} moTa={moTa} noiBat={noiBat} onNoiBat={setNoiBat} dinhDangTruc={laThu ? undefined : soGon} rongCotToiDa={xemD === 'nam' ? 26 : undefined} />
              <ul className="bd-chu-giai" aria-label="Chú giải sản phẩm">
                {ds.map((s, r) => <li key={s.ma_san_pham} onMouseEnter={() => setNoiBat(r)} onMouseLeave={() => setNoiBat(-1)} style={noiBat === r ? { fontWeight: 700 } : undefined}><i style={hinhMau(r)} />{r + 1}. {s.ten_san_pham}</li>)}
              </ul>
              <p className="goi-y">Mỗi nhóm cột là một {TEN_XEM[xemD]}; trong nhóm, các cột theo thứ tự hạng 1 → {ds.length} như bảng. Rê chuột vào cột, dòng bảng hoặc chú giải để so sánh.{coDang ? ' * = chưa kết thúc.' : ''}</p>
            </section>
          </div>
        )}
      </div>
    </>
  );
}

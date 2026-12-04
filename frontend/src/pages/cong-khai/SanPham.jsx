// Trang Sản phẩm của khách (/san-pham): tìm kiếm, lọc theo danh mục, lọc nâng cao (khoảng giá, còn hàng, đang giảm giá), sắp xếp, phân trang.
// Mọi bộ lọc nằm trên địa chỉ trang (?q=&dm=&gia_tu=...) nên F5, nút Quay lại và gửi link đều giữ nguyên kết quả.
import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { timSanPham } from '../../api/cong-khai.api.js';
import { AnhSp, PhanTrang, Tien, soTien, useNapPhong, useThongBao } from './chung.jsx';
import { themVaoGio } from './gio.js';

const MOI_TRANG = 12;
const SAP_XEP = [['mac_dinh', 'Mặc định'], ['gia_tang', 'Giá thấp đến cao'], ['gia_giam', 'Giá cao đến thấp'], ['ten_az', 'Tên A đến Z'], ['ten_za', 'Tên Z đến A'], ['giam_nhieu', 'Giảm giá nhiều nhất']];
const KHOANG_GIA = [['Tất cả', '', ''], ['Dưới 30.000₫', '', 29999], ['30.000₫ đến 40.000₫', 30000, 40000], ['Trên 40.000₫', 40001, '']];
const iconTim = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>;
const iconCong = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;

export default function SanPham() {
  useNapPhong('Sản phẩm');
  const { khach, moDangNhap } = useOutletContext();
  const [sp, setSp] = useSearchParams();
  const [kq, setKq] = useState(null);                 // { data, tong_so_ban_ghi, danh_muc, khoang_gia }
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState('');
  const [thongBao, HopThongBao] = useThongBao();

  const q = sp.get('q') || '';
  const dm = sp.get('dm') || '';                  // nhiều loại: "1,3,4" (link cũ ?dm=3 vẫn đúng)
  const dsDm = [...new Set(dm.split(',').filter(x => /^\d+$/.test(x)))];
  const giaTu = sp.get('gia_tu') || '';
  const giaDen = sp.get('gia_den') || '';
  const conHang = sp.get('con_hang') === '1';
  const giamGia = sp.get('giam_gia') === '1';
  const sx = sp.get('sx') || 'mac_dinh';
  const trang = Math.max(1, parseInt(sp.get('trang'), 10) || 1);
  const soLocNangCao = [giaTu, giaDen, conHang, giamGia].filter(Boolean).length;
  const [moNangCao, setMoNangCao] = useState(soLocNangCao > 0);
  const [oTim, setOTim] = useState(q);
  const [oGia, setOGia] = useState({ tu: giaTu, den: giaDen });

  // đổi bộ lọc: ghi lên địa chỉ trang, về trang 1 (trừ khi đổi chính số trang)
  const dat = (patch, { thay = false } = {}) => {
    const n = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => { if (v === '' || v === false || v == null || v === 'mac_dinh') n.delete(k); else n.set(k, v === true ? '1' : v); });
    if (!('trang' in patch)) n.delete('trang');
    setSp(n, { replace: thay });
  };
  // gõ tìm kiếm: đợi 300ms rồi mới lọc; địa chỉ đổi từ nơi khác (Quay lại, Xóa bộ lọc) thì ô nhập theo
  const lanDau = useRef(true);
  useEffect(() => {
    if (lanDau.current) { lanDau.current = false; return undefined; }
    if (oTim.trim() === q) return undefined;
    const t = setTimeout(() => dat({ q: oTim.trim() }, { thay: true }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oTim]);
  useEffect(() => { setOTim(cur => (cur.trim() === q ? cur : q)); }, [q]);
  useEffect(() => { setOGia({ tu: giaTu, den: giaDen }); }, [giaTu, giaDen]);

  const khoa = sp.toString();
  const [lanTai, setLanTai] = useState(0);
  useEffect(() => {
    let huy = false;
    setDangTai(true);
    timSanPham({ tu_khoa: q, ma_danh_muc: dsDm.join(','), gia_tu: giaTu, gia_den: giaDen, chi_con_hang: conHang, chi_giam_gia: giamGia, sap_xep: sx === 'mac_dinh' ? '' : sx, trang, moi_trang: MOI_TRANG })
      .then(r => { if (!huy) { setKq(r); setLoi(''); } })
      .catch(e => { if (!huy) setLoi(e.message || 'Không tải được danh sách sản phẩm'); })
      .finally(() => { if (!huy) setDangTai(false); });
    return () => { huy = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [khoa, lanTai]);

  const apDungGia = e => {
    e?.preventDefault();
    let tu = oGia.tu.trim(); let den = oGia.den.trim();
    if (tu !== '' && den !== '' && Number(tu) > Number(den)) [tu, den] = [den, tu];
    dat({ gia_tu: tu, gia_den: den });
  };
  const xoaLoc = () => { setSp(new URLSearchParams()); setOTim(''); };
  const bat = ma => dsDm.includes(String(ma));
  const doiDm = ma => dat({ dm: (bat(ma) ? dsDm.filter(x => x !== String(ma)) : [...dsDm, String(ma)]).join(',') });
  const coLoc = q || dsDm.length > 0 || soLocNangCao > 0 || sx !== 'mac_dinh';

  const them = s => {
    if (!s.con_hang) return;
    if (!khach) return moDangNhap('Vui lòng đăng nhập để thêm món vào giỏ hàng.');
    themVaoGio(s.ma_san_pham, 1);
    thongBao(`Đã thêm ${s.ten_san_pham} vào giỏ hàng`);
  };

  const ds = kq?.data ?? [];
  const tong = kq?.tong_so_ban_ghi ?? 0;
  const tenDm = (kq?.danh_muc ?? []).filter(d => bat(d.ma_danh_muc)).map(d => d.ten_danh_muc).join(', ');
  return (
    <>
      <h1 className="kt-h1">Sản phẩm</h1>

      <div className="kt-cong-cu">
        <label className="bw-find kt-tim">{iconTim}
          <input type="search" value={oTim} onChange={e => setOTim(e.target.value)} placeholder="Tìm theo tên, mô tả hoặc loại món" aria-label="Tìm sản phẩm" />
        </label>
        <button type="button" className={`bw-tab kt-loc-nut${moNangCao ? ' is-on' : ''}`} aria-expanded={moNangCao} aria-controls="kt-nang-cao" onClick={() => setMoNangCao(v => !v)}>
          Lọc nâng cao{soLocNangCao > 0 ? ` (${soLocNangCao})` : ''}
        </button>
        <label className="kt-chon">
          <span>Sắp xếp</span>
          <select value={sx} onChange={e => dat({ sx: e.target.value })}>
            {SAP_XEP.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </label>
      </div>

      <div className="bw-tabs kt-danh-muc" role="group" aria-label="Danh mục (chọn được nhiều loại)">
        <button type="button" className={`bw-tab${!dsDm.length ? ' is-on' : ''}`} aria-pressed={!dsDm.length} onClick={() => dat({ dm: '' })}>Tất cả</button>
        {(kq?.danh_muc ?? []).map(d => (
          <button type="button" key={d.ma_danh_muc} className={`bw-tab${bat(d.ma_danh_muc) ? ' is-on' : ''}`} aria-pressed={bat(d.ma_danh_muc)}
                  onClick={() => doiDm(d.ma_danh_muc)}>{d.ten_danh_muc} <span className="kt-dem">{d.so_san_pham}</span></button>
        ))}
      </div>

      {moNangCao && (
        <form id="kt-nang-cao" className="kt-nang-cao" onSubmit={apDungGia}>
          <fieldset>
            <legend>Khoảng giá (đã tính khuyến mãi)</legend>
            <div className="kt-gia">
              <input inputMode="numeric" min="0" type="number" value={oGia.tu} onChange={e => setOGia(g => ({ ...g, tu: e.target.value }))} placeholder="Từ" aria-label="Giá từ" />
              <span aria-hidden="true">đến</span>
              <input inputMode="numeric" min="0" type="number" value={oGia.den} onChange={e => setOGia(g => ({ ...g, den: e.target.value }))} placeholder="Đến" aria-label="Giá đến" />
              <button type="submit" className="bw-tab">Áp dụng</button>
            </div>
            <div className="bw-tabs kt-nhanh">
              {KHOANG_GIA.map(([t, tu, den]) => (
                <button type="button" key={t} className={`bw-tab${String(tu) === giaTu && String(den) === giaDen ? ' is-on' : ''}`} onClick={() => dat({ gia_tu: tu, gia_den: den })}>{t}</button>
              ))}
            </div>
            {kq?.khoang_gia && kq.khoang_gia.max > 0 && <p className="kt-goi-y">Menu hiện có giá từ {soTien(kq.khoang_gia.min)}₫ đến {soTien(kq.khoang_gia.max)}₫.</p>}
          </fieldset>
          <fieldset>
            <legend>Tình trạng</legend>
            <label className="kt-tick"><input type="checkbox" checked={conHang} onChange={e => dat({ con_hang: e.target.checked })} /> Chỉ món còn hàng</label>
            <label className="kt-tick"><input type="checkbox" checked={giamGia} onChange={e => dat({ giam_gia: e.target.checked })} /> Chỉ món đang giảm giá</label>
          </fieldset>
        </form>
      )}

      <div className="kt-ket-qua" aria-live="polite">
        <span>{dangTai && !kq ? 'Đang tải…' : loi && !kq ? '' : `${tong} sản phẩm${tenDm ? ` trong ${tenDm}` : ''}${q ? ` cho “${q}”` : ''}`}</span>
        {coLoc && <button type="button" className="bw-link" onClick={xoaLoc}>Xóa bộ lọc</button>}
      </div>

      {loi && <div className="bw-empty">{loi} <button type="button" className="bw-tab" style={{ marginLeft: 10 }} onClick={() => setLanTai(n => n + 1)}>Thử lại</button></div>}
      {!loi && !dangTai && ds.length === 0 && (
        <div className="bw-empty">Không có sản phẩm nào khớp.{coLoc && <> <button type="button" className="bw-link" onClick={xoaLoc}>Xóa bộ lọc</button> để xem toàn bộ menu.</>}</div>
      )}
      <div className={`bw-grid kt-luoi${dangTai && kq ? ' dang-tai' : ''}`}>
        {ds.map(s => (
          <article key={s.ma_san_pham} className={`bw-card kt-the${s.con_hang ? '' : ' is-het'}`}>
            {s.co_giam_gia && <span className="bw-badge">Giảm giá</span>}
            <Link to={`/san-pham/${s.ma_san_pham}`} className="kt-the-lk" aria-label={`Xem chi tiết ${s.ten_san_pham}`}>
              <AnhSp sp={s} />
              <div><div className="bw-card-cat">{s.ten_danh_muc}</div><h2 className="bw-card-name">{s.ten_san_pham}</h2></div>
              {s.mo_ta && <p className="kt-mota">{s.mo_ta}</p>}
            </Link>
            <div className="bw-card-foot">
              <div className="bw-price"><Tien v={s.gia_sau_giam} />{s.co_giam_gia && <s><Tien v={s.gia_ban} /></s>}</div>
              {s.con_hang
                ? <button type="button" className="bw-add" aria-label={`Thêm ${s.ten_san_pham} vào giỏ`} onClick={() => them(s)}>{iconCong}</button>
                : <span className="bw-card-cat">Hết hàng</span>}
            </div>
          </article>
        ))}
      </div>
      <PhanTrang trang={trang} moiTrang={MOI_TRANG} tong={tong} onDoi={n => { dat({ trang: n }); window.scrollTo({ top: 0 }); }} />
      <HopThongBao />
    </>
  );
}

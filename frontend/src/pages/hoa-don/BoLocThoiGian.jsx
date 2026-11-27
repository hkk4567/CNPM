// Bộ lọc thời gian riêng của trang Hóa đơn: nút chọn Năm / Quý / Tháng / Từ ngày – đến ngày. Mặc định là năm hiện hành (xem locMacDinh).
// gia_tri = loc của utils/khoang-thoi-gian.js; onDoi(locMoi). Chỉ giữ giao diện, phép tính khoảng ngày nằm ở utils (có unit test).
const KIEU = [['nam', 'Năm'], ['quy', 'Quý'], ['thang', 'Tháng'], ['khoang', 'Từ ngày – đến ngày']];

export default function BoLocThoiGian({ gia_tri: g, onDoi, namHienTai, loi }) {
  const dat = phan => onDoi({ ...g, ...phan });
  const dsNam = []; for (let n = namHienTai; n >= namHienTai - 9; n--) dsNam.push(n);
  if (!dsNam.includes(g.nam)) dsNam.push(g.nam);
  const chonNam = (
    <div>
      <label htmlFor="hd-nam" className="sr-only">Năm</label>
      <select id="hd-nam" className="o-nhap" value={g.nam} onChange={e => dat({ nam: Number(e.target.value) })}>
        {dsNam.map(n => <option key={n} value={n}>Năm {n}</option>)}
      </select>
    </div>
  );
  return (
    <>
      <div className="hang-nut" role="group" aria-label="Xem theo" style={{ gap: 8 }}>
        {KIEU.map(([k, ten]) => (
          <button key={k} type="button" className={`btn btn-sm${g.kieu === k ? ' btn-primary' : ''}`} aria-pressed={g.kieu === k} onClick={() => dat({ kieu: k })}>{ten}</button>
        ))}
      </div>
      {g.kieu === 'quy' && (
        <div>
          <label htmlFor="hd-quy" className="sr-only">Quý</label>
          <select id="hd-quy" className="o-nhap" value={g.quy} onChange={e => dat({ quy: Number(e.target.value) })}>
            {[1, 2, 3, 4].map(q => <option key={q} value={q}>Quý {q}</option>)}
          </select>
        </div>
      )}
      {g.kieu === 'thang' && (
        <div>
          <label htmlFor="hd-thang" className="sr-only">Tháng</label>
          <select id="hd-thang" className="o-nhap" value={g.thang} onChange={e => dat({ thang: Number(e.target.value) })}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(t => <option key={t} value={t}>Tháng {t}</option>)}
          </select>
        </div>
      )}
      {g.kieu !== 'khoang' && chonNam}
      {g.kieu === 'khoang' && (
        <>
          <div>
            <label htmlFor="hd-tu" className="sr-only">Từ ngày</label>
            <input id="hd-tu" className="o-nhap" type="date" value={g.tu} onChange={e => dat({ tu: e.target.value })} aria-invalid={Boolean(loi)} />
          </div>
          <span aria-hidden="true">→</span>
          <div>
            <label htmlFor="hd-den" className="sr-only">Đến ngày</label>
            <input id="hd-den" className="o-nhap" type="date" value={g.den} onChange={e => dat({ den: e.target.value })} aria-invalid={Boolean(loi)} />
          </div>
        </>
      )}
    </>
  );
}

// Tìm nâng cao cho khuyến mãi hóa đơn / voucher. Các điều kiện kết hợp bằng VÀ; chỉ áp dụng khi bấm "Tìm" (giống bộ lọc tổng tiền ở Hóa đơn).
// Toán tử gửi lên máy chủ bằng tên (gt >, lt <, gte ≥, lte ≤, eq =).
import { useState } from 'react';

const TOAN_TU = [['gte', '≥'], ['gt', '>'], ['eq', '='], ['lte', '≤'], ['lt', '<']];
export const LOC_TRONG = { q: '', trang_thai: '', loai_giam: '', gioi_han: '', gtOp: 'gte', gt: '', ttOp: 'gte', tt: '', luotOp: 'gte', luot: '', tu: '', den: '' };

const soHopLe = v => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0);

// Đổi ô nhập -> tham số API (bỏ ô trống)
export function thanhThamSo(f) {
  const t = {};
  if (f.q.trim()) t.q = f.q.trim();
  if (f.trang_thai) t.trang_thai = f.trang_thai;
  if (f.loai_giam) t.loai_giam = f.loai_giam;
  if (f.gioi_han) t.gioi_han = f.gioi_han;
  if (f.gt !== '') { t.gia_tri_giam_toan_tu = f.gtOp; t.gia_tri_giam = Number(f.gt); }
  if (f.tt !== '') { t.don_toi_thieu_toan_tu = f.ttOp; t.don_toi_thieu = Number(f.tt); }
  if (f.luot !== '') { t.so_luot_dung_toan_tu = f.luotOp; t.so_luot_dung = Number(f.luot); }
  if (f.tu) t.hieu_luc_tu = f.tu;
  if (f.den) t.hieu_luc_den = f.den;
  return t;
}
export const demDieuKien = f => Object.keys(thanhThamSo(f)).filter(k => !k.endsWith('_toan_tu')).length;

function SoSanh({ id, nhan, op, so, onOp, onSo, goiY, loi }) {
  return (
    <div className="truong">
      <label htmlFor={id} className="nhan">{nhan}</label>
      <div style={{ display: 'flex', gap: 6 }}>
        <select aria-label={`Toán tử của ${nhan}`} className="o-nhap" style={{ width: 70 }} value={op} onChange={e => onOp(e.target.value)}>
          {TOAN_TU.map(([v, k]) => <option key={v} value={v}>{k}</option>)}
        </select>
        <input id={id} className="o-nhap" style={{ minWidth: 0, width: 130 }} type="number" inputMode="decimal" min="0" step="any" placeholder={goiY} value={so} onChange={e => onSo(e.target.value)} aria-invalid={loi ? 'true' : undefined} />
      </div>
      {loi && <span className="loi-truong" role="alert">{loi}</span>}
    </div>
  );
}

export default function BoLocUuDai({ coCode, daLoc, soDieuKien, onTim, onXoa }) {
  const [f, setF] = useState(daLoc);
  const dat = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  const loi = {
    gt: soHopLe(f.gt) ? '' : 'Nhập số không âm', tt: soHopLe(f.tt) ? '' : 'Nhập số không âm', luot: soHopLe(f.luot) ? '' : 'Nhập số không âm',
    ngay: f.tu && f.den && f.tu > f.den ? 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc' : '',
  };
  const coLoi = Object.values(loi).some(Boolean);
  const donVi = f.loai_giam === 'phan_tram' ? 'VD: 10 (%)' : f.loai_giam === 'so_tien' ? 'VD: 20000 (đồng)' : 'Chọn loại giảm để rõ đơn vị';
  const tim = e => { e.preventDefault(); if (!coLoi) onTim(f); };
  const xoa = () => { setF(LOC_TRONG); onXoa(); };

  return (
    <form className="the" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }} onSubmit={tim} aria-label="Tìm nâng cao">
      <div className="bo-loc" style={{ alignItems: 'flex-end' }}>
        <div className="truong" style={{ flex: '1 1 240px' }}>
          <label htmlFor="loc-q" className="nhan">Từ khóa</label>
          <input id="loc-q" className="o-nhap" type="search" placeholder={coCode ? 'Mã code hoặc tên voucher' : 'Tên khuyến mãi'} value={f.q} onChange={dat('q')} />
        </div>
        <div className="truong">
          <label htmlFor="loc-tt" className="nhan">Trạng thái</label>
          <select id="loc-tt" className="o-nhap" value={f.trang_thai} onChange={dat('trang_thai')}>
            <option value="">Mọi trạng thái</option><option value="dang_chay">Đang chạy</option><option value="sap_dien_ra">Sắp diễn ra</option><option value="het_han">Hết hạn</option>
          </select>
        </div>
        <div className="truong">
          <label htmlFor="loc-loai" className="nhan">Loại giảm</label>
          <select id="loc-loai" className="o-nhap" value={f.loai_giam} onChange={dat('loai_giam')}>
            <option value="">Cả hai loại</option><option value="phan_tram">Theo phần trăm</option><option value="so_tien">Theo số tiền</option>
          </select>
        </div>
        {coCode && (
          <div className="truong">
            <label htmlFor="loc-gh" className="nhan">Giới hạn lượt</label>
            <select id="loc-gh" className="o-nhap" value={f.gioi_han} onChange={dat('gioi_han')}>
              <option value="">Tất cả</option><option value="khach">Có giới hạn theo khách</option><option value="tong">Có giới hạn tổng lượt</option><option value="khong">Không giới hạn</option>
            </select>
          </div>
        )}
      </div>
      <div className="bo-loc" style={{ alignItems: 'flex-start', gap: 16 }}>
        <SoSanh id="loc-gt" nhan="Giá trị giảm" op={f.gtOp} so={f.gt} onOp={v => setF(x => ({ ...x, gtOp: v }))} onSo={v => setF(x => ({ ...x, gt: v }))} goiY={donVi} loi={loi.gt} />
        <SoSanh id="loc-min" nhan="Đơn tối thiểu (đồng)" op={f.ttOp} so={f.tt} onOp={v => setF(x => ({ ...x, ttOp: v }))} onSo={v => setF(x => ({ ...x, tt: v }))} goiY="VD: 100000" loi={loi.tt} />
        <SoSanh id="loc-luot" nhan="Lượt đã dùng" op={f.luotOp} so={f.luot} onOp={v => setF(x => ({ ...x, luotOp: v }))} onSo={v => setF(x => ({ ...x, luot: v }))} goiY="VD: 0" loi={loi.luot} />
        <div className="truong">
          <span className="nhan" id="loc-hl">Có hiệu lực trong khoảng</span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }} role="group" aria-labelledby="loc-hl">
            <input aria-label="Từ ngày" className="o-nhap" type="date" style={{ width: 150 }} value={f.tu} onChange={dat('tu')} />
            <span aria-hidden="true">–</span>
            <input aria-label="Đến ngày" className="o-nhap" type="date" style={{ width: 150 }} value={f.den} onChange={dat('den')} />
          </div>
          {loi.ngay && <span className="loi-truong" role="alert">{loi.ngay}</span>}
        </div>
      </div>
      <div className="hang-nut" style={{ alignItems: 'center' }}>
        <button type="submit" className="btn btn-primary" disabled={coLoi}>Tìm</button>
        <button type="button" className="btn" onClick={xoa} disabled={!soDieuKien && !demDieuKien(f)}>Xóa bộ lọc</button>
        {soDieuKien > 0 && <span className="goi-y">Đang áp dụng {soDieuKien} điều kiện</span>}
      </div>
    </form>
  );
}

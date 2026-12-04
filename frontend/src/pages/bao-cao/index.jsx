// Màn Báo cáo (BC-01..BC-06): 6 tab, một hàng bộ lọc chung phía trên (áp cho mọi số liệu bên dưới), bấm "Xem báo cáo" mới tải lại.
// Bộ lọc nằm ở đây (không ở từng tab) nên đổi tab vẫn giữ nguyên khoảng ngày. Bộ lọc thời gian là BoLocThoiGian DÙNG CHUNG với trang Hóa đơn (mặc định năm hiện hành).
import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { xuatExcel, xuatPdf } from '../../api/bao-cao.api.js';
import { luuBlob } from '../../utils/tai-xuong.js';
import { thongBaoLoi } from '../../utils/loi.js';
import { NoiDungTab, VienTab } from '../../components/TabAn.jsx';
import DoanhThu from './DoanhThu.jsx';
import ChiPhiDoanhThu from './ChiPhiDoanhThu.jsx';
import XepHang, { CAU_HINH } from './XepHang.jsx';
import SanPhamTop from './SanPhamTop.jsx';
import BoLocThoiGian from '../../components/BoLocThoiGian.jsx';
import { locMacDinh, tinhKhoang } from '../../utils/khoang-thoi-gian.js';
import { homNay } from '../../utils/format.js';

const TAB = [
  { khoa: 'doanh-thu', nhan: 'Doanh thu', nhom: true, Tab: DoanhThu },
  { khoa: 'san-pham', nhan: 'Sản phẩm', rieng: true, Tab: SanPhamTop },   // rieng: tab có bộ lọc riêng (Tháng/Quý/Năm), không dùng bộ lọc ngày chung
  { khoa: 'danh-muc', nhan: 'Theo danh mục', Tab: XepHang, cauHinh: 'danh-muc' },
  { khoa: 'thanh-toan', nhan: 'Phương thức thanh toán', Tab: XepHang, cauHinh: 'thanh-toan' },
  { khoa: 'chi-phi', nhan: 'Chi phí nhập và doanh thu', nhom: true, Tab: ChiPhiDoanhThu },
  { khoa: 'nhan-vien', nhan: 'Theo nhân viên', Tab: XepHang, cauHinh: 'nhan-vien' },
  { khoa: 'khach-hang', nhan: 'Khách hàng', top: true, Tab: XepHang, cauHinh: 'khach-hang' },
];

export default function BaoCao() {
  const { tab = 'doanh-thu' } = useParams();
  const hienTai = TAB.find(t => t.khoa === tab);
  const [nhap, setNhap] = useState(() => ({ thoiGian: locMacDinh(homNay()), nhom: 'thang', top: '10' })); // ô đang gõ (cả năm nên mặc định gom theo tháng)
  const [ap, setAp] = useState(nhap);                                                                   // bộ lọc đã bấm "Xem báo cáo"
  const [dangXuat, setDangXuat] = useState(false);
  const [loiXuat, setLoiXuat] = useState(null);
  if (!hienTai) return <Navigate to="/bao-cao" replace />;
  const sai = tinhKhoang(nhap.thoiGian).sai;
  const dat = k => e => setNhap(x => ({ ...x, [k]: e.target.value }));
  const kh = tinhKhoang(ap.thoiGian);
  const loc = { tu_ngay: kh.tu_ngay, den_ngay: kh.den_ngay, nhom: ap.nhom, top: ap.top };
  const { Tab } = hienTai;

  // Xuất Excel hoặc PDF theo bộ lọc ĐÃ ÁP (đúng số đang xem), gồm đủ 7 báo cáo; hai định dạng cùng một luồng, cùng số liệu. Tab có bộ lọc riêng (Sản phẩm) tự truyền khoảng của nó.
  async function xuat(locXuat = loc, dinhDang = 'excel') {
    setDangXuat(dinhDang); setLoiXuat(null);
    try { const { blob, tenFile } = await (dinhDang === 'pdf' ? xuatPdf : xuatExcel)(locXuat); luuBlob(blob, tenFile); }
    catch (e) { setLoiXuat(thongBaoLoi(e)); }
    finally { setDangXuat(false); }
  }

  return (
    <>
      <div className="dau-trang"><div><h1>Báo cáo</h1><p>Chỉ tính các hóa đơn đã thanh toán, theo ngày thanh toán.</p></div></div>

      <nav className="the-tab" aria-label="Các báo cáo">
        {TAB.map(t => <VienTab key={t.khoa} ma={`bao-cao/${t.khoa}`} to={t.khoa === 'doanh-thu' ? '/bao-cao' : `/bao-cao/${t.khoa}`} dangChon={t.khoa === tab}>{t.nhan}</VienTab>)}
      </nav>

      <NoiDungTab ma={`bao-cao/${tab}`}>
      {!hienTai.rieng && <form className="bo-loc bo-loc-bc" onSubmit={e => { e.preventDefault(); if (!sai) setAp(nhap); }} noValidate>
        <BoLocThoiGian tiento="bc" gia_tri={nhap.thoiGian} onDoi={t => setNhap(x => ({ ...x, thoiGian: t }))} namHienTai={Number(homNay().slice(0, 4))} loi={sai} />
        {hienTai.nhom && (
          <fieldset className="truong" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="nhan" style={{ padding: 0, marginBottom: 8 }}>Gom theo</legend>
            <div className="nhom-radio-dong">
              {[['ngay', 'Ngày'], ['tuan', 'Tuần'], ['thang', 'Tháng'], ['quy', 'Quý'], ['nam', 'Năm']].map(([v, t]) => <label key={v}><input type="radio" name="bc-nhom" value={v} checked={nhap.nhom === v} onChange={dat('nhom')} />{t}</label>)}
            </div>
          </fieldset>
        )}
        {hienTai.top && (
          <div className="truong">
            <label htmlFor="bc-top">Hiển thị</label>
            <select id="bc-top" className="o-nhap" value={nhap.top} onChange={dat('top')}>{['5', '10', '20', '50'].map(n => <option key={n} value={n}>Top {n}</option>)}</select>
          </div>
        )}
        <button type="submit" className="btn btn-primary" disabled={!!sai}>Xem báo cáo</button>
        <button type="button" className="btn" onClick={() => xuat()} disabled={!!dangXuat} title="Tải file Excel gồm cả 7 báo cáo theo bộ lọc đang xem">{dangXuat === 'excel' ? 'Đang xuất…' : 'Xuất Excel'}</button>
        <button type="button" className="btn" onClick={() => xuat(loc, 'pdf')} disabled={!!dangXuat} title="Tải file PDF (để in) gồm cả 7 báo cáo, cùng số liệu với Excel">{dangXuat === 'pdf' ? 'Đang xuất…' : 'Xuất PDF'}</button>
      </form>}
      {loiXuat && <div className="banner banner-loi" role="alert"><span>Không xuất được file: {loiXuat}</span></div>}
      {!hienTai.rieng && sai && <div className="banner banner-loi" role="alert">“Từ ngày” đang sau “Đến ngày”.</div>}
      {!hienTai.rieng && <p className="goi-y" style={{ marginTop: -8 }}>Đang xem: {kh.nhan}. Khoảng tự chọn để trống một hoặc cả hai ngày = không giới hạn đầu đó.</p>}

      <Tab key={tab} loc={loc} nhanKhoang={kh.nhan} xuat={xuat} dangXuat={dangXuat} cauHinh={hienTai.cauHinh ? CAU_HINH[hienTai.cauHinh] : undefined} />
      </NoiDungTab>
    </>
  );
}

// SP-07: nhập sản phẩm từ file Excel. Chọn file -> tự kiểm tra (xem trước, chưa ghi gì) -> bấm "Nhập" mới ghi.
// Có dòng lỗi thì không nhập được (tất cả hoặc không gì cả): sửa file rồi chọn lại.
import { useRef, useState } from 'react';
import Dialog from '../../components/Dialog.jsx';
import { xemTruocNhapExcel, nhapSanPhamExcel, taiMauNhapExcel } from '../../api/san-pham.api.js';
import { luuBlob } from '../../utils/tai-xuong.js';
import { soThuong, tien } from '../../utils/format.js';
import { thongBaoLoi } from '../../utils/loi.js';

const NHAN_HD = { them: 'Thêm mới', cap_nhat: 'Cập nhật', bo_qua: 'Bỏ qua (đã có)', loi: 'Lỗi' };

export default function NhapExcelDialog({ onDaNhap, onDong }) {
  const [file, setFile] = useState(null);
  const [trung, setTrung] = useState('bo_qua');
  const [kq, setKq] = useState(null);       // kết quả xem trước hoặc kết quả nhập
  const [loi, setLoi] = useState('');
  const [ban, setBan] = useState(false);
  const lan = useRef(0);                    // bỏ kết quả của lần kiểm tra cũ nếu người dùng đổi file / lựa chọn giữa chừng

  async function kiemTra(f, t) {
    const n = ++lan.current;
    setBan(true); setLoi(''); setKq(null);
    try { const r = await xemTruocNhapExcel(f, t); if (n === lan.current) setKq(r); }
    catch (e) { if (n === lan.current) setLoi(thongBaoLoi(e)); }
    finally { if (n === lan.current) setBan(false); }
  }
  const chonFile = e => { const f = e.target.files?.[0] ?? null; setFile(f); if (f) kiemTra(f, trung); else { setKq(null); setLoi(''); } };
  const doiTrung = e => { setTrung(e.target.value); if (file) kiemTra(file, e.target.value); };

  async function nhap() {
    setBan(true); setLoi('');
    try { const r = await nhapSanPhamExcel(file, trung); setKq(r); if (r.da_nhap) await onDaNhap(); }
    catch (e) { setLoi(thongBaoLoi(e)); }
    finally { setBan(false); }
  }
  async function taiMau() {
    setLoi('');
    try { const { blob, tenFile } = await taiMauNhapExcel(); luuBlob(blob, tenFile); } catch (e) { setLoi(thongBaoLoi(e)); }
  }

  const xong = kq?.da_nhap === true;
  const lamDuoc = kq && !xong && kq.so_loi === 0 && kq.se_them + kq.se_cap_nhat > 0;

  return (
    <Dialog tieuDe="Nhập sản phẩm từ Excel" onDong={onDong} rong>
      {loi && <div className="banner banner-loi" role="alert">{loi}</div>}

      {!xong && (
        <>
          <p className="goi-y">Cột: <strong>Danh mục</strong>, <strong>Tên sản phẩm</strong>, <strong>Giá bán</strong> (bắt buộc), Trạng thái, Mô tả. Danh mục chưa có sẽ được tạo mới. Tối đa 500 dòng.</p>
          <div className="hang-nut" style={{ alignItems: 'center' }}>
            <button type="button" className="btn btn-sm" onClick={taiMau}>Tải file mẫu</button>
            <input type="file" aria-label="Chọn file Excel" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={chonFile} disabled={ban} data-autofocus />
          </div>
          <div className="truong" style={{ marginTop: 12 }}>
            <label htmlFor="nx-trung">Sản phẩm đã có (cùng danh mục và tên)</label>
            <select id="nx-trung" className="o-nhap" value={trung} onChange={doiTrung} disabled={ban}>
              <option value="bo_qua">Bỏ qua, giữ nguyên</option>
              <option value="cap_nhat">Cập nhật giá, mô tả, trạng thái</option>
            </select>
          </div>
        </>
      )}

      {ban && <p className="goi-y" role="status">{kq ? 'Đang nhập…' : 'Đang kiểm tra file…'}</p>}

      {kq && (
        <>
          <p role="status" style={{ margin: '12px 0 8px' }}>
            {xong ? <strong>Đã nhập xong. </strong> : <strong>Kết quả kiểm tra: </strong>}
            {soThuong(kq.so_dong)} dòng — {xong ? 'đã thêm' : 'sẽ thêm'} <strong>{soThuong(kq.se_them)}</strong>
            {kq.se_cap_nhat > 0 && <>, {xong ? 'đã cập nhật' : 'sẽ cập nhật'} <strong>{soThuong(kq.se_cap_nhat)}</strong></>}
            {kq.bo_qua > 0 && <>, bỏ qua {soThuong(kq.bo_qua)} (đã có)</>}
            {kq.so_loi > 0 && <>, <strong style={{ color: 'var(--loi, #b3261e)' }}>{soThuong(kq.so_loi)} dòng lỗi</strong></>}.
            {kq.danh_muc_moi.length > 0 && <> Danh mục {xong ? 'mới đã tạo' : 'mới sẽ tạo'}: {kq.danh_muc_moi.join(', ')}.</>}
          </p>
          {kq.so_loi > 0 && <div className="banner banner-loi" role="alert">Còn dòng lỗi nên chưa nhập gì cả. Sửa file theo lý do ghi ở từng dòng lỗi rồi chọn lại file.</div>}
          <div style={{ maxHeight: 320, overflow: 'auto' }}>
            <table className="bang bang-nho" aria-label="Kết quả từng dòng">
              <thead><tr><th scope="col">Dòng</th><th scope="col">Danh mục</th><th scope="col">Sản phẩm</th><th scope="col" className="phai">Giá bán</th><th scope="col">Hành động</th></tr></thead>
              <tbody>
                {kq.chi_tiet.map(c => (
                  <tr key={c.so_dong}>
                    <td>{c.so_dong}</td><td>{c.ten_danh_muc}</td><td><strong>{c.ten_san_pham}</strong></td>
                    <td className="phai">{Number.isFinite(c.gia_ban) ? tien(c.gia_ban) : '—'}</td>
                    <td><span className={`chip ${c.hanh_dong === 'loi' ? 'chip-off' : c.hanh_dong === 'bo_qua' ? 'chip-warn' : 'chip-ok'}`}>{NHAN_HD[c.hanh_dong]}</span>{c.loi.length > 0 && <div className="goi-y">{c.loi.join('; ')}</div>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="hang-nut" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        <button type="button" className="btn" onClick={onDong}>{xong ? 'Đóng' : 'Hủy'}</button>
        {!xong && <button type="button" className="btn btn-primary" onClick={nhap} disabled={ban || !lamDuoc}>{lamDuoc ? `Nhập ${soThuong(kq.se_them + kq.se_cap_nhat)} sản phẩm` : 'Nhập'}</button>}
      </div>
    </Dialog>
  );
}

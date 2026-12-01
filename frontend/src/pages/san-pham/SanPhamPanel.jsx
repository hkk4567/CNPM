// Panel bên phải: thêm hoặc sửa một sản phẩm (SP-02, SP-03), cho ngừng bán, xóa (SP-04) và công thức.
import { useEffect, useRef, useState } from 'react';
import { useToast } from '../../components/Toast.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import CongThucEditor from './CongThucEditor.jsx';
import { taoSanPham, suaSanPham, xoaSanPham, datAnhSanPham, xoaAnhSanPham } from '../../api/san-pham.api.js';
import { urlAnh } from '../../api/http.js';
import { loiTheoTruong, thongBaoLoi } from '../../utils/loi.js';

const tuSanPham = sp => (sp
  ? { ten: sp.ten_san_pham, danhMuc: String(sp.ma_danh_muc), gia: String(Number(sp.gia_ban)), trangThai: sp.trang_thai, moTa: sp.mo_ta ?? '' }
  : { ten: '', danhMuc: '', gia: '', trangThai: 'con_ban', moTa: '' });
const MO_TA_TOI_DA = 500;

function kiemTra(f) {
  const l = {};
  if (!f.ten.trim()) l.ten_san_pham = 'Nhập tên sản phẩm';
  else if (f.ten.trim().length > 150) l.ten_san_pham = 'Tên tối đa 150 ký tự';
  if (!f.danhMuc) l.ma_danh_muc = 'Chọn danh mục';
  if (f.gia === '' || Number.isNaN(Number(f.gia))) l.gia_ban = 'Nhập giá bán';
  else if (Number(f.gia) < 0) l.gia_ban = 'Giá bán không được âm';
  if (f.moTa.trim().length > MO_TA_TOI_DA) l.mo_ta = `Mô tả tối đa ${MO_TA_TOI_DA} ký tự`;
  return l;
}

export default function SanPhamPanel({ sanPham, danhMuc, nguyenLieu, onDaLuu, onDaXoa, onDaDoiCongThuc, onDong }) {
  const { thongBao } = useToast();
  const them = !sanPham;
  const [f, setF] = useState(() => tuSanPham(sanPham));
  const [loi, setLoi] = useState({});
  const [loiChung, setLoiChung] = useState('');
  const [ban, setBan] = useState(false);
  const [hoiXoa, setHoiXoa] = useState(false);
  const [anhCho, setAnhCho] = useState(null);       // chế độ THÊM: file đã chọn, tải lên sau khi sản phẩm được tạo
  const [anhXem, setAnhXem] = useState(null);       // địa chỉ xem trước của anhCho
  const oFile = useRef(null);
  useEffect(() => () => { if (anhXem) URL.revokeObjectURL(anhXem); }, [anhXem]);

  // Dữ liệu đã lưu đổi (sau khi lưu / tải lại) thì nạp lại form
  useEffect(() => { setF(tuSanPham(sanPham)); setLoi({}); setLoiChung(''); },
    [sanPham?.ma_san_pham, sanPham?.ten_san_pham, sanPham?.ma_danh_muc, sanPham?.gia_ban, sanPham?.trang_thai, sanPham?.mo_ta]);

  const dat = k => e => setF(x => ({ ...x, [k]: e.target.value }));

  // Kiểm tra sơ bộ ở trình duyệt cho nhanh; backend vẫn kiểm lại bằng byte đầu file.
  function kiemTraFile(file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Chỉ nhận ảnh JPG, PNG hoặc WEBP';
    if (file.size > 2 * 1024 * 1024) return 'Ảnh tối đa 2MB';
    return '';
  }
  async function chonAnh(e) {
    const file = e.target.files?.[0];
    e.target.value = '';                              // cho phép chọn lại đúng file đó lần sau
    if (!file) return;
    const l = kiemTraFile(file);
    if (l) { setLoiChung(l); return; }
    setLoiChung('');
    if (them) { setAnhCho(file); setAnhXem(URL.createObjectURL(file)); return; }
    setBan(true);
    try { const kq = await datAnhSanPham(sanPham.ma_san_pham, file); thongBao('Đã cập nhật ảnh'); onDaLuu(kq); }
    catch (er) { setLoiChung(thongBaoLoi(er)); } finally { setBan(false); }
  }
  async function boAnh() {
    if (them) { setAnhCho(null); setAnhXem(null); return; }
    setBan(true);
    try { const kq = await xoaAnhSanPham(sanPham.ma_san_pham); thongBao('Đã xóa ảnh'); onDaLuu(kq); }
    catch (er) { setLoiChung(thongBaoLoi(er)); } finally { setBan(false); }
  }

  async function luu(du) {
    const l = kiemTra(du);
    setLoi(l); setLoiChung('');
    if (Object.keys(l).length) return;
    setBan(true);
    const body = { ma_danh_muc: Number(du.danhMuc), ten_san_pham: du.ten.trim(), gia_ban: Number(du.gia), trang_thai: du.trangThai, mo_ta: du.moTa.trim() || null };
    try {
      const kq = them ? await taoSanPham(body) : await suaSanPham(sanPham.ma_san_pham, body);
      thongBao(them ? 'Đã thêm sản phẩm' : 'Đã lưu thay đổi');
      let ketQua = kq;
      if (them && anhCho) {
        try { ketQua = await datAnhSanPham(kq.ma_san_pham, anhCho); }
        catch (er) { thongBao(`Đã thêm sản phẩm nhưng chưa tải được ảnh: ${thongBaoLoi(er)}`); }
      }
      onDaLuu(ketQua);
    } catch (e) {
      setLoi(loiTheoTruong(e)); setLoiChung(thongBaoLoi(e));
    } finally { setBan(false); }
  }

  async function xoa() {
    setBan(true);
    try {
      await xoaSanPham(sanPham.ma_san_pham);
      thongBao('Đã xóa sản phẩm');
      setHoiXoa(false);
      onDaXoa();
    } catch (e) {
      setHoiXoa(false);
      setLoiChung(thongBaoLoi(e)); // ví dụ 409 SAN_PHAM_DA_BAN: đã bán thì chỉ được ngừng bán
    } finally { setBan(false); }
  }

  const truong = (k, nhan, noiDung) => (
    <div className="truong">
      <label htmlFor={`sp-${k}`}>{nhan}</label>
      {noiDung}
      {loi[k] && <span className="loi-truong" id={`sp-${k}-loi`}>{loi[k]}</span>}
    </div>
  );
  const thuocTinh = k => ({ id: `sp-${k}`, 'aria-invalid': !!loi[k], 'aria-describedby': loi[k] ? `sp-${k}-loi` : undefined });

  return (
    <aside className="the panel panel-on-dinh" aria-label={them ? 'Thêm sản phẩm' : 'Sửa sản phẩm'}>
      <div className="hang-dau">
        <h2>{them ? 'Thêm sản phẩm' : `Sửa ${sanPham.ten_san_pham}`}</h2>
        <button type="button" className="icon-btn" style={{ width: 36, height: 36 }} aria-label="Đóng panel" onClick={onDong}>×</button>
      </div>
      {loiChung && <div className="banner banner-loi" role="alert">{loiChung}</div>}
      <form onSubmit={e => { e.preventDefault(); luu(f); }} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {truong('ten_san_pham', 'Tên sản phẩm', <input {...thuocTinh('ten_san_pham')} className="o-nhap" value={f.ten} onChange={dat('ten')} autoFocus={them} />)}
        {truong('ma_danh_muc', 'Danh mục', (
          <select {...thuocTinh('ma_danh_muc')} className="o-nhap" value={f.danhMuc} onChange={dat('danhMuc')}>
            <option value="">Chọn danh mục</option>
            {danhMuc.map(d => <option key={d.ma_danh_muc} value={d.ma_danh_muc}>{d.ten_danh_muc}</option>)}
          </select>
        ))}
        {truong('gia_ban', 'Giá bán (đồng)', <input {...thuocTinh('gia_ban')} className="o-nhap" type="number" min="0" step="500" inputMode="numeric" value={f.gia} onChange={dat('gia')} />)}
        {truong('mo_ta', 'Mô tả', (
          <>
            <textarea {...thuocTinh('mo_ta')} className="o-nhap" rows={4} maxLength={MO_TA_TOI_DA + 50} value={f.moTa} onChange={dat('moTa')}
                      placeholder="Mô tả ngắn hiển thị ở trang khách (không bắt buộc)" style={{ resize: 'vertical', height: 'auto', minHeight: 88, padding: '10px 14px', font: 'inherit' }} />
            <span className="goi-y" aria-live="polite">{f.moTa.trim().length}/{MO_TA_TOI_DA} ký tự</span>
          </>
        ))}
        <div className="truong">
          <span className="nhan">Ảnh sản phẩm</span>
          <div className="sp-anh">
            {(them ? anhXem : urlAnh(sanPham.hinh_anh))
              ? <img src={them ? anhXem : urlAnh(sanPham.hinh_anh)} alt={`Ảnh ${f.ten || 'sản phẩm'}`} />
              : <span className="sp-anh-trong">Chưa có ảnh</span>}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input ref={oFile} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={chonAnh} />
            <button type="button" className="btn" disabled={ban} onClick={() => oFile.current?.click()}>{(them ? anhCho : sanPham.hinh_anh) ? 'Đổi ảnh' : 'Chọn ảnh'}</button>
            {(them ? anhCho : sanPham.hinh_anh) && <button type="button" className="btn btn-danger" disabled={ban} onClick={boAnh}>Xóa ảnh</button>}
          </div>
          <p className="goi-y">JPG, PNG hoặc WEBP, tối đa 2MB. {them ? 'Ảnh được tải lên khi bấm “Thêm sản phẩm”.' : 'Ảnh được lưu ngay khi chọn.'}</p>
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="truong">
          <legend className="nhan" style={{ padding: 0, marginBottom: 8 }}>Trạng thái</legend>
          <div className="nhom-radio">
            {[['con_ban', 'Đang bán'], ['ngung_ban', 'Ngừng bán']].map(([v, t]) => (
              <label key={v} className="radio-the"><input type="radio" name="trang-thai" value={v} checked={f.trangThai === v} onChange={dat('trangThai')} />{t}</label>
            ))}
          </div>
        </fieldset>

        {!them && <CongThucEditor maSanPham={sanPham.ma_san_pham} nguyenLieu={nguyenLieu} onDaDoi={onDaDoiCongThuc} />}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button type="submit" className="btn btn-primary btn-block" disabled={ban}>{ban ? 'Đang lưu…' : (them ? 'Thêm sản phẩm' : 'Lưu thay đổi')}</button>
          {!them && (
            <>
              <button type="button" className="btn btn-block" disabled={ban}
                      onClick={() => luu({ ...f, trangThai: sanPham.trang_thai === 'con_ban' ? 'ngung_ban' : 'con_ban' })}>
                {sanPham.trang_thai === 'con_ban' ? 'Cho ngừng bán' : 'Cho bán lại'}
              </button>
              <button type="button" className="btn btn-danger btn-block" disabled={ban} onClick={() => setHoiXoa(true)}>Xóa sản phẩm</button>
              <p className="goi-y">Sản phẩm đã có trong hóa đơn không xóa được, chỉ cho ngừng bán.</p>
            </>
          )}
        </div>
      </form>
      {hoiXoa && (
        <ConfirmDialog tieuDe="Xóa sản phẩm?" nguyHiem nhanXacNhan="Xóa" dangXuLy={ban}
                       noiDung={`Xóa “${sanPham.ten_san_pham}” cùng công thức và liên kết khuyến mãi của nó. Không hoàn tác được.`}
                       onXacNhan={xoa} onHuy={() => setHoiXoa(false)} />
      )}
    </aside>
  );
}

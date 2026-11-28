// Tab "Theo hóa đơn" và "Voucher": cùng một giao diện (danh sách 3/5 + form thêm/sửa 2/5), khác nhau ở cấu hình CFG (voucher có thêm mã code).
// Đã dùng cho hóa đơn thì không xóa được (backend 409 UU_DAI_DA_DUOC_DUNG) -> nút "Ngừng áp dụng ngay" đặt ngày kết thúc về hiện tại.
import { useEffect, useState } from 'react';
import { useNguon } from '../../hooks/useApi.js';
import DataTable from '../../components/DataTable.jsx';
import Pagination from '../../components/Pagination.jsx';
import Truong from '../../components/Truong.jsx';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { useToast } from '../../components/Toast.jsx';
import BoLocUuDai, { LOC_TRONG, demDieuKien, thanhThamSo } from './BoLocUuDai.jsx';
import { nguonUuDai, taoUuDai, suaUuDai, xoaUuDai } from '../../api/uu-dai.api.js';
import { ngayGioNgan, sangOGioNhap, soThuong, tien, tuOGioNhap } from '../../utils/format.js';
import { loiTheoTruong, thongBaoLoi } from '../../utils/loi.js';

const MOI_TRANG = 10;
const TRANG_THAI = { dang_chay: ['chip-ok', 'Đang chạy'], sap_dien_ra: ['chip-teal', 'Sắp diễn ra'], het_han: ['chip-off', 'Hết hạn'] };
const CFG = {
  'theo-hoa-don': { ten: 'khuyến mãi hóa đơn', truongTen: 'ten_khuyen_mai', coCode: false, them: 'Thêm khuyến mãi hóa đơn',
    goiY: 'Tự áp khi tiền hàng (sau giảm theo sản phẩm) đạt mức tối thiểu. Nhiều khuyến mãi cùng đủ điều kiện thì chỉ áp khuyến mãi có số giảm lớn nhất.' },
  voucher: { ten: 'voucher', truongTen: 'ten_voucher', coCode: true, them: 'Thêm voucher',
    goiY: 'Nhân viên nhập mã ở màn thanh toán. Mỗi hóa đơn dùng tối đa một voucher, áp sau khuyến mãi hóa đơn. Lượt dùng chỉ tính hóa đơn đã thanh toán.' },
};

const moTaGioiHan = d => {
  const khach = d.moi_khach_toi_da == null ? 'Không giới hạn khách'
    : `${d.moi_khach_toi_da} lần/khách ${d.chu_ky_ngay != null ? `mỗi ${d.chu_ky_ngay} ngày` : 'trong đợt'}`;
  return d.so_luot_toi_da ? <>{khach}<br />tối đa {soThuong(d.so_luot_toi_da)} lượt</> : khach;
};
const mucGiam = d => (d.loai_giam === 'phan_tram' ? `${soThuong(d.gia_tri_giam)}%` : tien(d.gia_tri_giam));
const macDinh = () => ({ code: '', ten: '', loai: 'phan_tram', gia: '', toiThieu: '0', toiDa: '', tongLuot: '', moiKhach: '1', chuKy: '', bd: sangOGioNhap(new Date()), kt: sangOGioNhap(new Date(Date.now() + 30 * 864e5)) });
const tuBanGhi = (b, cfg) => (b ? { code: b.ma_code ?? '', ten: b[cfg.truongTen], loai: b.loai_giam, gia: String(b.gia_tri_giam), toiThieu: String(b.don_toi_thieu),
  toiDa: b.giam_toi_da === null ? '' : String(b.giam_toi_da), tongLuot: b.so_luot_toi_da == null ? '' : String(b.so_luot_toi_da),
  moiKhach: b.moi_khach_toi_da == null ? '' : String(b.moi_khach_toi_da), chuKy: b.chu_ky_ngay == null ? '' : String(b.chu_ky_ngay), bd: sangOGioNhap(b.ngay_bat_dau), kt: sangOGioNhap(b.ngay_ket_thuc) } : macDinh());

function kiemTra(f, cfg, them) {
  const l = {};
  if (cfg.coCode && them && !/^[A-Za-z0-9_-]{3,30}$/.test(f.code.trim())) l.ma_code = 'Mã gồm 3–30 ký tự: chữ không dấu, số, gạch ngang hoặc gạch dưới';
  if (!f.ten.trim()) l[cfg.truongTen] = `Nhập tên ${cfg.ten}`;
  const g = Number(f.gia);
  if (f.gia === '' || !(g > 0)) l.gia_tri_giam = 'Mức giảm phải lớn hơn 0';
  else if (f.loai === 'phan_tram' && g > 100) l.gia_tri_giam = 'Giảm theo phần trăm tối đa 100';
  if (f.toiThieu === '' || Number(f.toiThieu) < 0) l.don_toi_thieu = 'Đơn tối thiểu không được âm';
  if (f.toiDa !== '' && !(Number(f.toiDa) > 0)) l.giam_toi_da = 'Giảm tối đa phải lớn hơn 0, hoặc để trống nếu không giới hạn';
  if (cfg.coCode) {
    const nguyenDuong = v => /^\d+$/.test(v) && Number(v) >= 1;
    if (f.tongLuot !== '' && !nguyenDuong(f.tongLuot)) l.so_luot_toi_da = 'Nhập số nguyên từ 1, hoặc để trống nếu không giới hạn';
    if (f.moiKhach !== '' && !nguyenDuong(f.moiKhach)) l.moi_khach_toi_da = 'Nhập số nguyên từ 1, hoặc để trống nếu không giới hạn';
    if (f.chuKy !== '' && !nguyenDuong(f.chuKy)) l.chu_ky_ngay = 'Nhập số ngày nguyên từ 1, hoặc để trống';
    else if (f.chuKy !== '' && f.moiKhach === '') l.chu_ky_ngay = 'Chỉ dùng khi đã nhập giới hạn mỗi khách';
  }
  if (!f.bd) l.ngay_bat_dau = 'Chọn thời điểm bắt đầu';
  if (!f.kt) l.ngay_ket_thuc = 'Chọn thời điểm kết thúc';
  if (f.bd && f.kt && new Date(f.bd) >= new Date(f.kt)) l.ngay_bat_dau = 'Thời điểm bắt đầu phải trước thời điểm kết thúc';
  return l;
}

export default function UuDaiHoaDon({ loai }) {
  const cfg = CFG[loai];
  const [loc, setLoc] = useState({ ...LOC_TRONG, trang: 1 }); // bộ lọc ĐÃ ÁP DỤNG (bấm Tìm) + trang
  const [chon, setChon] = useState(null); // null | 'them' | mã
  const ds = useNguon(nguonUuDai(loai, { ...thanhThamSo(loc), trang: loc.trang, moi_trang: MOI_TRANG }));
  const soDk = demDieuKien(loc);
  const dong = (ds.data?.data ?? []).map(d => ({ ...d, __mo: d.trang_thai === 'het_han' }));
  const tong = ds.data?.tong_so_ban_ghi ?? 0;
  const dangChon = typeof chon === 'number' ? dong.find(d => d.ma === chon) ?? null : null;

  const cot = [
    ...(cfg.coCode ? [{ khoa: 'ma_code', tieuDe: 'Mã', hienThi: d => <code className="ma-code">{d.ma_code}</code> }] : []),
    { khoa: cfg.truongTen, tieuDe: 'Tên', hienThi: d => <strong>{d[cfg.truongTen]}</strong> },
    { khoa: 'gia_tri_giam', tieuDe: 'Mức giảm', hienThi: d => <span>{mucGiam(d)}{d.giam_toi_da !== null && d.loai_giam === 'phan_tram' ? <><br /><span className="goi-y">tối đa {tien(d.giam_toi_da)}</span></> : null}</span> },
    { khoa: 'don_toi_thieu', tieuDe: 'Đơn từ', canPhai: true, hienThi: d => (d.don_toi_thieu > 0 ? tien(d.don_toi_thieu) : '—') },
    { khoa: 'thoi_gian', tieuDe: 'Thời gian', hienThi: d => <span style={{ fontSize: 14 }}>{ngayGioNgan(d.ngay_bat_dau)}<br />{ngayGioNgan(d.ngay_ket_thuc)}</span> },
    ...(cfg.coCode ? [{ khoa: 'gioi_han', tieuDe: 'Giới hạn', hienThi: d => <span style={{ fontSize: 14 }}>{moTaGioiHan(d)}</span> }] : []),
    { khoa: 'so_luot_dung', tieuDe: 'Lượt dùng', canPhai: true, hienThi: d => (d.so_luot_toi_da ? `${soThuong(d.so_luot_dung)}/${soThuong(d.so_luot_toi_da)}` : soThuong(d.so_luot_dung)) },
    { khoa: 'tong_da_giam', tieuDe: 'Đã giảm', canPhai: true, hienThi: d => tien(d.tong_da_giam) },
    { khoa: 'trang_thai', tieuDe: 'Trạng thái', hienThi: d => { const [c, t] = TRANG_THAI[d.trang_thai]; return <span className={`chip ${c}`}>{t}</span>; } },
  ];

  return (
    <>
      <div className="dau-trang">
        <p>{ds.loading && !ds.data ? 'Đang tải…' : `${tong} ${cfg.ten}${soDk ? ' khớp bộ lọc' : ''}`}</p>
        <div className="hang-nut"><button type="button" className="btn btn-primary" onClick={() => setChon('them')}>{cfg.them}</button></div>
      </div>
      <BoLocUuDai key={loai} coCode={cfg.coCode} daLoc={loc} soDieuKien={soDk} onTim={f => setLoc({ ...f, trang: 1 })} onXoa={() => setLoc({ ...LOC_TRONG, trang: 1 })} />
      {ds.error && <div className="banner banner-loi" role="alert"><span>{thongBaoLoi(ds.error)}</span><button type="button" className="link-nut" onClick={ds.reload}>Thử lại</button></div>}
      <div className="hai-cot hai-cot-32">
        <div className="the chinh">
          <DataTable tenBang={`Danh sách ${cfg.ten}`} cot={cot} dong={dong} khoaDong="ma" dangChon={chon} dangTai={ds.loading}
                     onChonDong={d => setChon(d.ma)} trong={soDk ? `Không có ${cfg.ten} nào khớp bộ lọc` : `Chưa có ${cfg.ten} nào`} />
          <Pagination trang={loc.trang} moiTrang={MOI_TRANG} tong={tong} onDoi={t => setLoc(l => ({ ...l, trang: t }))} />
        </div>
        <div className="cot-phai">
          {chon === null ? <aside className="the panel panel-rong">Chọn một {cfg.ten} trong bảng để sửa, hoặc bấm “{cfg.them}”.</aside>
            : (chon === 'them' || dangChon) && (
              <UuDaiPanel key={chon} loai={loai} cfg={cfg} ban={chon === 'them' ? null : dangChon} onDong={() => setChon(null)}
                          onDaLuu={async kq => { await ds.reload(); setChon(kq?.ma ?? chon); }} onDaXoa={async () => { setChon(null); await ds.reload(); }} />
            )}
        </div>
      </div>
    </>
  );
}

function UuDaiPanel({ loai, cfg, ban: b, onDaLuu, onDaXoa, onDong }) {
  const { thongBao } = useToast();
  const them = !b;
  const [f, setF] = useState(() => tuBanGhi(b, cfg));
  const [loi, setLoi] = useState({});
  const [loiChung, setLoiChung] = useState('');
  const [daDung, setDaDung] = useState(false);
  const [dangLuu, setDangLuu] = useState(false);
  const [hoiXoa, setHoiXoa] = useState(false);
  useEffect(() => { setF(tuBanGhi(b, cfg)); setLoi({}); setLoiChung(''); setDaDung(false); },
    [b?.ma, b?.[cfg.truongTen], b?.loai_giam, b?.gia_tri_giam, b?.don_toi_thieu, b?.giam_toi_da, b?.so_luot_toi_da, b?.moi_khach_toi_da, b?.chu_ky_ngay, b?.ngay_bat_dau, b?.ngay_ket_thuc]); // eslint-disable-line react-hooks/exhaustive-deps
  const dat = k => e => setF(x => ({ ...x, [k]: e.target.value }));

  async function luu(e) {
    e.preventDefault();
    const l = kiemTra(f, cfg, them);
    setLoi(l); setLoiChung('');
    if (Object.keys(l).length) return;
    const body = { [cfg.truongTen]: f.ten.trim(), loai_giam: f.loai, gia_tri_giam: Number(f.gia), don_toi_thieu: Number(f.toiThieu),
      giam_toi_da: f.toiDa === '' ? null : Number(f.toiDa),
      ...(cfg.coCode ? { so_luot_toi_da: f.tongLuot === '' ? null : Number(f.tongLuot), moi_khach_toi_da: f.moiKhach === '' ? null : Number(f.moiKhach), chu_ky_ngay: f.chuKy === '' ? null : Number(f.chuKy) } : {}),
      ngay_bat_dau: tuOGioNhap(f.bd), ngay_ket_thuc: tuOGioNhap(f.kt) };
    setDangLuu(true);
    try {
      const kq = them ? await taoUuDai(loai, cfg.coCode ? { ma_code: f.code.trim(), ...body } : body) : await suaUuDai(loai, b.ma, body);
      thongBao(them ? `Đã tạo ${cfg.ten}` : 'Đã lưu thay đổi');
      onDaLuu(kq);
    } catch (err) { setLoi(loiTheoTruong(err)); setLoiChung(thongBaoLoi(err)); } finally { setDangLuu(false); }
  }
  async function xoa() {
    setDangLuu(true);
    try { await xoaUuDai(loai, b.ma); thongBao(`Đã xóa ${cfg.ten}`); setHoiXoa(false); onDaXoa(); }
    catch (err) { setHoiXoa(false); setLoiChung(thongBaoLoi(err)); setDaDung(err.ma === 'UU_DAI_DA_DUOC_DUNG'); } finally { setDangLuu(false); }
  }
  async function ngungApDung() {
    setDangLuu(true);
    try { const kq = await suaUuDai(loai, b.ma, { ngay_ket_thuc: new Date().toISOString() }); thongBao(`Đã ngừng áp dụng ${cfg.ten}`); setDaDung(false); setLoiChung(''); onDaLuu(kq); }
    catch (err) { setLoiChung(thongBaoLoi(err)); } finally { setDangLuu(false); }
  }

  return (
    <aside className="the panel" aria-label={them ? cfg.them : `Sửa ${cfg.ten}`}>
      <div className="hang-dau">
        <h2>{them ? cfg.them : `Sửa ${b[cfg.truongTen]}`}</h2>
        <button type="button" className="icon-btn" style={{ width: 36, height: 36 }} aria-label="Đóng panel" onClick={onDong}>×</button>
      </div>
      <p className="goi-y">{cfg.goiY}</p>
      {loiChung && (
        <div className="banner banner-loi" role="alert"><span>{loiChung}</span>
          {daDung && <button type="button" className="btn btn-sm" disabled={dangLuu} onClick={ngungApDung}>Ngừng áp dụng ngay</button>}
        </div>
      )}
      <form onSubmit={luu} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {cfg.coCode && (
          <Truong id="ud-code" nhan="Mã voucher" loi={loi.ma_code} goiY={them ? 'Tự viết hoa. Không đổi được sau khi tạo.' : 'Không đổi được vì mã đã phát cho khách.'}>
            {p => <input {...p} className="o-nhap" value={f.code} onChange={dat('code')} readOnly={!them} autoFocus={them} autoCapitalize="characters" />}
          </Truong>
        )}
        <Truong id="ud-ten" nhan={`Tên ${cfg.ten}`} loi={loi[cfg.truongTen]}>{p => <input {...p} className="o-nhap" value={f.ten} onChange={dat('ten')} autoFocus={them && !cfg.coCode} />}</Truong>
        <fieldset className="truong" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="nhan" style={{ padding: 0, marginBottom: 8 }}>Loại giảm</legend>
          <div className="nhom-radio">
            {[['phan_tram', 'Theo phần trăm'], ['so_tien', 'Theo số tiền']].map(([v, t]) => (
              <label key={v} className="radio-the"><input type="radio" name="ud-loai" value={v} checked={f.loai === v} onChange={dat('loai')} />{t}</label>
            ))}
          </div>
        </fieldset>
        <Truong id="ud-gia" nhan={f.loai === 'phan_tram' ? 'Giảm (%)' : 'Giảm (đồng trên cả hóa đơn)'} loi={loi.gia_tri_giam}>
          {p => <input {...p} className="o-nhap" type="number" min="0" step="any" inputMode="decimal" value={f.gia} onChange={dat('gia')} />}
        </Truong>
        <Truong id="ud-tt-min" nhan="Hóa đơn từ (đồng)" loi={loi.don_toi_thieu} goiY="Tính trên tiền hàng sau khi đã giảm theo sản phẩm. 0 = không yêu cầu.">
          {p => <input {...p} className="o-nhap" type="number" min="0" step="1000" inputMode="numeric" value={f.toiThieu} onChange={dat('toiThieu')} />}
        </Truong>
        <Truong id="ud-toi-da" nhan="Giảm tối đa (đồng)" loi={loi.giam_toi_da} goiY="Để trống nếu không giới hạn.">
          {p => <input {...p} className="o-nhap" type="number" min="0" step="1000" inputMode="numeric" value={f.toiDa} onChange={dat('toiDa')} />}
        </Truong>
        {cfg.coCode && (
          <fieldset className="truong" style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <legend className="nhan" style={{ padding: 0, marginBottom: 8 }}>Giới hạn lượt dùng</legend>
            <Truong id="ud-luot" nhan="Tổng số lượt tối đa" loi={loi.so_luot_toi_da} goiY="Cả cửa hàng. Để trống nếu không giới hạn.">
              {p => <input {...p} className="o-nhap" type="number" min="1" step="1" inputMode="numeric" value={f.tongLuot} onChange={dat('tongLuot')} />}
            </Truong>
            <Truong id="ud-khach" nhan="Mỗi khách tối đa (lần)" loi={loi.moi_khach_toi_da} goiY="Có giá trị thì order phải gắn khách thành viên mới dùng được. Để trống nếu không giới hạn.">
              {p => <input {...p} className="o-nhap" type="number" min="1" step="1" inputMode="numeric" value={f.moiKhach} onChange={dat('moiKhach')} />}
            </Truong>
            <Truong id="ud-chuky" nhan="Trong khoảng (ngày)" loi={loi.chu_ky_ngay} goiY="Đếm lượt của khách trong N ngày gần nhất. Để trống = cả thời gian áp dụng của voucher.">
              {p => <input {...p} className="o-nhap" type="number" min="1" step="1" inputMode="numeric" value={f.chuKy} onChange={dat('chuKy')} disabled={f.moiKhach === ''} />}
            </Truong>
          </fieldset>
        )}
        <Truong id="ud-bd" nhan="Bắt đầu" loi={loi.ngay_bat_dau}>{p => <input {...p} className="o-nhap" type="datetime-local" value={f.bd} onChange={dat('bd')} />}</Truong>
        <Truong id="ud-kt" nhan="Kết thúc" loi={loi.ngay_ket_thuc}>{p => <input {...p} className="o-nhap" type="datetime-local" value={f.kt} onChange={dat('kt')} />}</Truong>
        <button type="submit" className="btn btn-primary btn-block" disabled={dangLuu}>{dangLuu ? 'Đang lưu…' : (them ? `Tạo ${cfg.ten}` : 'Lưu thay đổi')}</button>
      </form>
      {!them && (
        <>
          <dl className="cong-hd">
            <div><dt>Lượt dùng (đã thanh toán)</dt><dd>{soThuong(b.so_luot_dung)}</dd></div>
            <div><dt>Tổng đã giảm</dt><dd>{tien(b.tong_da_giam)}</dd></div>
          </dl>
          <button type="button" className="btn btn-danger btn-block" disabled={dangLuu} onClick={() => setHoiXoa(true)}>Xóa {cfg.ten}</button>
          <p className="goi-y">Đã áp vào hóa đơn thì không xóa được, chỉ ngừng áp dụng.</p>
        </>
      )}
      {hoiXoa && <ConfirmDialog tieuDe={`Xóa ${cfg.ten}?`} nguyHiem nhanXacNhan="Xóa" dangXuLy={dangLuu} noiDung={`Xóa “${b[cfg.truongTen]}”. Không hoàn tác được.`} onXacNhan={xoa} onHuy={() => setHoiXoa(false)} />}
    </aside>
  );
}

// Tìm kết hợp AND/OR: ô "Kết hợp" quyết định trạng thái, nhân viên và tổng tiền phải khớp TẤT CẢ (AND) hay BẤT KỲ (OR); khoảng thời gian luôn bắt buộc.
// Màn Hóa đơn (POS-10, POS-11) cho quản lý / admin: xem order và hóa đơn của MỌI thời kỳ (nhân viên chỉ xem được hôm nay).
// Mặc định NĂM HIỆN HÀNH; chọn Năm / Quý / Tháng / 3-6-9-12 tháng / Từ ngày–đến ngày (BoLocThoiGian dùng chung với Báo cáo), lọc trạng thái, nhân viên và TÌM NÂNG CAO theo tổng tiền (>, <, >=, <=).
// Danh sách phân trang Ở MÁY CHỦ (15 dòng/trang); dải số liệu lấy từ tong_hop của máy chủ (tính trên TOÀN BỘ kết quả lọc, không chỉ trang đang xem); Main-Sub form: bảng hóa đơn bên trái (main), bấm BẤT KỲ chỗ nào trên một hàng thì chi tiết hiện ngay bên phải (sub); mặc định luôn chọn sẵn hóa đơn đầu trang.
import { useRef, useState } from 'react';
import BoLocThoiGian from '../../components/BoLocThoiGian.jsx';
import { gomHomNay, locMacDinh, tinhKhoang } from '../../utils/khoang-thoi-gian.js';
import { useNguon } from '../../hooks/useApi.js';
import { useDong } from '../../hooks/useBangNho.js';
import DataTable from '../../components/DataTable.jsx';
import Pagination from '../../components/Pagination.jsx';
import { ChiSo } from '../../components/BieuDo.jsx';
import HoaDonPanel from './HoaDonPanel.jsx';
import { nguonDsHoaDon } from '../../api/hoa-don.api.js';
import { nguonNhanVienBang } from '../../api/nhan-su.api.js';
import { CHIP_TRANG_THAI_HD, TEN_TRANG_THAI_HD, homNay, ngayGioNgan, soThuong, tien } from '../../utils/format.js';
import { thongBaoLoi } from '../../utils/loi.js';

const MOI_TRANG = 15;
const TOAN_TU = [['gt', '>'], ['lt', '<'], ['gte', '≥'], ['lte', '≤']]; // giá trị gửi lên máy chủ -> ký hiệu hiển thị (≥ = >=, ≤ = <=)

export default function HoaDon() {
  const hom = homNay();
  const [thoiGian, setThoiGian] = useState(() => locMacDinh(hom));
  const [trangThai, setTrangThai] = useState('');
  const [nv, setNv] = useState('');
  const [nhapTien, setNhapTien] = useState({ toan_tu: 'gte', so_tien: '' }); // ô đang gõ
  const [locTien, setLocTien] = useState(null);                              // bộ lọc tổng tiền đã bấm "Tìm": { toan_tu, so_tien } hoặc null
  const [ketHop, setKetHop] = useState('and');                            // 'and' = khớp tất cả điều kiện, 'or' = khớp bất kỳ điều kiện
  const [trang, setTrang] = useState(1);
  const [reMa, setReMa] = useState(null); // mã hóa đơn đang rê chuột qua
  const hen = useRef(null);
  const [chonMa, setChonMa] = useState(null); // mã hóa đơn người dùng bấm chọn; null = chưa chọn thì sub form hiện hóa đơn đầu trang

  const khoang = tinhKhoang(thoiGian);
  const dsNv = useDong(nguonNhanVienBang);
  const ds = useNguon(
    nguonDsHoaDon({ tu_ngay: khoang.tu_ngay, den_ngay: khoang.den_ngay, trang_thai: trangThai, ma_nhan_vien: nv, toan_tu: locTien?.toan_tu, so_tien: locTien?.so_tien, ket_hop: ketHop === 'or' ? 'or' : '', trang, moi_trang: MOI_TRANG }, gomHomNay(khoang, hom)),
    { bat: !khoang.sai },
  );
  const dong = ds.data?.data ?? [];
  const tong = ds.data?.tong_so_ban_ghi ?? 0;
  const th = ds.data?.tong_hop; // { so_hoa_don, so_da_thanh_toan, doanh_thu, dang_xu_ly, da_huy } trên toàn bộ kết quả lọc

  const veTrang1 = () => { setTrang(1); setChonMa(null); setReMa(null); };
  const doi = setter => e => { setter(e.target.value); veTrang1(); };
  const doiThoiGian = loc => { setThoiGian(loc); veTrang1(); };
  const soTienHopLe = nhapTien.so_tien !== '' && Number(nhapTien.so_tien) >= 0;
  const timTien = e => { e.preventDefault(); if (!soTienHopLe) return; setLocTien({ toan_tu: nhapTien.toan_tu, so_tien: Number(nhapTien.so_tien) }); veTrang1(); };
  const xoaTien = () => { setLocTien(null); setNhapTien(x => ({ ...x, so_tien: '' })); veTrang1(); };
  const doiTrang = p => { setTrang(p); setChonMa(null); setReMa(null); };
  const trangHienTai = dong; // máy chủ đã cắt đúng trang
  // Sub form luôn có nội dung: hóa đơn đang rê chuột (xem nhanh) > hóa đơn đã bấm chọn > hóa đơn đầu trang
  const chon = trangHienTai.find(d => d.ma_hoa_don === chonMa) ?? trangHienTai[0] ?? null;
  const xem = trangHienTai.find(d => d.ma_hoa_don === reMa) ?? chon;
  // Rê chuột đổi sub form sau 120 ms (lướt nhanh qua nhiều dòng không gọi API liên tục); rời bảng thì về hóa đơn đã chọn
  const re = d => { clearTimeout(hen.current); hen.current = setTimeout(() => setReMa(d.ma_hoa_don), 120); };
  const roi = () => { clearTimeout(hen.current); setReMa(null); };

  const cot = [
    { khoa: 'ma_hoa_don', tieuDe: 'Mã hóa đơn', hienThi: d => <strong>{d.ma_hoa_don}</strong> },
    { khoa: 'thoi_gian_tao', tieuDe: 'Ngày tạo', hienThi: d => ngayGioNgan(d.thoi_gian_tao) },
    { khoa: 'tong_tien', tieuDe: 'Tổng tiền', canPhai: true, hienThi: d => <strong>{tien(d.tong_tien)}</strong> },
    { khoa: 'trang_thai', tieuDe: 'Trạng thái', hienThi: d => <span className={`chip ${CHIP_TRANG_THAI_HD[d.trang_thai]}`}>{TEN_TRANG_THAI_HD[d.trang_thai]}</span> },
  ];

  return (
    <>
      <div className="dau-trang">
        <div>
          <h1>Hóa đơn</h1>
          <p>{khoang.sai ? 'Khoảng ngày chưa hợp lệ' : ds.loading && !ds.data ? 'Đang tải…' : `${soThuong(tong)} hóa đơn · ${khoang.nhan}`}</p>
        </div>
      </div>

      <div className="bo-loc bo-loc-bc" role="group" aria-label="Bộ lọc hóa đơn">
        <BoLocThoiGian gia_tri={thoiGian} onDoi={doiThoiGian} namHienTai={Number(hom.slice(0, 4))} loi={khoang.sai} />
        <div>
          <label htmlFor="hd-tt" className="sr-only">Trạng thái</label>
          <select id="hd-tt" className="o-nhap" value={trangThai} onChange={doi(setTrangThai)}>
            <option value="">Mọi trạng thái</option>
            {Object.entries(TEN_TRANG_THAI_HD).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="hd-nv" className="sr-only">Nhân viên</label>
          <select id="hd-nv" className="o-nhap" value={nv} onChange={doi(setNv)}>
            <option value="">Mọi nhân viên</option>
            {(dsNv.data ?? []).map(n => <option key={n.ma_nhan_vien} value={n.ma_nhan_vien}>{n.ho_ten}</option>)}
          </select>
        </div>
      </div>
      <form className="bo-loc bo-loc-bc" onSubmit={timTien} role="search" aria-label="Tìm nâng cao theo tổng tiền" noValidate>
        <span>Tổng tiền</span>
        <div>
          <label htmlFor="hd-toan-tu" className="sr-only">Toán tử so sánh</label>
          <select id="hd-toan-tu" className="o-nhap" value={nhapTien.toan_tu} onChange={e => setNhapTien(x => ({ ...x, toan_tu: e.target.value }))}>
            {TOAN_TU.map(([v, kyHieu]) => <option key={v} value={v}>{kyHieu}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="hd-so-tien" className="sr-only">Số tiền (đồng)</label>
          <input id="hd-so-tien" className="o-nhap" type="number" inputMode="numeric" min="0" step="1000" placeholder="VD: 100000" value={nhapTien.so_tien} onChange={e => setNhapTien(x => ({ ...x, so_tien: e.target.value }))} />
        </div>
        <button type="submit" className="btn btn-sm btn-primary" disabled={!soTienHopLe}>Tìm</button>
        <div>
          <label htmlFor="hd-ket-hop" className="sr-only">Cách kết hợp các điều kiện</label>
          <select id="hd-ket-hop" className="o-nhap" value={ketHop} onChange={doi(setKetHop)} title="Áp dụng cho trạng thái, nhân viên và tổng tiền (khoảng thời gian luôn bắt buộc)">
            <option value="and">Kết hợp: khớp tất cả (AND)</option>
            <option value="or">Kết hợp: khớp bất kỳ (OR)</option>
          </select>
        </div>
        {locTien && <button type="button" className="btn btn-sm" onClick={xoaTien}>Bỏ lọc tổng tiền ({TOAN_TU.find(t => t[0] === locTien.toan_tu)[1]} {tien(locTien.so_tien)})</button>}
      </form>
      {khoang.sai && <div className="banner banner-loi" role="alert"><span>{khoang.sai}.</span></div>}

      {ds.error && <div className="banner banner-loi" role="alert"><span>{thongBaoLoi(ds.error)}</span><button type="button" className="link-nut" onClick={ds.reload}>Thử lại</button></div>}

      {th && (
        <ChiSo muc={[
          { nhan: 'Doanh thu đã thanh toán', giaTri: tien(th.doanh_thu), phu: `${soThuong(th.so_da_thanh_toan)} hóa đơn` },
          { nhan: 'Đang xử lý', giaTri: soThuong(th.dang_xu_ly), phu: 'chưa thanh toán' },
          { nhan: 'Đã hủy', giaTri: soThuong(th.da_huy) },
        ]} />
      )}

      <div className="hai-cot hai-cot-hd">
        <div className="the chinh">
          <DataTable tenBang="Danh sách hóa đơn" cot={cot} dong={trangHienTai} khoaDong="ma_hoa_don" dangChon={xem?.ma_hoa_don ?? null} dangTai={ds.loading}
                     onChonDong={d => { clearTimeout(hen.current); setReMa(null); setChonMa(d.ma_hoa_don); }} onReDong={re} onRoiBang={roi} trong={trangThai || nv || locTien ? 'Không có hóa đơn nào khớp bộ lọc' : `Chưa có hóa đơn nào trong ${khoang.nhan.toLowerCase()}`} />
          <Pagination trang={trang} moiTrang={MOI_TRANG} tong={tong} onDoi={doiTrang} />
        </div>
        {xem === null
          ? <aside className="the panel panel-rong panel-on-dinh">{ds.loading ? 'Đang tải…' : 'Chưa có hóa đơn nào để xem chi tiết.'}</aside>
          : <HoaDonPanel key={xem.ma_hoa_don} ma={xem.ma_hoa_don} />}
      </div>
    </>
  );
}

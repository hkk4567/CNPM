// Phần dùng chung của các trang khách mới: định dạng tiền, ảnh sản phẩm, tải phông.
import { useEffect, useState } from 'react';
import { urlAnh } from '../../api/cong-khai.api.js';

export const soTien = n => new Intl.NumberFormat('vi-VN').format(Math.round(n));
export const tien = n => `${soTien(n)}₫`;
export const Tien = ({ v }) => <>{soTien(v)}<i className="vnd">₫</i></>;
export const khongDau = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase().trim();

// Ảnh ly Brewvie ghép theo tên (giống trang chủ); sản phẩm có ảnh tải lên thì dùng ảnh đó.
function anhTheoTen(ten) {
  const t = khongDau(ten);
  if (t.includes('mocha')) return 'cup-mocha';
  if (t.includes('cappuccino') || t === 'ca phe sua') return 'cup-cappuccino';
  if (t.includes('latte') && !t.includes('matcha')) return 'cup-latte';
  if (t.includes('bac xiu')) return 'cup-latte';
  if (t.includes('espresso') || t === 'ca phe den' || t.includes('americano')) return 'cup-espresso';
  if (t.includes('cold brew')) return 'cup-coldbrew';
  return null;
}
export function anhSanPham(sp) {
  if (sp.hinh_anh) return { src: urlAnh(sp.hinh_anh), anhTai: true };
  const a = anhTheoTen(sp.ten_san_pham);
  return a ? { src: `/brewvie/${a}.webp`, anhTai: false } : { src: null, anhTai: false };
}
const BieuTuong = () => (
  <svg className="bw-ico" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 26h34v10a14 14 0 0 1-14 14h-6A14 14 0 0 1 12 36z" /><path d="M46 30h4a6 6 0 0 1 0 12h-5" /><path d="M8 56h42" /><path d="M24 10c-3 4 3 6 0 10M34 10c-3 4 3 6 0 10" />
  </svg>
);
export function AnhSp({ sp, lon = false }) {
  const { src, anhTai } = anhSanPham(sp);
  if (!src) return <div className={`kt-anh${lon ? ' kt-anh-lon' : ''} kt-anh-trong`}><BieuTuong /></div>;
  return <div className={`kt-anh${lon ? ' kt-anh-lon' : ''}${anhTai ? ' kt-anh-tai' : ''}`}><img src={src} alt={sp.ten_san_pham} loading="lazy" /></div>;
}

export function useNapPhong(tieuDe) {
  useEffect(() => {
    if (!document.getElementById('bw-fonts')) {
      const l = document.createElement('link');
      l.id = 'bw-fonts'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Montserrat:wght@400;500;600;700&display=swap';
      document.head.appendChild(l);
    }
    document.body.classList.add('bw-body');
    const cu = document.title;
    if (tieuDe) document.title = `${tieuDe} – Brewvie`;
    return () => { document.body.classList.remove('bw-body'); document.title = cu; };
  }, [tieuDe]);
}

// Phân trang: Trước / các số trang gần trang hiện tại / Sau
export function PhanTrang({ trang, moiTrang, tong, onDoi }) {
  const soTrang = Math.max(1, Math.ceil(tong / moiTrang));
  if (soTrang <= 1) return null;
  const ds = [];
  for (let i = 1; i <= soTrang; i += 1) if (i === 1 || i === soTrang || Math.abs(i - trang) <= 1) ds.push(i);
  const hienThi = [];
  ds.forEach((n, i) => { if (i && n - ds[i - 1] > 1) hienThi.push(`gap${n}`); hienThi.push(n); });
  return (
    <nav className="kt-pt" aria-label="Phân trang">
      <button type="button" disabled={trang <= 1} onClick={() => onDoi(trang - 1)}>Trước</button>
      {hienThi.map(n => (typeof n === 'string'
        ? <span key={n} aria-hidden="true">…</span>
        : <button key={n} type="button" className={n === trang ? 'is-on' : ''} aria-current={n === trang ? 'page' : undefined} onClick={() => onDoi(n)}>{n}</button>))}
      <button type="button" disabled={trang >= soTrang} onClick={() => onDoi(trang + 1)}>Sau</button>
    </nav>
  );
}

// Thông báo ngắn ở đáy màn hình (tự tắt)
export function useThongBao() {
  const [tb, setTb] = useState('');
  useEffect(() => { if (!tb) return undefined; const t = setTimeout(() => setTb(''), 2600); return () => clearTimeout(t); }, [tb]);
  const Hop = () => <div className="kt-tb" role="status" aria-live="polite">{tb}</div>;
  return [setTb, Hop];
}

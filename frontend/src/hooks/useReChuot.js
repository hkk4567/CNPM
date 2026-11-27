// Xem nhanh khi rê chuột (hover) trên bảng Main-Sub: onReDong(dòng) đặt `re` sau `ms` mili-giây (lướt nhanh qua nhiều dòng không gọi API liên tục);
// onRoiBang() hoặc xoa() bỏ `re`. Dòng đã bấm chọn (ghim) do trang tự giữ; khi `re` khác null thì sub form hiện dòng `re`.
import { useCallback, useEffect, useRef, useState } from 'react';

export function useReChuot(ms = 120) {
  const [re, setRe] = useState(null);
  const hen = useRef(null);
  const xoa = useCallback(() => { clearTimeout(hen.current); setRe(null); }, []);
  const onReDong = useCallback(d => { clearTimeout(hen.current); hen.current = setTimeout(() => setRe(d), ms); }, [ms]);
  useEffect(() => () => clearTimeout(hen.current), []);
  return { re, onReDong, onRoiBang: xoa, xoa };
}

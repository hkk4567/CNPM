// useApi(ham, [phụ thuộc], tuyChon?): chạy ham() khi phụ thuộc đổi; trả { data, loading, dangLamMoi, error, reload }. Bỏ qua kết quả của lần gọi cũ.
//
// Không truyền tuyChon  -> hành vi cũ: mỗi lần phụ thuộc đổi là gọi lại, không cache.
// Truyền tuyChon { khoa, ttl, nhan, bat } -> dùng cache (bat: false = tắt, không gọi gì) (api/cache.js), khóa tạo bằng taoKhoa(...) từ ĐÚNG các tham số của request:
//   - có dữ liệu còn tươi (tuổi < ttl)       : hiện ngay, KHÔNG gọi server, loading = false
//   - có dữ liệu nhưng HẾT HẠN                : hiện dữ liệu cũ ngay (loading = false), làm mới nền (dangLamMoi = true)
//   - có dữ liệu nhưng BỊ VÔ HIỆU HÓA (vừa ghi): không hiện dữ liệu cũ (biết chắc là sai), loading = true rồi tải mới
//   - chưa có dữ liệu                         : loading = true rồi gọi server
//   - nhiều component cùng khóa               : gộp thành 1 request; một nơi tải xong thì mọi nơi cùng cập nhật
//   - reload()                                : luôn gọi server (dùng sau khi ghi), rồi cập nhật cache cho mọi nơi dùng chung khóa
//   - khoa bị voHieu(nhan) ở nơi khác         : tự tải lại nếu đang hiển thị
import { useCallback, useEffect, useRef, useState } from 'react';
import * as cache from '../api/cache.js';

// Có dữ liệu để hiện ngay: có data và KHÔNG bị vô hiệu hóa (đã biết chắc là sai thì không hiện, chờ dữ liệu mới).
const hienDuoc = khoa => cache.coData(khoa) && !cache.biVoHieu(khoa);

export function useApi(ham, deps = [], tuyChon = null) {
  const khoa = tuyChon?.khoa ?? null;
  const [data, setData] = useState(() => (khoa && hienDuoc(khoa) ? cache.doc(khoa).data : null));
  const [loading, setLoading] = useState(() => !(khoa && hienDuoc(khoa)) && tuyChon?.bat !== false);   // đang tắt (bat: false) thì không có gì để chờ, khỏi nháy "Đang tải"
  const [dangLamMoi, setDangLamMoi] = useState(false);
  const [error, setError] = useState(null);
  const lanGoi = useRef(0);
  const hamMoi = useRef(ham);
  hamMoi.current = ham;
  const optMoi = useRef(tuyChon);
  optMoi.current = tuyChon;

  const chay = useCallback((ep = false) => {
    const lan = ++lanGoi.current;
    const o = optMoi.current;

    if (o?.bat === false) { setLoading(false); setDangLamMoi(false); return Promise.resolve(); }   // đang tắt (ví dụ chế độ tìm cục bộ không cần gọi máy chủ)

    if (!o?.khoa) {                                    // ---- đường cũ, không cache ----
      setLoading(true);
      return hamMoi.current()
        .then(d => { if (lan === lanGoi.current) { setData(d); setError(null); } })
        .catch(e => { if (lan === lanGoi.current) setError(e); })
        .finally(() => { if (lan === lanGoi.current) setLoading(false); });
    }

    // ---- đường có cache ----
    const coSan = hienDuoc(o.khoa);
    if (coSan) { setData(cache.doc(o.khoa).data); setError(null); }
    if (!ep && coSan && !cache.cu(o.khoa, o.ttl)) {    // còn tươi: không gọi server
      setLoading(false); setDangLamMoi(false);
      return Promise.resolve();
    }
    if (coSan) setDangLamMoi(true); else setLoading(true);   // có dữ liệu cũ thì không nháy "Đang tải…"
    return cache.lay(o.khoa, hamMoi.current, { ttl: o.ttl, nhan: o.nhan, ep, khongGiaHan: o.khongGiaHan })
      .then(d => { if (lan === lanGoi.current) { setData(d); setError(null); } })
      .catch(e => { if (lan === lanGoi.current) setError(e); })
      .finally(() => { if (lan === lanGoi.current) { setLoading(false); setDangLamMoi(false); } });
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { chay(); }, [...deps, khoa, tuyChon?.bat !== false]);

  // Nhận tin từ cache: nơi khác tải xong (cập nhật data) hoặc vô hiệu hóa khóa này (tải lại).
  useEffect(() => {
    if (!khoa) return undefined;
    return cache.nghe(khoa, tin => {
      if (tin.loai === 'du-lieu') { setData(tin.data); setError(null); } else chay();
    });
  }, [khoa, chay]);

  const reload = useCallback(() => chay(true), [chay]);
  return { data, loading, dangLamMoi, error, reload };
}

// Dùng một nguồn dữ liệu khai báo ở lớp api (api/nguon.js): useNguon(nguonCa).
// useNguon(nguonX, { bat: false }) = tạm tắt (ví dụ ô nhập đang sai, hoặc chưa có từ khóa) mà không gọi gì.
export const useNguon = (n, them = null) => useApi(n.ham, [], them ? { ...n.tuyChon, ...them } : n.tuyChon);

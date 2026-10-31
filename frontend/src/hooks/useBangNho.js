// Hai hook dùng nguồn "toàn bảng" (api/nguon.js nguonBang) cho tìm kiếm cục bộ.
//
// useDong(nguonBang, viTu?)  : trả mảng dòng (dùng cho ô chọn); viTu (tùy chọn, phải là hàm ổn định) lọc thêm. Dùng CHUNG mục cache với trang danh sách.
// useBangNho({...})          : cho trang danh sách có tìm kiếm + bộ lọc + phân trang.
//    - bảng đã tải đủ (daDu)  -> lọc, đếm, phân trang ngay trong bộ nhớ: gõ phím / đổi bộ lọc / sang trang = 0 request, kết quả hiện tức thì
//    - bảng quá lớn           -> quay về chế độ máy chủ như trước (debounce 300ms, cache theo khóa từng trang + từ khóa)
//   Trả { data: { data: dòngCủaTrang, tong_so_ban_ghi }, loading, error, reload, trang, doiTrang, cheDo } để trang dùng gần như như cũ.
import { useMemo, useState } from 'react';
import { useApi, useNguon } from './useApi.js';
import { useTre } from './useTre.js';
import { catTrang, chuanHoa, khopBoLoc, khopTuKhoa } from '../utils/tim-kiem.js';

export function useDong(nguonBang, viTu = null) {
  const b = useNguon(nguonBang);
  const data = useMemo(() => { const ds = b.data?.data ?? []; return viTu ? ds.filter(viTu) : ds; }, [b.data]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, loading: b.loading, error: b.error, reload: b.reload };
}

// bang: nguonBang; mayChu(thamSo): trả nguon() cho chế độ máy chủ; tim: chữ đang gõ; boLoc: { trang_thai: '', ... } (rỗng = không lọc);
// truongTim: các trường khớp từ khóa (cùng các cột mà backend LIKE); moiTrang: số dòng mỗi trang.
export function useBangNho({ bang, mayChu, tim, boLoc = {}, truongTim, moiTrang }) {
  const tuKhoa = tim.trim();
  const khoaLoc = JSON.stringify([tuKhoa, boLoc]);
  const [trang, setTrang] = useState(1);
  const [khoaTruoc, setKhoaTruoc] = useState(khoaLoc);
  if (khoaTruoc !== khoaLoc) { setKhoaTruoc(khoaLoc); setTrang(1); }          // đổi từ khóa/bộ lọc thì về trang 1 (đặt lại ngay lúc vẽ, không cần effect)

  const b = useNguon(bang);
  const cucBo = !!b.data?.daDu;
  const tuKhoaTre = useTre(tuKhoa, 300);                                       // chỉ dùng ở chế độ máy chủ
  const sv = mayChu({ tu_khoa: tuKhoaTre, ...boLoc, trang, moi_trang: moiTrang });
  const m = useApi(sv.ham, [tuKhoaTre, khoaLoc, trang], { ...sv.tuyChon, bat: !!b.data && !cucBo });

  const hop = useMemo(() => {
    if (!cucBo) return null;
    const k = chuanHoa(tuKhoa);
    return b.data.data.filter(r => khopBoLoc(r, boLoc) && khopTuKhoa(r, truongTim, k));
  }, [b.data, cucBo, khoaLoc]); // eslint-disable-line react-hooks/exhaustive-deps

  const doiTrang = t => setTrang(t);
  if (cucBo) {
    return { data: { data: catTrang(hop, trang, moiTrang), tong_so_ban_ghi: hop.length }, loading: false, error: b.error, reload: b.reload, trang, doiTrang, cheDo: 'cuc-bo' };
  }
  return {
    data: m.data ? { data: m.data.data, tong_so_ban_ghi: m.data.tong_so_ban_ghi } : null,
    loading: b.loading || (!!b.data && m.loading), error: b.error || m.error,
    reload: () => Promise.all([b.reload(), m.reload()]), trang, doiTrang, cheDo: 'may-chu',
  };
}

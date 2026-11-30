// taoGioiHan(toiDa, cuaSoMs, thongBao): middleware giới hạn số lần gọi theo IP trong một cửa sổ thời gian (429 khi vượt).
// Bộ nhớ tiến trình là đủ cho một máy chủ nhỏ; mỗi lần gọi taoGioiHan có bộ đếm riêng.
function taoGioiHan(toiDa, cuaSo, thongBao) {
  const luot = new Map();
  return function gioiHan(req, res, next) {
    const bayGio = Date.now();
    const khoa = req.ip || 'khong-ro';
    const ds = (luot.get(khoa) || []).filter(t => bayGio - t < cuaSo);
    if (ds.length >= toiDa) return res.status(429).json({ ok: false, loi: 'QUA_NHIEU_YEU_CAU', thong_bao: thongBao });
    ds.push(bayGio);
    luot.set(khoa, ds);
    if (luot.size > 5000) for (const [k, v] of luot) if (!v.some(t => bayGio - t < cuaSo)) luot.delete(k);
    next();
  };
}

module.exports = { taoGioiHan };

// Order online: đơn khách tự đặt qua web. Nhân viên CHỌN một đơn rồi bấm "Phục vụ đơn này".
// Tự làm mới mỗi 15 giây khi đang mở màn này để thấy đơn mới / đơn đã có người phục vụ.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTai } from '../../hooks/useTai';
import { usePhien } from '../../context/Phien';
import { chuaCoNguoiNhan, orderOnline, phucVuOrder, type Order } from '../../api/hoa-don';
import { thongBaoLoi } from '../../api/http';
import { Banner, Chip, Chu, Nut } from '../../components/ui';
import { gioTuIso, tien } from '../../utils/tien';
import { bo, mau } from '../../theme';

type Loc = 'cho' | 'xong';
const LOC: { ma: Loc; ten: string }[] = [{ ma: 'cho', ten: 'Chờ phục vụ' }, { ma: 'xong', ten: 'Đã phục vụ hôm nay' }];
const TAI_LAI_MS = 15000;
// Hệ thống gắn nhãn "[Online] tên - SĐT | " vào ghi chú dòng đầu; thẻ đơn đã có tên + SĐT khách nên chỉ hiện phần khách ghi
const ghiChuKhach = (g: string | null) => (g ?? '').replace(/^\[Online\] .*? - 0\d{9}( \| )?/, '').trim();
const phaiTra = (o: Order) => o.uu_dai?.tong_phai_tra ?? o.tong_tien_tam_tinh;

export default function OrderOnline() {
  const router = useRouter();
  const kv = useSafeAreaInsets();
  const { nguoiDung } = usePhien();
  const [loc, setLoc] = useState<Loc>('cho');
  const [chon, setChon] = useState<number | null>(null);
  const [dangPhucVu, setDangPhucVu] = useState(false);
  const [loiPv, setLoiPv] = useState<string | null>(null);
  const [vuaXong, setVuaXong] = useState<string | null>(null);
  const { duLieu, dangTai, dangLamMoi, loi, taiLai, lamMoi, taiNgam } = useTai(() => orderOnline(), 'online');
  // Từ màn Order (hoặc chi tiết) bấm vào một đơn online chưa có người nhận -> tới đây với đơn đó đã được chọn sẵn; nhân viên bấm "Phục vụ đơn này" để nhận
  const { chon: chonTruoc, t: lanChuyen } = useLocalSearchParams<{ chon?: string; t?: string }>();
  const [huongDan, setHuongDan] = useState<number | null>(null);
  const [khoaDaNhan, setKhoaDaNhan] = useState('');
  const khoaChuyen = `${chonTruoc ?? ''}|${lanChuyen ?? ''}`;
  if (chonTruoc && Number.isFinite(Number(chonTruoc)) && khoaChuyen !== khoaDaNhan) {   // điều chỉnh state ngay lúc render khi có yêu cầu chọn đơn mới (không cần effect)
    setKhoaDaNhan(khoaChuyen); setLoc('cho'); setChon(Number(chonTruoc)); setHuongDan(Number(chonTruoc)); setLoiPv(null); setVuaXong(null);
  }

  // Tải lại khi quay về màn + định kỳ khi màn đang được xem
  const [dangXem, setDangXem] = useState(false);
  useFocusEffect(useCallback(() => { taiNgam(); setDangXem(true); return () => setDangXem(false); }, [])); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!dangXem) return undefined;
    const t = setInterval(() => taiNgam(), TAI_LAI_MS);
    return () => clearInterval(t);
  }, [dangXem]); // eslint-disable-line react-hooks/exhaustive-deps

  const tatCa = duLieu ?? [];
  const soCho = tatCa.filter((o) => o.trang_thai === 'dang_pha_che').length;
  const ds = tatCa.filter((o) => (loc === 'cho' ? o.trang_thai === 'dang_pha_che' : o.trang_thai === 'da_phuc_vu'));
  const dangChon = tatCa.find((o) => o.ma_hoa_don === chon) ?? null;
  const choPhucVu = dangChon?.trang_thai === 'dang_pha_che';
  const nguoiKhacNhan = !!dangChon?.ma_nhan_vien_phuc_vu && dangChon.ma_nhan_vien_phuc_vu !== nguoiDung?.ma_nhan_vien;   // người khác đã nhận: không nhận được nữa
  const chuaNhan = !!dangChon && chuaCoNguoiNhan(dangChon);   // chưa ai nhận (khác với đã nhận nhưng đang làm thêm món)

  async function phucVu() {
    if (!dangChon) return;
    setDangPhucVu(true); setLoiPv(null); setVuaXong(null);
    try {
      await phucVuOrder(dangChon.ma_hoa_don);
      setVuaXong(`Đã phục vụ order #${dangChon.so_thu_tu}`);
      setChon(null);
    } catch (e) {
      // 409: người khác vừa phục vụ trước (hoặc order đã hủy/thanh toán): báo rõ rồi tải lại danh sách cho đúng thực tế
      setLoiPv(thongBaoLoi(e));
      setChon(null);
    } finally { setDangPhucVu(false); taiNgam(); }
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={[s.dau, { paddingTop: kv.top + 12 }]}>
        <View style={s.hang}>
          <Chu kieu="tieuDe">Order online</Chu>
          {soCho > 0 && <View style={s.dem} accessibilityLabel={`${soCho} đơn chờ phục vụ`}><Chu kieu="nhan" style={{ color: '#fff' }}>{soCho}</Chu></View>}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
          {LOC.map((d) => (
            <Pressable key={d.ma} accessibilityRole="button" accessibilityState={{ selected: loc === d.ma }} onPress={() => { setLoc(d.ma); setChon(null); }}
              style={[s.loc, loc === d.ma && { backgroundColor: mau.teal, borderColor: mau.teal }]}>
              <Chu kieu="nhan" style={{ color: loc === d.ma ? '#fff' : mau.ink }}>{d.ten}</Chu>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: loiPv || vuaXong || loi ? 12 : 0, gap: 8 }}>
        {loi ? <Banner taiLai={taiLai}>{loi}</Banner> : null}
        {loiPv ? <Banner loai="canhBao">{loiPv}</Banner> : null}
        {vuaXong ? <Banner loai="ok">{vuaXong}</Banner> : null}
        {huongDan !== null && dangChon?.ma_hoa_don === huongDan && chuaNhan
          ? <Banner loai="canhBao">Đơn #{dangChon.so_thu_tu} do khách đặt online, chưa có nhân viên nhận. Bấm “Phục vụ đơn này” để nhận đơn, sau đó mới thanh toán được.</Banner> : null}
      </View>
      {dangTai && !duLieu ? <ActivityIndicator color={mau.teal} style={{ marginTop: 40 }} /> : null}
      {duLieu && !loi && (
        <FlatList<Order> data={ds} keyExtractor={(o) => String(o.ma_hoa_don)} extraData={chon}
          contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 24 }}
          refreshControl={<RefreshControl refreshing={dangLamMoi} onRefresh={lamMoi} colors={[mau.teal]} />}
          ListEmptyComponent={<Chu style={{ color: mau.muted, textAlign: 'center', marginTop: 30 }}>{loc === 'cho' ? 'Chưa có đơn online nào đang chờ' : 'Hôm nay chưa phục vụ đơn online nào'}</Chu>}
          renderItem={({ item: o }) => {
            const chonO = o.ma_hoa_don === chon;
            const cho = o.trang_thai === 'dang_pha_che';
            return (
              <Pressable accessibilityRole="button" accessibilityLabel={`Order online ${o.so_thu_tu}`} accessibilityState={{ selected: chonO }}
                onPress={() => { setChon(chonO ? null : o.ma_hoa_don); setLoiPv(null); setVuaXong(null); }} style={[s.the, chonO && s.theChon]}>
                <View style={s.hang}>
                  <Chu kieu="tieuMuc">#{o.so_thu_tu}</Chu>
                  <Chip nhan={cho ? 'Chờ phục vụ' : 'Đã phục vụ'} loai={cho ? 'canhBao' : 'ok'} />
                  {chonO && <Ionicons name="checkmark-circle" size={20} color={mau.teal} />}
                  <Chu kieu="nho" style={{ marginLeft: 'auto' }}>{gioTuIso(o.thoi_gian_tao)}</Chu>
                </View>
                <Chu kieu="nhan">{o.ten_khach_hang ?? 'Khách'}{o.so_dien_thoai_khach ? ` · ${o.so_dien_thoai_khach}` : ''}</Chu>
                <View style={{ gap: 2 }}>
                  {o.chi_tiet.map((d) => (
                    <Chu key={d.ma_chi_tiet} kieu="than">{d.so_luong} × {d.ten_san_pham}{ghiChuKhach(d.ghi_chu) ? ` (${ghiChuKhach(d.ghi_chu)})` : ''}</Chu>
                  ))}
                </View>
                {o.uu_dai?.voucher ? <Chu kieu="nho" style={{ color: mau.okChu }}>Voucher {o.uu_dai.voucher.ma_code} −{tien(o.uu_dai.voucher.so_tien)}</Chu> : null}
                <View style={s.hang}>
                  {o.ten_nhan_vien_phuc_vu
                    ? <Chu kieu="nho" style={{ flex: 1 }}>{o.ten_nhan_vien_phuc_vu}{o.thoi_gian_phuc_vu ? ` · ${gioTuIso(o.thoi_gian_phuc_vu)}` : ''}</Chu>
                    : <View style={{ flex: 1 }} />}
                  <Chu kieu="tieuMuc">{tien(phaiTra(o))}</Chu>
                </View>
              </Pressable>
            );
          }} />
      )}
      {dangChon && (
        <View style={[s.thanh, { paddingBottom: 12 }]}>
          <View style={{ flex: 1 }}>
            <Chu kieu="nhan">Order #{dangChon.so_thu_tu} · {tien(phaiTra(dangChon))}</Chu>
            {chuaNhan
              ? <Chu kieu="nho" style={{ color: mau.muted }}>Nhận đơn trước, rồi mới thanh toán được</Chu>
              : <Pressable accessibilityRole="link" onPress={() => router.push(`/order/${dangChon.ma_hoa_don}`)}><Chu kieu="nho" style={{ color: mau.teal }}>Xem chi tiết / thanh toán</Chu></Pressable>}
          </View>
          {choPhucVu && nguoiKhacNhan
            ? <Chu kieu="nho" style={{ color: mau.muted, maxWidth: 170, textAlign: 'right' }}>Đã do {dangChon?.ten_nhan_vien_phuc_vu ?? 'nhân viên khác'} nhận</Chu>
            : choPhucVu
            ? <Nut nhan="Phục vụ đơn này" onPress={phucVu} dangXuLy={dangPhucVu} style={{ minWidth: 170 }} />
            : <Nut nhan="Xem chi tiết" kieu="vien" onPress={() => router.push(`/order/${dangChon.ma_hoa_don}`)} style={{ minWidth: 150 }} />}
        </View>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  dau: { backgroundColor: mau.be, paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: mau.line, gap: 10 },
  hang: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dem: { minWidth: 26, height: 26, borderRadius: 13, backgroundColor: mau.loi, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  loc: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5, borderColor: mau.lineInput, justifyContent: 'center', backgroundColor: mau.be },
  the: { backgroundColor: mau.be, borderRadius: bo.lon, borderWidth: 1.5, borderColor: mau.line, padding: 14, gap: 6, minHeight: 64 },
  theChon: { borderColor: mau.teal, backgroundColor: mau.tealHang },
  thanh: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: mau.be, borderTopWidth: 1, borderTopColor: mau.line, paddingHorizontal: 16, paddingTop: 12 },
});

// Nhập mã voucher cho order (mỗi order tối đa 1 voucher). Lỗi (mã sai, hết hạn, chưa đủ đơn tối thiểu...) hiện ngay trong hộp thoại.
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, View } from 'react-native';
import { thongBaoLoi } from '../api/http';
import { bo, mau } from '../theme';
import { Banner, Chu, Nut, TruongNhap } from './ui';

type Props = { hien: boolean; onApDung: (maCode: string) => Promise<void>; onHuy: () => void };

export function HopVoucher({ hien, onApDung, onHuy }: Props) {
  const [ma, setMa] = useState('');
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);

  const ap = async () => {
    const x = ma.trim();
    if (!x) { setLoi('Nhập mã voucher'); return; }
    setDang(true); setLoi('');
    try { await onApDung(x); } catch (e) { setLoi(thongBaoLoi(e)); } finally { setDang(false); }
  };

  return (
    <Modal visible={hien} transparent animationType="fade" onRequestClose={onHuy}>
      <KeyboardAvoidingView style={s.nen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.hop} accessibilityViewIsModal>
          <Chu kieu="tieuMuc">Nhập voucher</Chu>
          <Chu kieu="nho">Mỗi order dùng tối đa một voucher, áp sau khuyến mãi hóa đơn. Mã không phân biệt hoa thường. Voucher giới hạn theo khách cần gắn khách thành viên cho order trước.</Chu>
          {loi ? <Banner>{loi}</Banner> : null}
          <TruongNhap nhan="Mã voucher" value={ma} onChangeText={(t) => { setMa(t); setLoi(''); }} maxLength={30} returnKeyType="done" onSubmitEditing={ap} />
          <View style={s.hang}>
            <Nut nhan="Đóng" kieu="vien" onPress={onHuy} style={{ flex: 1 }} />
            <Nut nhan="Áp dụng" dangXuLy={dang} onPress={ap} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  nen: { flex: 1, backgroundColor: 'rgba(26,43,42,0.5)', justifyContent: 'center', padding: 20 },
  hop: { backgroundColor: mau.be, borderRadius: bo.lon, padding: 18, gap: 12 },
  hang: { flexDirection: 'row', gap: 10, marginTop: 4 },
});

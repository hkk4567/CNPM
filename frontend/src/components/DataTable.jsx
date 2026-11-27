// Bảng dữ liệu dùng chung. cot: [{ khoa, tieuDe, hienThi?(dong), canPhai? }]. Bấm hàng (hoặc Enter) gọi onChonDong; rê chuột / focus vào hàng gọi onReDong(dong), rời bảng gọi onRoiBang(); phím ↑/↓ chuyển sang hàng trước/sau và chọn luôn (kiểu Main-Sub).
export default function DataTable({ cot, dong, khoaDong, dangChon, onChonDong, onReDong, onRoiBang, dangTai, trong = 'Không có dữ liệu', tenBang }) {
  return (
    <div className="bang-boc">
      <table className="bang" aria-label={tenBang} aria-busy={dangTai} onMouseLeave={onRoiBang}>
        <thead>
          <tr>{cot.map(c => <th key={c.khoa} scope="col" className={c.canPhai ? 'phai' : undefined}>{c.tieuDe}</th>)}</tr>
        </thead>
        <tbody>
          {dong.map((d, i) => {
            const k = d[khoaDong];
            const chon = dangChon === k;
            const mo = (d.__mo ? ' mo' : '') + (d.__canhBao ? ' canh-bao-dong' : '');
            return (
              <tr key={k} className={`${onChonDong ? 'bam' : ''}${chon ? ' chon' : ''}${mo}`}
                  tabIndex={onChonDong ? 0 : undefined} aria-selected={onChonDong ? chon : undefined}
                  onClick={onChonDong ? () => onChonDong(d) : undefined}
                  onMouseEnter={onReDong ? () => onReDong(d) : undefined}
                  onKeyDown={onChonDong ? e => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onChonDong(d); }
                    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                      const ke = e.key === 'ArrowDown' ? dong[i + 1] : dong[i - 1];
                      const hang = e.key === 'ArrowDown' ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling;
                      if (ke && hang) { e.preventDefault(); hang.focus(); onChonDong(ke); }
                    }
                  } : undefined}>
                {cot.map(c => <td key={c.khoa} className={c.canPhai ? 'phai' : undefined}>{c.hienThi ? c.hienThi(d) : d[c.khoa]}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!dong.length && <div className="bang-rong">{dangTai ? 'Đang tải…' : trong}</div>}
    </div>
  );
}

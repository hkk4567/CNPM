// Đưa một Blob xuống máy người dùng bằng thẻ <a download> tạm.
export function luuBlob(blob, tenFile) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = tenFile;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

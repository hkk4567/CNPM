// useTre(giaTri, ms): giá trị chỉ đổi sau khi `giaTri` đứng yên `ms` mili giây (chống gọi API mỗi phím bấm).
import { useEffect, useState } from 'react';

export function useTre(giaTri, ms = 300) {
  const [tre, setTre] = useState(giaTri);
  useEffect(() => { const t = setTimeout(() => setTre(giaTri), ms); return () => clearTimeout(t); }, [giaTri, ms]);
  return tre;
}

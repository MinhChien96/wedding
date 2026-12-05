import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { directUrl, mediaUrl, posStyle, variantsOf } from '../site.js';

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

// Ảnh trên thiệp: p = { src, x, y, z }. Ảnh có sẵn hiện ngay, ảnh tải lên (fb:<id>) tải từ Firebase rồi mới hiện.
export function useMedia(src, kind = 'f') {
  const [url, setUrl] = useState(() => directUrl(src, kind));
  useEffect(() => {
    let live = true;
    setUrl(directUrl(src, kind));
    mediaUrl(src, kind).then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
  }, [src, kind]);
  return url;
}

const setRef = (r, node) => { if (typeof r === 'function') r(node); else if (r) r.current = node; };

// Ảnh có sẵn: <picture> AVIF → WebP → JPEG, mỗi định dạng 6 cỡ. Đo khung thật của ảnh (ảnh "cover" bị cắt thì
// phần hiện ra to hơn khung; cộng thêm độ phóng z và hiệu ứng zoom) rồi đặt sizes → trình duyệt tự nhân với
// mật độ điểm ảnh của màn hình và tải cỡ vừa đủ nét. Chưa đo xong thì chưa tải, để khỏi tải nhầm cỡ.
function Responsive({ v, p, style, zoom, fref, ...rest }) {
  const el = useRef(null);
  const [sizes, setSizes] = useState('');
  const z = Math.max(1, Number(p?.z) || 1) * zoom;
  const ref = useCallback((node) => { el.current = node; setRef(fref, node); }, [fref]);
  useLayoutEffect(() => {
    const img = el.current;
    if (!img) return undefined;
    const measure = () => {
      const w = img.clientWidth;
      const h = img.clientHeight;
      if (!w) return;
      const need = Math.ceil((Math.max(w, h * v.aspect) * z) / 20) * 20;
      // Chỉ tăng, không giảm: đã có ảnh to thì không đổi sang ảnh nhỏ hơn
      setSizes((s) => (s && parseInt(s, 10) >= need ? s : `${need}px`));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(img);
    return () => ro.disconnect();
  }, [v, z]);
  return (
    <picture style={{ display: 'contents' }}>
      {sizes && <source type="image/avif" srcSet={v.set('avif')} sizes={sizes} />}
      {sizes && <source type="image/webp" srcSet={v.set('webp')} sizes={sizes} />}
      <img ref={ref} alt="" draggable={false} decoding="async" {...rest}
        sizes={sizes || undefined} srcSet={sizes ? v.set('jpg') : undefined} src={sizes ? v.fallback : BLANK}
        style={{ ...posStyle(p), ...style }} />
    </picture>
  );
}

// Ảnh tải lên ở trang quản trị: một cỡ lớn (f, rộng 1440px) và một cỡ nhỏ (t, 720px)
function Uploaded({ p, kind, style, fref, ...rest }) {
  const url = useMedia(p?.src, kind);
  return <img ref={fref} alt="" draggable={false} decoding="async" {...rest} src={url || BLANK} style={{ ...posStyle(p), ...style }} />;
}

// zoom: hiệu ứng phóng thêm (ảnh bìa có zoom chậm tới 1,15 lần) để chọn ảnh đủ nét
const Photo = forwardRef(({ p, kind = 'f', zoom = 1, ...rest }, ref) => {
  const v = variantsOf(p?.src);
  return v ? <Responsive v={v} p={p} zoom={zoom} fref={ref} {...rest} /> : <Uploaded p={p} kind={kind} fref={ref} {...rest} />;
});
export default Photo;

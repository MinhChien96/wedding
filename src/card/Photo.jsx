import { forwardRef, useEffect, useState } from 'react';
import { directUrl, mediaUrl, posStyle } from '../site.js';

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

const Photo = forwardRef(({ p, kind = 'f', style, ...rest }, ref) => {
  const url = useMedia(p?.src, kind);
  return <img ref={ref} alt="" draggable={false} {...rest} src={url || BLANK} style={{ ...posStyle(p), ...style }} />;
});
export default Photo;

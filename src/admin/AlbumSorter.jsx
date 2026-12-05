// Album trong trang quản trị: lưới ảnh nhỏ, giữ & kéo để đổi thứ tự (điện thoại: giữ ngón tay ~0,3 giây rồi kéo;
// máy tính: bấm giữ chuột rồi kéo), chạm vào ảnh để mở các lệnh (ảnh to / nhỏ, vị trí, lên đầu, xuống cuối, bỏ).
import { useEffect, useRef, useState } from 'react';
import { posStyle } from '../site.js';
import { useMedia } from '../card/Photo.jsx';
import { albumLayout } from '../card/Album.jsx';
import { Modal } from './ui.jsx';

const LONG_PRESS = 280; // ms giữ ngón tay trước khi kéo (ngắn hơn thì coi như cuộn trang)
const SLOP = 8; // px lệch tay vẫn tính là chạm

function Thumb({ p, kind = 't' }) {
  const url = useMedia(p?.src, kind);
  return url ? <img src={url} alt="" draggable={false} style={posStyle(p)} /> : <i className="ad-ph-empty" />;
}

export const moveItem = (list, from, to) => {
  const l = [...list];
  const [x] = l.splice(from, 1);
  l.splice(to, 0, x);
  return l;
};

export default function AlbumSorter({ album, setAlbum, onEditPos, ratioOf }) {
  const [drag, setDrag] = useState(null); // { from, to, x, y, w, h, dx, dy }
  const [menu, setMenu] = useState(-1);
  const gridRef = useRef(null);
  const st = useRef(null); // trạng thái cử chỉ đang diễn ra
  const layout = albumLayout(album);

  // Thứ tự đang hiện (khi kéo: ảnh đang kéo chen vào chỗ mới, các ảnh khác dịch theo)
  const order = album.map((_, i) => i);
  const shown = drag ? moveItem(order, drag.from, drag.to) : order;

  useEffect(() => {
    // Đang kéo bằng ngón tay → chặn cuộn trang
    const stopScroll = (e) => { if (st.current?.active) e.preventDefault(); };
    addEventListener('touchmove', stopScroll, { passive: false });
    return () => removeEventListener('touchmove', stopScroll);
  }, []);

  const scroller = () => gridRef.current?.closest('#card') || document.scrollingElement;

  // Chỗ gần ngón tay nhất (các ô cùng cỡ nên lấy theo vị trí ô lúc bắt đầu kéo, cộng phần đã cuộn)
  const targetAt = (s, x, y) => {
    const dy = scroller().scrollTop - s.scroll0;
    let best = s.from;
    let bd = Infinity;
    s.slots.forEach((r, i) => {
      const d = (r.cx - x) ** 2 + (r.cy - dy - y) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  };

  const begin = (s) => {
    s.active = true;
    const tiles = [...gridRef.current.children];
    s.slots = tiles.map((t) => { const r = t.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; });
    s.scroll0 = scroller().scrollTop;
    navigator.vibrate?.(15);
    setDrag({ from: s.from, to: s.from, x: s.x, y: s.y, w: s.rect.width, h: s.rect.height, dx: s.x0 - s.rect.left, dy: s.y0 - s.rect.top });
    // Kéo sát mép trên / dưới màn hình → tự cuộn
    const loop = () => {
      if (!st.current?.active) return;
      const sc = scroller();
      const edge = 70;
      const v = s.y < edge ? -(edge - s.y) / 4 : s.y > innerHeight - edge ? (s.y - innerHeight + edge) / 4 : 0;
      if (v) { sc.scrollTop += v; update(s); }
      s.raf = requestAnimationFrame(loop);
    };
    s.raf = requestAnimationFrame(loop);
  };
  const update = (s) => {
    const to = targetAt(s, s.x, s.y);
    setDrag((d) => (d ? { ...d, x: s.x, y: s.y, to } : d));
  };
  const finish = (s, cancelled) => {
    clearTimeout(s.timer);
    cancelAnimationFrame(s.raf);
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerup', onUp);
    removeEventListener('pointercancel', onCancel);
    if (s.active) {
      const to = targetAt(s, s.x, s.y);
      if (!cancelled && to !== s.from) setAlbum((a) => moveItem(a, s.from, to));
      setDrag(null);
    }
    st.current = null;
  };
  function onMove(e) {
    const s = st.current;
    if (!s || e.pointerId !== s.id) return;
    s.x = e.clientX;
    s.y = e.clientY;
    const moved = Math.hypot(s.x - s.x0, s.y - s.y0) > SLOP;
    if (!s.active) {
      if (!moved) return;
      if (s.mouse) begin(s); // chuột: kéo là đi luôn
      else { finish(s, true); return; } // ngón tay chưa giữ đủ lâu mà đã di → đang cuộn trang
    }
    s.moved = true;
    update(s);
  }
  function onUp(e) {
    const s = st.current;
    if (!s || e.pointerId !== s.id) return;
    const tap = !s.active && !s.moved;
    finish(s, false);
    if (tap) setMenu(s.from);
  }
  function onCancel(e) {
    const s = st.current;
    if (s && e.pointerId === s.id) finish(s, true);
  }
  const down = (e, i) => {
    if (st.current || (e.button && e.button !== 0)) return;
    const s = {
      id: e.pointerId, from: i, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY,
      mouse: e.pointerType === 'mouse', rect: e.currentTarget.getBoundingClientRect(), active: false, moved: false,
    };
    st.current = s;
    if (!s.mouse) s.timer = setTimeout(() => { if (st.current === s) begin(s); }, LONG_PRESS);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onCancel);
  };

  const m = menu >= 0 && album[menu] ? { p: album[menu], big: layout[menu].big } : null;
  const act = (fn) => { fn(); setMenu(-1); };
  return (
    <>
      <div className="ad-sort" ref={gridRef}>
        {shown.map((orig, pos) => {
          const p = album[orig];
          const isDrag = drag && orig === drag.from;
          return (
            <div key={orig} role="button" tabIndex={0} aria-label={`Ảnh ${pos + 1}`}
              className={`ad-sort-it${isDrag ? ' ph' : ''}${layout[orig].big ? ' big' : ''}`}
              onPointerDown={(e) => down(e, orig)} onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMenu(orig); } }}>
              <Thumb p={p} />
              <span className="ad-sort-n">{pos + 1}</span>
              {layout[orig].big && <span className="ad-sort-big">TO</span>}
            </div>
          );
        })}
      </div>
      {drag && (
        <div className="ad-sort-ghost" style={{ width: drag.w, height: drag.h, transform: `translate(${drag.x - drag.dx}px, ${drag.y - drag.dy}px) scale(1.08) rotate(-2deg)` }}>
          <Thumb p={album[drag.from]} />
          <span className="ad-sort-n">{drag.to + 1}</span>
        </div>
      )}

      <details className="ad-more ad-layout">
        <summary>👀 Xem bố cục trên thiệp</summary>
        <p className="ad-muted small">Lưới 2 cột như trên điện thoại khách. Ảnh “TO” chiếm cả hàng; ảnh lẻ cuối nhóm tự thành ảnh to để lưới không bị hở.</p>
        <div className="ad-mini">
          {layout.map(({ p, big }, i) => (
            <button type="button" key={i} className={`ad-mini-it${big ? ' big' : ''}`} onClick={() => setMenu(i)}>
              <div className="ad-frame" style={{ aspectRatio: ratioOf(big) }}><Thumb p={p} kind={big ? 'f' : 't'} /></div>
              <span className="ad-sort-n">{i + 1}</span>
            </button>
          ))}
        </div>
      </details>

      {m && (
        <Modal onClose={() => setMenu(-1)}>
          <h3 className="ad-modal-t">Ảnh số {menu + 1}</h3>
          <div className="ad-menu-ph"><div className="ad-frame" style={{ aspectRatio: ratioOf(m.big) }}><Thumb p={m.p} kind="f" /></div></div>
          {m.big && !m.p.big && <p className="ad-muted small">Ảnh này đang <b>tự thành ảnh to</b> vì đứng lẻ cuối nhóm (không có ảnh đi cặp).</p>}
          <div className="ad-menu">
            <button className="ad-btn" onClick={() => act(() => setAlbum((a) => a.map((x, j) => (j === menu ? { ...x, big: !x.big } : x))))}>
              {m.p.big ? '▫️ Đổi thành ảnh nhỏ (2 ảnh một hàng)' : '⬛ Đổi thành ảnh to (chiếm cả hàng)'}
            </button>
            <button className="ad-btn" onClick={() => act(() => onEditPos(menu, m.big))}>✥ Chỉnh vị trí ảnh trong khung</button>
            <div className="ad-menu-2">
              <button className="ad-btn" disabled={menu === 0} onClick={() => act(() => setAlbum((a) => moveItem(a, menu, 0)))}>⏫ Đưa lên đầu</button>
              <button className="ad-btn" disabled={menu === album.length - 1} onClick={() => act(() => setAlbum((a) => moveItem(a, menu, a.length - 1)))}>⏬ Xuống cuối</button>
            </div>
            <div className="ad-menu-2">
              <button className="ad-btn" disabled={menu === 0} onClick={() => { setAlbum((a) => moveItem(a, menu, menu - 1)); setMenu(menu - 1); }}>← Lên 1 chỗ</button>
              <button className="ad-btn" disabled={menu === album.length - 1} onClick={() => { setAlbum((a) => moveItem(a, menu, menu + 1)); setMenu(menu + 1); }}>Lùi 1 chỗ →</button>
            </div>
            <button className="ad-btn danger" onClick={() => act(() => setAlbum((a) => a.filter((_, j) => j !== menu)))}>🗑️ Bỏ khỏi album</button>
          </div>
        </Modal>
      )}
    </>
  );
}

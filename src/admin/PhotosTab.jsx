// Hình ảnh: tải ảnh lên, chọn ảnh cho bìa / Save the Date / cảm ơn, sắp xếp album, chỉnh vị trí ảnh trong khung
import { useEffect, useRef, useState } from 'react';
import { BUILTIN, MEDIA_INDEX, MEDIA_PATH, pic, posStyle, rememberMedia } from '../site.js';
import { useMedia } from '../card/Photo.jsx';
import { albumLayout } from '../card/Album.jsx';
import { processImage, newMediaId } from './images.js';
import { dbMessage } from './db.js';
import { Card, Modal } from './ui.jsx';

// Khung của từng chỗ trên thiệp (tỉ lệ rộng / cao, kiểu khung)
const SLOTS = [
  ['cover', 'Ảnh bìa', 'Ảnh trong khung vòm ở trang đầu (ảnh đầu tiên khi mở thiệp)', 3 / 4, 'arch'],
  ['saveDate', 'Save the Date', 'Ảnh tràn màn hình phía sau lịch tháng', 440 / 650, ''],
  ['thanks', 'Ảnh cảm ơn', 'Ảnh ở cuối thiệp, trên chữ “Thank you”', 4 / 5, 'fade'],
];
const FRAME = { small: 3 / 4, big: 4 / 5 };

function Img({ p, kind = 't', className = '', style }) {
  const url = useMedia(p?.src, kind);
  return url ? <img className={className} src={url} alt="" draggable={false} style={{ ...posStyle(p), ...style }} /> : <i className={`ad-ph-empty ${className}`} />;
}

export default function PhotosTab({ api, draft: S, setDraft, toast }) {
  const [uploaded, setUploaded] = useState({});
  const [picker, setPicker] = useState(null); // { multi, onPick }
  const [editing, setEditing] = useState(null); // { path, ratio, shape }
  const [busy, setBusy] = useState('');
  const fileRef = useRef(null);
  useEffect(() => api.watch(MEDIA_INDEX, (v) => setUploaded(v || {})), [api]);

  const library = [
    ...Object.entries(uploaded).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).map(([id, m]) => ({ src: `fb:${id}`, name: m.name || 'Ảnh tải lên', w: m.w, h: m.h, up: true })),
    ...BUILTIN,
  ];
  const setSlot = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const setAlbum = (fn) => setDraft((d) => ({ ...d, album: fn(d.album) }));
  const getAt = (path) => path.split('.').reduce((o, k) => o?.[k], S);
  const setAt = (path, v) => {
    const [k, i] = path.split('.');
    if (i === undefined) setSlot(k, v); else setAlbum((a) => a.map((x, j) => (j === +i ? v : x)));
  };

  // Tải ảnh lên: thu nhỏ trên máy rồi lưu vào Firebase
  const upload = async (files) => {
    const list = [...files].filter((f) => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name));
    if (!list.length) return;
    const added = [];
    for (let i = 0; i < list.length; i++) {
      setBusy(`Đang tải ảnh ${i + 1}/${list.length}…`);
      try {
        const img = await processImage(list[i]);
        const id = newMediaId();
        await api.update({
          [`${MEDIA_PATH}/${id}`]: { f: img.f, t: img.t },
          [`${MEDIA_INDEX}/${id}`]: { w: img.w, h: img.h, at: Date.now(), name: list[i].name.replace(/\.[^.]+$/, '').slice(0, 40) },
        });
        rememberMedia(`fb:${id}`, 'f', img.f);
        rememberMedia(`fb:${id}`, 't', img.t);
        added.push(`fb:${id}`);
      } catch (e) { toast(`⚠️ ${e.message?.startsWith('Không đọc') ? e.message : dbMessage(e)}`); }
    }
    setBusy('');
    if (added.length) toast(`✅ Đã tải lên ${added.length} ảnh – chọn ảnh cho bìa / album bên dưới`);
    return added;
  };
  const delUpload = async (src) => {
    const used = [S.cover, S.saveDate, S.thanks, ...S.album].some((p) => p.src === src);
    if (!confirm(used ? 'Ảnh này đang dùng trên thiệp. Xoá thì chỗ đó sẽ trống (cần bấm Lưu). Vẫn xoá?' : 'Xoá ảnh này?')) return;
    const id = src.slice(3);
    try {
      await api.update({ [`${MEDIA_PATH}/${id}`]: null, [`${MEDIA_INDEX}/${id}`]: null });
      setDraft((d) => ({
        ...d,
        album: d.album.filter((p) => p.src !== src),
        ...Object.fromEntries(['cover', 'saveDate', 'thanks'].filter((k) => d[k].src === src).map((k) => [k, pic('')])),
      }));
    } catch (e) { toast(`⚠️ ${dbMessage(e)}`); }
  };

  const items = albumLayout(S.album);
  const ed = editing && getAt(editing.path);
  return (
    <section className="ad-sec">
      <Card title="⬆️ Tải ảnh lên" sub="Ảnh tự thu nhỏ trước khi lưu (cạnh dài 1400px). Chọn được nhiều ảnh một lúc.">
        <div className={`ad-drop${busy ? ' busy' : ''}`} onClick={() => !busy && fileRef.current.click()}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) upload(e.dataTransfer.files); }}>
          <b>{busy || '📷 Bấm để chọn ảnh, hoặc kéo thả ảnh vào đây'}</b>
          <small>JPG, PNG, WebP · ảnh dọc đẹp nhất cho thiệp điện thoại</small>
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        {Object.keys(uploaded).length > 0 && (
          <div className="ad-lib">
            {library.filter((p) => p.up).map((p) => (
              <figure key={p.src} className="ad-lib-it">
                <Img p={{ src: p.src }} />
                <button className="ad-icon danger" onClick={() => delUpload(p.src)} title="Xoá ảnh">✕</button>
              </figure>
            ))}
          </div>
        )}
      </Card>

      <Card title="🖼️ Ảnh ở từng chỗ trên thiệp" sub="Bấm “Vị trí” để kéo ảnh cho đẹp trong khung, phóng to nếu muốn.">
        <div className="ad-slots">
          {SLOTS.map(([k, label, hint, ratio, shape]) => (
            <div className="ad-slot" key={k}>
              <div className={`ad-frame ${shape}`} style={{ aspectRatio: ratio }}><Img p={S[k]} kind="f" /></div>
              <b>{label}</b>
              <small>{hint}</small>
              <div className="ad-row">
                <button className="ad-btn sm" onClick={() => setPicker({ onPick: ([src]) => setSlot(k, pic(src, 50, 30)) })}>Đổi ảnh</button>
                <button className="ad-btn sm" disabled={!S[k].src} onClick={() => setEditing({ path: k, ratio, shape })}>Vị trí</button>
                {k !== 'cover' && S[k].src && <button className="ad-btn sm ghost" onClick={() => setSlot(k, pic(''))}>Bỏ ảnh</button>}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="📚 Album" sub="Xem đúng như trên thiệp: lưới 2 cột khung dọc, ảnh “to” chiếm cả hàng. Ảnh lẻ cuối nhóm tự thành ảnh to."
        actions={<button className="ad-btn sm primary" onClick={() => setPicker({ multi: true, onPick: (srcs) => setAlbum((a) => [...a, ...srcs.map((s) => ({ ...pic(s), big: false }))]) })}>＋ Thêm ảnh</button>}>
        {!S.album.length && <div className="ad-empty">Album đang trống – bấm “Thêm ảnh”.</div>}
        <div className="ad-alb">
          {items.map(({ p, big }, i) => (
            <figure className={`ad-alb-it${big ? ' big' : ''}`} key={`${p.src}-${i}`}>
              <div className="ad-frame" style={{ aspectRatio: big ? FRAME.big : FRAME.small }}><Img p={p} kind={big ? 'f' : 't'} /></div>
              <span className="ad-alb-n">{i + 1}{big && !p.big ? ' · tự to' : ''}</span>
              <div className="ad-alb-tools">
                <button className="ad-icon" disabled={!i} onClick={() => setAlbum((a) => { const l = [...a]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; return l; })} title="Lên trước">←</button>
                <button className="ad-icon" disabled={i === items.length - 1} onClick={() => setAlbum((a) => { const l = [...a]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; return l; })} title="Ra sau">→</button>
                <button className={`ad-icon${p.big ? ' on' : ''}`} onClick={() => setAlbum((a) => a.map((x, j) => (j === i ? { ...x, big: !x.big } : x)))} title="Ảnh to / nhỏ">⤢</button>
                <button className="ad-icon" onClick={() => setEditing({ path: `album.${i}`, ratio: big ? FRAME.big : FRAME.small })} title="Chỉnh vị trí">✥</button>
                <button className="ad-icon danger" onClick={() => setAlbum((a) => a.filter((_, j) => j !== i))} title="Bỏ khỏi album">✕</button>
              </div>
            </figure>
          ))}
        </div>
      </Card>

      {picker && (
        <Picker library={library} multi={picker.multi} onClose={() => setPicker(null)} onUpload={upload}
          onPick={(srcs) => { picker.onPick(srcs); setPicker(null); }} />
      )}
      {editing && ed && <PosEditor p={ed} ratio={editing.ratio} shape={editing.shape} onChange={(v) => setAt(editing.path, v)} onClose={() => setEditing(null)} />}
    </section>
  );
}

// Chọn ảnh từ thư viện (ảnh tải lên + ảnh có sẵn)
function Picker({ library, multi, onPick, onClose, onUpload }) {
  const [sel, setSel] = useState([]);
  const fileRef = useRef(null);
  const toggle = (src) => {
    if (!multi) { onPick([src]); return; }
    setSel((s) => (s.includes(src) ? s.filter((x) => x !== src) : [...s, src]));
  };
  return (
    <Modal onClose={onClose} wide>
      <h3 className="ad-modal-t">{multi ? 'Chọn ảnh thêm vào album' : 'Chọn ảnh'}</h3>
      <div className="ad-row"><button className="ad-btn sm" onClick={() => fileRef.current.click()}>⬆️ Tải ảnh mới</button></div>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={async (e) => { const a = await onUpload(e.target.files); e.target.value = ''; if (a?.length && multi) setSel((s) => [...s, ...a]); }} />
      <div className="ad-pick">
        {library.map((p) => (
          <button key={p.src} className={`ad-pick-it${sel.includes(p.src) ? ' on' : ''}`} onClick={() => toggle(p.src)}>
            <Img p={{ src: p.src }} />
            {sel.includes(p.src) && <span className="ad-pick-n">{sel.indexOf(p.src) + 1}</span>}
            <small>{p.up ? '⬆️ ' : ''}{p.name}</small>
          </button>
        ))}
      </div>
      {multi && (
        <div className="ad-row end">
          <button className="ad-btn sm ghost" onClick={onClose}>Huỷ</button>
          <button className="ad-btn sm primary" disabled={!sel.length} onClick={() => onPick(sel)}>Thêm {sel.length || ''} ảnh</button>
        </div>
      )}
    </Modal>
  );
}

// Kéo ảnh để chọn phần hiện trong khung, thanh trượt để phóng to
function PosEditor({ p, ratio, shape, onChange, onClose }) {
  const box = useRef(null);
  const img = useRef(null);
  const drag = useRef(null);
  const down = (e) => {
    e.preventDefault();
    box.current.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, p0: { ...p } };
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const W = box.current.clientWidth;
    const H = box.current.clientHeight;
    const w = img.current?.naturalWidth || W;
    const h = img.current?.naturalHeight || H;
    const s = Math.max(W / w, H / h);
    const z = d.p0.z || 1;
    // Phần ảnh thừa ra ngoài khung (cả phần phóng to) quyết định kéo 1px thì lệch bao nhiêu %;
    // chiều nào ảnh vừa khít (không thừa) thì kéo chiều đó không đổi gì
    const ox = w * s * z - W;
    const oy = h * s * z - H;
    const cl = (v) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
    onChange({
      ...p,
      x: ox > 2 ? cl(d.p0.x - ((e.clientX - d.x) / ox) * 100) : d.p0.x,
      y: oy > 2 ? cl(d.p0.y - ((e.clientY - d.y) / oy) * 100) : d.p0.y,
    });
  };
  const up = () => { drag.current = null; };
  const url = useMedia(p.src, 'f');
  return (
    <Modal onClose={onClose}>
      <h3 className="ad-modal-t">Chỉnh vị trí ảnh</h3>
      <p className="ad-muted small">Kéo ảnh để chọn phần hiện trong khung</p>
      <div ref={box} className={`ad-frame ad-pos ${shape || ''}`} style={{ aspectRatio: ratio }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {url && <img ref={img} src={url} alt="" draggable={false} style={posStyle(p)} />}
        <i className="ad-pos-grid" />
      </div>
      <label className="ad-zoom">🔍 Phóng to
        <input type="range" min="1" max="3" step="0.05" value={p.z || 1} onChange={(e) => onChange({ ...p, z: +e.target.value })} />
        <b>{Math.round((p.z || 1) * 100)}%</b>
      </label>
      <div className="ad-row end">
        <button className="ad-btn sm ghost" onClick={() => onChange({ ...p, x: 50, y: 50, z: 1 })}>Đặt lại</button>
        <button className="ad-btn sm primary" onClick={onClose}>Xong</button>
      </div>
    </Modal>
  );
}

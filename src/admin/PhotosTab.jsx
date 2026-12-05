// Hình ảnh: tải ảnh lên, chọn ảnh cho bìa / Save the Date / cảm ơn, sắp xếp album, chỉnh vị trí ảnh trong khung
import { useEffect, useRef, useState } from 'react';
import { BUILTIN, MEDIA_INDEX, MEDIA_PATH, mediaUrl, pic, posStyle, rememberMedia } from '../site.js';
import { useMedia } from '../card/Photo.jsx';
import AlbumSorter from './AlbumSorter.jsx';
import { processImage, newMediaId, imageHash, hashDistance } from './images.js';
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
  const [upMenu, setUpMenu] = useState(null); // ảnh tải lên đang mở bảng lệnh
  const [ver, setVer] = useState(0); // tăng khi thay ảnh → vẽ lại ảnh mới
  const [dups, setDups] = useState({}); // ảnh tải lên cũ trùng ảnh có sẵn: { 'fb:id': chỉ số trong BUILTIN }
  const fileRef = useRef(null);
  const replaceRef = useRef(null);
  useEffect(() => api.watch(MEDIA_INDEX, (v) => setUploaded(v || {})), [api]);

  const library = [
    ...Object.entries(uploaded).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).map(([id, m]) => ({ src: `fb:${id}`, name: m.name || 'Ảnh tải lên', w: m.w, h: m.h, up: true, old: !m.fw })),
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
          [`${MEDIA_INDEX}/${id}`]: { w: img.w, h: img.h, fw: img.fw, at: Date.now(), name: list[i].name.replace(/\.[^.]+$/, '').slice(0, 40) },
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

  // Ảnh đang dùng ở đâu trên thiệp
  const usedAt = (src) => [
    S.cover.src === src && 'Ảnh bìa', S.saveDate.src === src && 'Save the Date', S.thanks.src === src && 'Ảnh cảm ơn',
    ...S.album.map((p, i) => p.src === src && `album ô ${i + 1}`),
  ].filter(Boolean);
  const olds = library.filter((p) => p.up && p.old);
  const oldUsed = olds.filter((p) => usedAt(p.src).length);

  // Ảnh tải lên bản cũ có trùng ảnh có sẵn không (so "dấu vân tay" ảnh nhỏ)
  const oldKey = olds.map((p) => p.src).join(',');
  useEffect(() => {
    if (!oldKey) return undefined;
    let live = true;
    (async () => {
      try {
        const built = await Promise.all(BUILTIN.map((b) => imageHash(b.thumb)));
        const out = {};
        for (const src of oldKey.split(',')) {
          const url = await mediaUrl(src, 't');
          if (!url) continue;
          const h = await imageHash(url);
          let best = 99;
          let bi = -1;
          built.forEach((b, i) => { const d = hashDistance(h, b); if (d < best) { best = d; bi = i; } });
          if (best <= 12) out[src] = bi;
        }
        if (live) setDups(out);
      } catch { /* không so được thì thôi */ }
    })();
    return () => { live = false; };
  }, [oldKey]);

  // Thay ảnh tải lên bằng bản nét hơn: ghi đè đúng chỗ (giữ id) → mọi chỗ đang dùng ảnh đổi theo, giữ vị trí / độ phóng
  const replaceUpload = async (src, file) => {
    if (!file) return;
    const id = src.slice(3);
    setBusy('Đang thay ảnh…');
    try {
      const img = await processImage(file);
      await api.update({
        [`${MEDIA_PATH}/${id}`]: { f: img.f, t: img.t },
        [`${MEDIA_INDEX}/${id}`]: { ...(uploaded[id] || {}), w: img.w, h: img.h, fw: img.fw, at: Date.now(), name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) },
      });
      rememberMedia(src, 'f', img.f);
      rememberMedia(src, 't', img.t);
      setVer((v) => v + 1);
      setUpMenu(null);
      toast('✅ Đã thay bằng ảnh nét hơn – thiệp đổi ngay, không cần bấm Lưu');
    } catch (e) { toast(`⚠️ ${e.message?.startsWith('Không đọc') ? e.message : dbMessage(e)}`); }
    setBusy('');
  };
  // Đổi mọi chỗ đang dùng ảnh tải lên sang ảnh có sẵn (giữ vị trí / độ phóng / ảnh to)
  const switchToBuiltin = (src, bsrc) => {
    const sw = (p) => (p.src === src ? { ...p, src: bsrc } : p);
    setDraft((d) => ({ ...d, cover: sw(d.cover), saveDate: sw(d.saveDate), thanks: sw(d.thanks), album: d.album.map(sw) }));
    setUpMenu(null);
    toast('✨ Đã đổi sang ảnh có sẵn – bấm 💾 Lưu để áp dụng');
  };

  const ed = editing && getAt(editing.path);
  return (
    <section className="ad-sec">
      <Card title="⬆️ Tải ảnh lên" sub="Ảnh tự thu nhỏ trước khi lưu (rộng tối đa 1440px, vẫn nét trên điện thoại). Chọn được nhiều ảnh một lúc.">
        <div className={`ad-drop${busy ? ' busy' : ''}`} onClick={() => !busy && fileRef.current.click()}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) upload(e.dataTransfer.files); }}>
          <b>{busy || '📷 Bấm để chọn ảnh, hoặc kéo thả ảnh vào đây'}</b>
          <small>JPG, PNG, WebP · ảnh dọc đẹp nhất cho thiệp điện thoại</small>
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        {oldUsed.length > 0 && (
          <p className="ad-warn ad-old-warn">
            ⚠️ <b>{oldUsed.length} ảnh tải lên trước đây có độ nét thấp</b> (lưu ở cỡ nhỏ nên trên điện thoại hơi mờ), đang dùng ở:{' '}
            {oldUsed.map((p) => usedAt(p.src).join(', ')).join(' · ')}. Bấm vào ảnh có dấu ⚠️ để thay bằng bản nét hơn.
          </p>
        )}
        {Object.keys(uploaded).length > 0 && (
          <div className="ad-lib" key={ver}>
            {library.filter((p) => p.up).map((p) => {
              const used = usedAt(p.src);
              return (
                <button type="button" key={p.src} className={`ad-lib-it${p.old ? ' old' : ''}${used.length ? ' used' : ''}`} onClick={() => setUpMenu(p.src)}
                  title={used.length ? `Đang dùng: ${used.join(', ')}` : 'Chưa dùng trên thiệp'}>
                  <Img p={{ src: p.src }} />
                  {p.old && <span className="ad-lib-warn">⚠️</span>}
                  {used.length > 0 && <span className="ad-lib-used">Đang dùng</span>}
                </button>
              );
            })}
          </div>
        )}
        <input ref={replaceRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (upMenu) replaceUpload(upMenu, f); }} />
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

      <Card title="📚 Album" sub="Đổi thứ tự: giữ ngón tay lên ảnh một chút rồi kéo tới chỗ mới (máy tính: bấm giữ chuột rồi kéo). Chạm vào ảnh để đổi ảnh to / nhỏ, chỉnh vị trí hoặc bỏ khỏi album."
        actions={<button className="ad-btn sm primary" onClick={() => setPicker({ multi: true, onPick: (srcs) => setAlbum((a) => [...a, ...srcs.map((s) => ({ ...pic(s), big: false }))]) })}>＋ Thêm ảnh</button>}>
        {!S.album.length && <div className="ad-empty">Album đang trống – bấm “Thêm ảnh”.</div>}
        {S.album.length > 0 && (
          <AlbumSorter album={S.album} setAlbum={setAlbum} ratioOf={(big) => (big ? FRAME.big : FRAME.small)}
            onEditPos={(i, big) => setEditing({ path: `album.${i}`, ratio: big ? FRAME.big : FRAME.small })} />
        )}
      </Card>

      {upMenu && (() => {
        const p = library.find((x) => x.src === upMenu);
        if (!p) return null;
        const used = usedAt(p.src);
        const dup = dups[p.src] !== undefined ? BUILTIN[dups[p.src]] : null;
        return (
          <Modal onClose={() => setUpMenu(null)}>
            <h3 className="ad-modal-t">{p.name}</h3>
            <div className="ad-menu-ph"><div className="ad-frame" style={{ aspectRatio: p.w && p.h ? p.w / p.h : 0.66 }} key={ver}><Img p={{ src: p.src }} kind="f" /></div></div>
            <p className="ad-muted small">{used.length ? <>Đang dùng ở: <b>{used.join(', ')}</b></> : 'Chưa dùng trên thiệp.'}</p>
            {p.old && <p className="ad-muted small">⚠️ Ảnh tải lên bản cũ, lưu ở cỡ nhỏ (rộng ~920px) nên trên điện thoại hơi mờ.</p>}
            <div className="ad-menu">
              {dup && used.length > 0 && (
                <button className="ad-btn" onClick={() => switchToBuiltin(p.src, dup.src)}>✨ Dùng {dup.name} có sẵn (cùng ảnh, đã nét sẵn) – giữ nguyên vị trí</button>
              )}
              <button className="ad-btn" disabled={!!busy} onClick={() => replaceRef.current.click()}>
                ⟳ {busy || 'Thay bằng ảnh nét hơn (chọn lại ảnh gốc) – giữ nguyên vị trí trên thiệp'}
              </button>
              <button className="ad-btn danger" onClick={() => { setUpMenu(null); delUpload(p.src); }}>🗑️ Xoá ảnh</button>
            </div>
          </Modal>
        );
      })()}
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

// Chỉnh vị trí kiểu "cắt ảnh": hiện cả ảnh, kéo khung sáng tới phần muốn hiện trên thiệp, phóng to thì khung nhỏ lại.
// Quy đổi: khung rộng fw (tỉ lệ so với ảnh) = fw0 / z, mép trái = x% × (1 − fw) – khớp đúng object-position + scale trên thiệp.
function cropOf(p, ia, ratio) {
  const z = Math.max(1, p.z || 1);
  const fw = (ia > ratio ? ratio / ia : 1) / z;
  const fh = (ia > ratio ? 1 : ia / ratio) / z;
  return { fw, fh, left: ((p.x ?? 50) / 100) * (1 - fw), top: ((p.y ?? 50) / 100) * (1 - fh) };
}
const r1 = (v) => Math.round(v * 10) / 10;
const toPct = (pos, size, old) => (1 - size > 1e-4 ? r1(Math.min(1, Math.max(0, pos / (1 - size))) * 100) : old);

function PosEditor({ p, ratio, shape, onChange, onClose }) {
  const wrap = useRef(null);
  const drag = useRef(null);
  const [ia, setIa] = useState(0); // tỉ lệ rộng / cao của ảnh
  const url = useMedia(p.src, 'f');
  const c = ia ? cropOf(p, ia, ratio) : null;
  const pRef = useRef(p);
  pRef.current = p;

  const down = (e) => {
    if (!c) return;
    e.preventDefault();
    wrap.current.setPointerCapture(e.pointerId);
    const r = wrap.current.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width;
    const fy = (e.clientY - r.top) / r.height;
    // Bấm ra ngoài khung → khung nhảy tới chỗ bấm rồi kéo tiếp
    const inside = fx >= c.left && fx <= c.left + c.fw && fy >= c.top && fy <= c.top + c.fh;
    const start = inside ? c : { ...c, left: fx - c.fw / 2, top: fy - c.fh / 2 };
    drag.current = { x: e.clientX, y: e.clientY, w: r.width, h: r.height, c: start };
    if (!inside) apply(start, 0, 0);
  };
  const apply = (s, dx, dy) => {
    const left = Math.min(1 - s.fw, Math.max(0, s.left + dx));
    const top = Math.min(1 - s.fh, Math.max(0, s.top + dy));
    const cur = pRef.current;
    onChange({ ...cur, x: toPct(left, s.fw, cur.x ?? 50), y: toPct(top, s.fh, cur.y ?? 50) });
  };
  const move = (e) => {
    const d = drag.current;
    if (d) apply(d.c, (e.clientX - d.x) / d.w, (e.clientY - d.y) / d.h);
  };
  const up = () => { drag.current = null; };
  // Phóng to / thu nhỏ quanh tâm khung đang chọn
  const zoomTo = (z) => {
    if (!c) return;
    const nz = Math.min(3, Math.max(1, Math.round(z * 100) / 100));
    const cx = c.left + c.fw / 2;
    const cy = c.top + c.fh / 2;
    const n = cropOf({ ...p, z: nz }, ia, ratio);
    const left = Math.min(1 - n.fw, Math.max(0, cx - n.fw / 2));
    const top = Math.min(1 - n.fh, Math.max(0, cy - n.fh / 2));
    onChange({ ...p, z: nz, x: toPct(left, n.fw, p.x ?? 50), y: toPct(top, n.fh, p.y ?? 50) });
  };
  const wheel = (e) => { zoomTo((p.z || 1) * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); };
  useEffect(() => {
    const el = wrap.current;
    const stop = (e) => e.preventDefault();
    el?.addEventListener('wheel', stop, { passive: false });
    return () => el?.removeEventListener('wheel', stop);
  }, [url]);
  const z = p.z || 1;
  const radius = shape === 'arch' ? `50% 50% 6px 6px / ${50 * ratio}% ${50 * ratio}% 6px 6px` : '8px';
  return (
    <Modal onClose={onClose} wide>
      <h3 className="ad-modal-t">Chỉnh vị trí ảnh</h3>
      <p className="ad-muted small">Kéo <b>khung sáng</b> tới phần ảnh muốn hiện trên thiệp (bấm vào đâu khung nhảy tới đó). Lăn chuột hoặc dùng thanh dưới để phóng to.</p>
      <div className="ad-crop-row">
        <div className="ad-crop-stage">
          <div ref={wrap} className="ad-crop" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}>
            {url && <img src={url} alt="" draggable={false} onLoad={(e) => setIa(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />}
            {c && (
              <div className="ad-crop-box" style={{ left: `${c.left * 100}%`, top: `${c.top * 100}%`, width: `${c.fw * 100}%`, height: `${c.fh * 100}%`, borderRadius: radius }}>
                <i className="ad-pos-grid" />
              </div>
            )}
          </div>
        </div>
        <div className="ad-crop-side">
          <span>Trên thiệp</span>
          <div className={`ad-frame ${shape || ''}`} style={{ aspectRatio: ratio }}>{url && <img src={url} alt="" draggable={false} style={posStyle(p)} />}</div>
        </div>
      </div>
      <div className="ad-zoom">
        <button className="ad-icon" onClick={() => zoomTo(z - 0.1)} disabled={z <= 1} aria-label="Thu nhỏ">−</button>
        <input type="range" min="1" max="3" step="0.01" value={z} onChange={(e) => zoomTo(+e.target.value)} />
        <button className="ad-icon" onClick={() => zoomTo(z + 0.1)} disabled={z >= 3} aria-label="Phóng to">+</button>
        <b>{Math.round(z * 100)}%</b>
      </div>
      <div className="ad-row end">
        <button className="ad-btn sm ghost" onClick={() => onChange({ ...p, x: 50, y: 50, z: 1 })}>Căn giữa</button>
        <button className="ad-btn sm ghost" onClick={() => onChange({ ...p, y: 0 })}>Lấy phần trên</button>
        <button className="ad-btn sm primary" onClick={onClose}>Xong</button>
      </div>
    </Modal>
  );
}

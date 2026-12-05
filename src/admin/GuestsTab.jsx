// Sổ khách mời: mỗi khách một link thiệp riêng ?g=<id> ghi đúng tên họ.
// Bản đầy đủ: wedding/admin/guests/<id> (chỉ quản trị đọc được) · bản hiển thị trên thiệp: wedding/guests/<id>
import { useEffect, useMemo, useRef, useState } from 'react';
import { TITLES, WITH, guestLabel, guestFull, greeting, inviteVerb, newGuestId, publicRecord, parseGuestLines, DEFAULT_TPL, fillTemplate, partyOf, bothParties } from '../guests.js';
import { coupleOf, dateOf, dateLongOf } from '../site.js';
import { dbMessage } from './db.js';
import { Card, Modal, downloadCsv, fmtTime } from './ui.jsx';

const SIDES = { trai: 'Nhà trai', gai: 'Nhà gái' };
const FILTERS = [['all', 'Tất cả'], ['unsent', 'Chưa gửi'], ['sent', 'Đã gửi'], ['seen', 'Đã xem'], ['unseen', 'Chưa xem'], ['yes', 'Sẽ đến'], ['no', 'Không đến'], ['trai', 'Nhà trai'], ['gai', 'Nhà gái']];
const EMPTY = { t: '', n: '', w: '', s: '', m: '' };
const base = location.origin + location.pathname;
const linkOf = (id) => `${base}?g=${id}`;

export default function GuestsTab({ api, site, rsvp, toast }) {
  const [guests, setGuests] = useState(null);
  const [views, setViews] = useState({});
  const [tpl, setTpl] = useState(DEFAULT_TPL);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState('');
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [bulk, setBulk] = useState('');
  const [bulkMsg, setBulkMsg] = useState('');
  const [qr, setQr] = useState(null);
  const [err, setErr] = useState('');
  const formRef = useRef(null);
  const couple = coupleOf(site);

  // Bỏ bản ghi hỏng (không phải object / không có tên) để không làm hỏng trang
  useEffect(() => api.watch('wedding/admin/guests', (v) => setGuests(Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([, g]) => g && typeof g === 'object' && typeof g.n === 'string'))), (e) => { setGuests({}); setErr(dbMessage(e)); }), [api]);
  useEffect(() => { api.get('wedding/admin/tpl').then((v) => { if (v) setTpl(v); }).catch(() => {}); }, [api]);
  // Lượt mở thiệp của từng khách (nút views/<id> chỉ đọc được khi biết id)
  const ids = useMemo(() => Object.keys(guests || {}), [guests]);
  useEffect(() => {
    const offs = ids.map((id) => api.watch(`wedding/views/${id}`, (v) => {
      const times = Object.values(v || {}).filter((x) => typeof x === 'number');
      setViews((o) => ({ ...o, [id]: { n: times.length, last: times.length ? Math.max(...times) : 0 } }));
    }));
    return () => offs.forEach((off) => off());
  }, [api, ids.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const rsvpBy = useMemo(() => { const o = {}; for (const r of rsvp) if (r.g && !o[r.g]) o[r.g] = r; return o; }, [rsvp]);
  // Tin nhắn mời: giờ, ngày, nơi theo tiệc của bên mời khách; khách cả hai bên → ghi tiệc của cả hai nhà
  const varsOf = (id, g) => {
    const p = g.s ? partyOf(site.events, g.s) : null;
    const both = p ? null : bothParties(site.events);
    return {
      loi_moi: inviteVerb(g), ten: guestFull(g), cap_doi: couple,
      ngay: p ? `lúc ${p.time.replace(':', 'h')}, ${p.dow}, ngày ${p.D} tháng ${p.M} năm ${p.Y}` : both ? `ngày ${both.days}` : dateLongOf(site),
      dia_diem: p?.place || both?.places || '', link: linkOf(id),
    };
  };
  const messageOf = (id) => fillTemplate(tpl, varsOf(id, guests[id]));
  const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); toast(ok); return true; } catch { prompt('Copy nội dung này:', text); return false; } };

  // Lưu cả bản đầy đủ lẫn bản hiển thị trong một lần ghi
  const saveGuests = (list) => api.update(Object.fromEntries(list.flatMap(([id, g]) => [
    [`wedding/admin/guests/${id}`, g],
    [`wedding/guests/${id}`, g ? publicRecord(g) : null],
  ])));
  const markSent = (id) => { if (!guests[id]?.x) api.set(`wedding/admin/guests/${id}/x`, Date.now()).catch(() => {}); };

  const submit = async (e) => {
    e.preventDefault();
    const v = { ...form, n: form.n.trim(), m: form.m.trim() };
    if (!v.n) return;
    const id = editing || newGuestId();
    const old = guests[id] || {};
    setBusy(true);
    try {
      await saveGuests([[id, { ...v, c: old.c || Date.now(), x: old.x || 0 }]]);
      toast(editing ? '💾 Đã lưu' : `✅ Đã thêm ${guestFull(v)} – bấm “Copy lời mời” để gửi`);
      setForm(EMPTY);
      setEditing('');
    } catch (ex) { toast(`⚠️ Chưa lưu được: ${dbMessage(ex)}`); }
    setBusy(false);
  };
  const startEdit = (id) => {
    const g = guests[id];
    setEditing(id);
    setForm({ t: TITLES.includes(g.t) ? g.t : '', n: TITLES.includes(g.t) || !g.t ? g.n : `${g.t} ${g.n}`, w: g.w || '', s: g.s || '', m: g.m || '' });
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const importBulk = async () => {
    const list = parseGuestLines(bulk);
    if (!list.length) { setBulkMsg('Không đọc được dòng nào.'); return; }
    const now = Date.now();
    try {
      await saveGuests(list.map((g, i) => [newGuestId(), { t: g.t || '', n: g.n.slice(0, 60), w: g.w || '', s: g.s || '', m: (g.m || '').slice(0, 300), c: now - i, x: 0 }]));
      setBulkMsg(`✅ Đã nhập ${list.length} khách.`);
      setBulk('');
    } catch (ex) { setBulkMsg(`⚠️ ${dbMessage(ex)}`); }
  };
  const tplTimer = useRef(0);
  const changeTpl = (v) => {
    setTpl(v);
    clearTimeout(tplTimer.current);
    tplTimer.current = setTimeout(() => api.set('wedding/admin/tpl', v || DEFAULT_TPL).catch(() => {}), 800);
  };

  if (!guests) return <p className="ad-muted">Đang tải sổ khách mời…</p>;
  const st = Object.fromEntries(ids.map((id) => {
    const r = rsvpBy[id];
    return [id, { sent: !!guests[id].x, seen: !!views[id]?.n, rsvp: r ? (r.go ? 'yes' : 'no') : '' }];
  }));
  const sorted = [...ids].sort((a, b) => (guests[b].c || 0) - (guests[a].c || 0));
  const shown = sorted.filter((id) => {
    const g = guests[id];
    const s = st[id];
    if (q && !guestFull(g).toLowerCase().includes(q.toLowerCase())) return false;
    return { all: true, unsent: !s.sent, sent: s.sent, seen: s.seen, unseen: !s.seen, yes: s.rsvp === 'yes', no: s.rsvp === 'no', trai: g.s === 'trai', gai: g.s === 'gai' }[filter];
  });
  const csv = () => downloadCsv([['Xưng hô', 'Tên', 'Mời kèm', 'Khách của', 'Lời nhắn riêng', 'Link thiệp', 'Đã gửi', 'Đã xem', 'Xác nhận', 'Số người']]
    .concat(sorted.map((id) => {
      const g = guests[id];
      const r = rsvpBy[id];
      return [g.t, g.n, g.w ? WITH[g.w] : '', SIDES[g.s] || 'Cả hai', g.m, linkOf(id), g.x ? fmtTime(g.x) : '', views[id]?.n ? fmtTime(views[id].last) : '', r ? (r.go ? 'Sẽ đến' : 'Không đến') : '', r?.go ? r.n : ''];
    })), 'so-khach-moi.csv');
  const setF = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <section className="ad-sec">
      {err && <p className="ad-warn">⚠️ {err}</p>}
      <div className="ad-stats">
        <div><b>{ids.length}</b><span>khách mời</span></div>
        <div><b>{ids.filter((id) => st[id].sent).length}</b><span>đã gửi link</span></div>
        <div><b>{ids.filter((id) => st[id].seen).length}</b><span>đã mở thiệp</span></div>
        <div><b>{ids.filter((id) => st[id].rsvp === 'yes').length}</b><span>xác nhận đến</span></div>
      </div>

      <form className={`ad-card${editing ? ' editing' : ''}`} onSubmit={submit} ref={formRef} autoComplete="off">
        <div className="ad-card-head"><div><h3>{editing ? `Sửa: ${guestFull(guests[editing] || {})}` : '＋ Thêm khách mời'}</h3></div></div>
        <div className="ad-grid gform">
          <label className="ad-field"><span>Xưng hô</span><select value={form.t} onChange={setF('t')}><option value="">(không)</option>{TITLES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="ad-field"><span>Tên khách *</span><input required maxLength={60} placeholder="VD: Tuấn, bác Minh, Lan Anh" value={form.n} onChange={setF('n')} /></label>
          <label className="ad-field"><span>Mời kèm</span><select value={form.w} onChange={setF('w')}>{Object.entries(WITH).map(([k, v]) => <option key={k} value={k}>{k ? `& ${v.toLowerCase()}` : v}</option>)}</select></label>
          <label className="ad-field"><span>Khách của</span><select value={form.s} onChange={setF('s')}><option value="">Cả hai bên</option><option value="trai">Nhà trai</option><option value="gai">Nhà gái</option></select></label>
          <label className="ad-field wide"><span>Lời nhắn riêng (không bắt buộc – hiện trong thiệp của khách này)</span><input maxLength={300} value={form.m} onChange={setF('m')} placeholder="VD: Nhất định phải đến nha!" /></label>
        </div>
        <div className="ad-row end">
          {form.n && <span className="ad-prev">Thiệp sẽ ghi: <b>{greeting(form)} {guestFull(form)}</b></span>}
          {editing && <button type="button" className="ad-btn sm ghost" onClick={() => { setEditing(''); setForm(EMPTY); }}>Huỷ sửa</button>}
          <button className="ad-btn sm primary" disabled={busy}>{editing ? '💾 Lưu thay đổi' : '＋ Thêm khách'}</button>
        </div>
      </form>

      <details className="ad-more">
        <summary>📥 Nhập nhiều khách cùng lúc (dán từ Excel / Google Sheets)</summary>
        <p className="ad-muted small">Mỗi dòng một khách: <code>Xưng hô | Tên | Bên | Mời kèm | Lời nhắn</code>, hoặc copy nguyên các cột từ Excel. Bên: <code>trai</code> / <code>gai</code>. Mời kèm: <code>nt</code> (người thương), <code>gd</code> (gia đình), <code>bb</code> (bạn bè).</p>
        <textarea rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'Anh | Tuấn | trai | nt\nChị | Hoa | gai\nGia đình | bác Minh | trai'} />
        <div className="ad-row"><button className="ad-btn sm" onClick={importBulk}>Nhập danh sách</button><span className="ad-muted small">{bulkMsg}</span></div>
      </details>
      <details className="ad-more">
        <summary>✉️ Mẫu tin nhắn gửi kèm link</summary>
        <p className="ad-muted small">Ô tự điền: <code>{'{loi_moi}'}</code> (Kính mời / Thân mời), <code>{'{ten}'}</code>, <code>{'{cap_doi}'}</code>, <code>{'{ngay}'}</code>, <code>{'{dia_diem}'}</code>, <code>{'{link}'}</code></p>
        <textarea rows={3} value={tpl} onChange={(e) => changeTpl(e.target.value)} />
        <p className="ad-muted small">Ví dụ: <i>{fillTemplate(tpl, varsOf('abc123xy', { t: 'Anh', n: 'Tuấn', w: 'nt' }))}</i></p>
      </details>

      <div className="ad-tools">
        <input className="ad-search" placeholder="🔎 Tìm tên khách…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="ad-chips">{FILTERS.map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div>
        <button className="ad-btn sm" onClick={csv} disabled={!ids.length}>⬇️ Xuất Excel</button>
      </div>
      {!ids.length && <div className="ad-empty">📭 Chưa có khách nào. Thêm khách ở trên – mỗi khách sẽ có một link thiệp riêng ghi đúng tên họ.</div>}
      {ids.length > 0 && !shown.length && <p className="ad-muted">Không có khách nào khớp bộ lọc.</p>}
      <div className="ad-list">
        {shown.map((id) => {
          const g = guests[id];
          const s = st[id];
          const r = rsvpBy[id];
          const v = views[id];
          return (
            <article className="ad-g" key={id}>
              <p className="ad-g-name"><span>{greeting(g)}</span> <b>{guestLabel(g)}</b>{g.w && <em> & {WITH[g.w].toLowerCase()}</em>}{g.s && <span className="ad-tag">{SIDES[g.s]}</span>}</p>
              {g.m && <p className="ad-g-msg">✉️ {g.m}</p>}
              <p className="ad-g-link">{linkOf(id)}</p>
              <div className="ad-g-st">
                <button className={`ad-pill ${s.sent ? 'ok' : ''}`} title="Bấm để đổi trạng thái" onClick={() => api.set(`wedding/admin/guests/${id}/x`, g.x ? 0 : Date.now())}>{s.sent ? `📨 Đã gửi ${fmtTime(g.x)}` : '○ Chưa gửi'}</button>
                <span className={`ad-pill ${s.seen ? 'seen' : 'mute'}`}>{s.seen ? `👀 Đã xem${v.n > 1 ? ` · ${v.n} máy` : ''} · ${fmtTime(v.last)}` : '🙈 Chưa xem'}</span>
                {r ? <span className={`ad-pill ${r.go ? 'yes' : 'no'}`} title={r.note || ''}>{r.go ? `✅ Sẽ đến · ${r.n} người` : '❌ Không đến được'}</span> : <span className="ad-pill mute">⏳ Chưa xác nhận</span>}
              </div>
              <div className="ad-row">
                <button className="ad-btn sm primary" onClick={async () => { if (await copy(messageOf(id), `📋 Đã copy lời mời cho ${guestLabel(g)} – dán vào Zalo/Messenger để gửi`)) markSent(id); }}>📋 Copy lời mời</button>
                <button className="ad-btn sm" onClick={async () => {
                  if (navigator.share) { try { await navigator.share({ title: `Thiệp cưới ${couple}`, text: messageOf(id) }); markSent(id); } catch { /* huỷ */ } } else if (await copy(messageOf(id), '📋 Đã copy lời mời – dán vào Zalo/Messenger nhé')) markSent(id);
                }}>📤 Gửi</button>
                <a className="ad-btn sm" target="_blank" rel="noopener noreferrer" href={`${linkOf(id)}&preview=1`} title="Xem thiệp của khách này (không tính là khách đã xem)">👀 Xem</a>
                <button className="ad-btn sm" onClick={() => setQr(id)} title="Mã QR in kèm thiệp giấy">▦ QR</button>
                <button className="ad-btn sm" onClick={() => startEdit(id)}>✏️ Sửa</button>
                <button className="ad-btn sm ghost danger" onClick={() => { if (confirm(`Xoá ${guestFull(g)} khỏi sổ khách mời? Link đã gửi sẽ không còn hiện tên.`)) saveGuests([[id, null]]).catch((e) => toast(`⚠️ ${dbMessage(e)}`)); }}>🗑️</button>
              </div>
            </article>
          );
        })}
      </div>
      {qr && guests[qr] && <QrCard g={guests[qr]} link={linkOf(qr)} couple={couple} date={dateOf(site)} onClose={() => setQr(null)} />}
    </section>
  );
}

// Thẻ QR có tên khách để tải về in kèm thiệp giấy
function QrCard({ g, link, couple, date, onClose }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    import('qrcode-generator').then(({ default: qrcode }) => {
      const qr = qrcode(0, 'M');
      qr.addData(link);
      qr.make();
      const n = qr.getModuleCount();
      const cell = Math.floor(520 / (n + 8));
      const size = cell * (n + 8);
      const cv = document.createElement('canvas');
      cv.width = size + 80;
      cv.height = size + 230;
      const x = cv.getContext('2d');
      x.fillStyle = '#fff8fa'; x.fillRect(0, 0, cv.width, cv.height);
      x.fillStyle = '#fff'; x.fillRect(40, 110, size, size);
      x.fillStyle = '#4a2c3d';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) x.fillRect(40 + (c + 4) * cell, 110 + (r + 4) * cell, cell, cell);
      x.textAlign = 'center';
      x.fillStyle = '#b64a72'; x.font = '600 28px "Playfair Display", serif';
      x.fillText(`${greeting(g)} ${guestFull(g)}`, cv.width / 2, 60, cv.width - 40);
      x.font = '500 18px "Be Vietnam Pro", sans-serif'; x.fillStyle = '#9a7f8d';
      x.fillText('Quét mã để mở thiệp mời', cv.width / 2, 92);
      x.font = '52px "Alex Brush", cursive'; x.fillStyle = '#d4658b';
      x.fillText(couple, cv.width / 2, size + 175);
      x.font = '500 18px "Be Vietnam Pro", sans-serif'; x.fillStyle = '#9a7f8d';
      x.fillText(date, cv.width / 2, size + 210);
      setUrl(cv.toDataURL('image/png'));
    });
  }, [g, link, couple, date]);
  return (
    <Modal onClose={onClose}>
      {url && <img className="ad-qr" src={url} alt="Mã QR thiệp mời" />}
      <div className="ad-row end">
        <a className="ad-btn sm primary" href={url} download={`qr-thiep-${guestLabel(g).replace(/\s+/g, '-')}.png`}>⬇️ Tải ảnh QR</a>
        <button className="ad-btn sm ghost" onClick={onClose}>Đóng</button>
      </div>
    </Modal>
  );
}

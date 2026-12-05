// Xác nhận tham dự: ghi vào wedding/rsvp/<mã máy> (mỗi máy một dòng, gửi lại thì sửa dòng cũ).
// Gửi bằng REST để thiệp không phải tải Firebase SDK.
import { useEffect, useState } from 'react';
import { ROOT, rest, deviceUid } from '../fbconfig.js';
import { partySize } from '../guests.js';
import { SIDES, store, burst } from './lib.js';

export default function Rsvp({ guest, side, host, onClose }) {
  const [mine, setMine] = useState(() => store.get('wedding-rsvp'));
  const [edit, setEdit] = useState(false);
  const v0 = mine || { name: guest.to, go: true, n: partySize(guest), side: guest.side, note: '' };
  const [name, setName] = useState(v0.name || '');
  const [go, setGo] = useState(!!v0.go);
  const [n, setN] = useState(v0.n || 1);
  const [who, setWho] = useState(v0.side || '');
  const [note, setNote] = useState(v0.note || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  // Bấm "Xác nhận tham dự" ở tiệc của bên nào → chọn sẵn bên đó
  useEffect(() => { if (side.n) setWho(side.side); }, [side]);

  if (mine && !edit) {
    return (
      <div className="cd-box">
        <div className="cd-done pop">
          <p>{mine.go ? '🥳' : '💐'} <b>{mine.name}</b> {mine.go ? <>sẽ tham dự cùng <b>{mine.n}</b> người</> : 'không thể tham dự'}{mine.side ? ` · ${SIDES[mine.side]}` : ''}</p>
          {mine.note && <p className="cd-note">“{mine.note}”</p>}
          <p className="cd-note">{mine.go ? 'Hẹn gặp bạn tại tiệc cưới nhé!' : 'Cảm ơn bạn đã báo – chúng mình vẫn rất vui khi nhận được lời chúc của bạn.'}</p>
          <div className="cd-done-act">
            <button className="cd-btn sm" onClick={() => setEdit(true)}>✏️ Sửa lại</button>
            {onClose && <button className="cd-btn sm primary" onClick={onClose}>Đóng</button>}
          </div>
        </div>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    const data = { name: name.trim().slice(0, 40), go, n: go ? n : 0, side: who, note: note.trim().slice(0, 200), to: guest.full.slice(0, 40), g: guest.g, at: Date.now() };
    if (!data.name) return;
    setBusy(true);
    setErr('');
    try {
      const r = await fetch(rest(`${ROOT}/rsvp/${deviceUid()}`), { method: 'PUT', body: JSON.stringify(data) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      store.set('wedding-rsvp', data);
      setMine(data);
      setEdit(false);
      if (go) burst(host.current);
    } catch (ex) {
      console.warn('RSVP failed', ex);
      setErr('Chưa gửi được, bạn kiểm tra mạng rồi thử lại giúp mình nhé.');
    }
    setBusy(false);
  };
  const step = (d) => { setN((x) => Math.min(10, Math.max(1, x + d))); setTick((t) => t + 1); };

  return (
    <div className="cd-box">
      <form className="cd-form" onSubmit={submit}>
        <input maxLength={40} required placeholder="Họ tên *" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="cd-seg" style={{ '--n': 2, '--i': go ? 0 : 1 }}>
          <button type="button" className={go ? 'on' : ''} onClick={() => setGo(true)}>🥳 Sẽ đến</button>
          <button type="button" className={go ? '' : 'on'} onClick={() => setGo(false)}>😢 Không đến được</button>
        </div>
        {go && (
          <div className="cd-row"><span>Số người tham dự</span>
            <span className="cd-step">
              <button type="button" aria-label="Bớt" onClick={() => step(-1)}>−</button>
              <b key={tick} className={tick ? 'tick' : ''}>{n}</b>
              <button type="button" aria-label="Thêm" onClick={() => step(1)}>+</button>
            </span>
          </div>
        )}
        <label className="cd-row"><span>Bạn là khách của</span>
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Cả hai bên</option><option value="trai">Nhà trai</option><option value="gai">Nhà gái</option>
          </select>
        </label>
        <textarea maxLength={200} rows={2} placeholder="Gửi lời chúc tới Dâu Rể nhé!" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="cd-btn primary wide" disabled={busy}>{busy ? 'Đang gửi...' : err ? 'Gửi lại' : 'Gửi xác nhận'}</button>
        {err && <p className="cd-err">{err}</p>}
      </form>
    </div>
  );
}

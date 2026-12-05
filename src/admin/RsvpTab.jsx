// Khách đã xác nhận tham dự (kèm lời chúc gửi Dâu Rể)
import { useState } from 'react';
import { downloadCsv, fmtTime } from './ui.jsx';

const SIDES = { trai: 'Nhà trai', gai: 'Nhà gái', '': 'Cả hai bên' };
const FILTERS = [['all', 'Tất cả'], ['yes', 'Sẽ đến'], ['no', 'Không đến'], ['trai', 'Nhà trai'], ['gai', 'Nhà gái'], ['note', 'Có lời chúc']];

export default function RsvpTab({ api, rows, toast }) {
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  if (!rows) return <p className="ad-muted">Đang tải…</p>;
  const yes = rows.filter((r) => r.go);
  const people = (side) => yes.filter((r) => side === undefined || (r.side || '') === side).reduce((a, r) => a + (r.n || 0), 0);
  const shown = rows.filter((r) => {
    if (q && !`${r.name} ${r.to || ''} ${r.note || ''}`.toLowerCase().includes(q.toLowerCase())) return false;
    return { all: true, yes: r.go, no: !r.go, trai: r.side === 'trai', gai: r.side === 'gai', note: !!r.note }[f];
  });
  const del = async (r) => {
    if (!confirm(`Xoá xác nhận của ${r.name}?`)) return;
    try { await api.remove(`wedding/rsvp/${r.id}`); toast('🗑️ Đã xoá'); } catch (e) { toast(`⚠️ ${e.message}`); }
  };
  const csv = () => downloadCsv([['Tên', 'Thiệp gửi cho', 'Tham dự', 'Số người', 'Khách của', 'Lời chúc', 'Thời gian']]
    .concat(rows.map((r) => [r.name, r.to, r.go ? 'Có' : 'Không', r.n || 0, SIDES[r.side || ''], r.note, new Date(r.at).toLocaleString('vi-VN')])), 'xac-nhan-tham-du.csv');

  return (
    <section className="ad-sec">
      <div className="ad-stats">
        <div className="hi"><b>{people()}</b><span>người sẽ đến</span></div>
        <div><b>{yes.length}</b><span>lượt xác nhận đến</span></div>
        <div><b>{people('trai')}</b><span>khách nhà trai</span></div>
        <div><b>{people('gai')}</b><span>khách nhà gái</span></div>
        <div><b>{people('')}</b><span>khách cả hai bên</span></div>
        <div><b>{rows.length - yes.length}</b><span>không đến được</span></div>
      </div>
      <div className="ad-tools">
        <input className="ad-search" placeholder="🔎 Tìm tên, lời chúc…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="ad-chips">{FILTERS.map(([k, l]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{l}</button>)}</div>
        <button className="ad-btn sm" onClick={csv} disabled={!rows.length}>⬇️ Xuất Excel</button>
      </div>
      {!rows.length && <div className="ad-empty">📭 Chưa có ai xác nhận. Khách bấm "Gửi xác nhận" trên thiệp sẽ hiện ở đây ngay.</div>}
      {rows.length > 0 && !shown.length && <p className="ad-muted">Không có xác nhận nào khớp bộ lọc.</p>}
      <div className="ad-list">
        {shown.map((r) => (
          <article className={`ad-rs ${r.go ? 'yes' : 'no'}`} key={r.id}>
            <div className="ad-rs-head">
              <b className="ad-rs-name">{r.name}</b>
              <span className={`ad-pill ${r.go ? 'yes' : 'no'}`}>{r.go ? `✅ Sẽ đến · ${r.n} người` : '❌ Không đến được'}</span>
              <span className="ad-pill">{SIDES[r.side || '']}</span>
            </div>
            {r.note && <p className="ad-rs-note">“{r.note}”</p>}
            <div className="ad-rs-foot">
              <span>🕒 {fmtTime(r.at)}</span>
              {r.to && r.to !== r.name && <span>💌 Thiệp gửi: {r.to}</span>}
              <button className="ad-link danger" onClick={() => del(r)}>Xoá</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

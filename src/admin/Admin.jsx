// Trang quản trị: /?admin – đăng nhập bằng tài khoản quản trị, rồi:
// · Xác nhận: khách đã xác nhận tham dự + lời chúc · Nội dung: mọi chữ, ngày giờ, lễ tiệc, mừng cưới, nhạc
// · Hình ảnh: tải ảnh lên, chọn ảnh bìa / Save the Date / cảm ơn / album, chỉnh vị trí ảnh · Khách mời: link thiệp riêng
import { Component, useCallback, useEffect, useRef, useState } from 'react';
import './admin.css';
import { backend, authMessage, dbMessage } from './db.js';
import { SITE_PATH, mergeSite, saveDraft, coupleOf } from '../site.js';
import { Boundary } from '../safe.jsx';
import RsvpTab from './RsvpTab.jsx';
import ContentTab from './ContentTab.jsx';
import PhotosTab from './PhotosTab.jsx';
import GuestsTab from './GuestsTab.jsx';

// Dữ liệu xác nhận đọc từ Firebase: bỏ dòng hỏng, ép đúng kiểu (bản cũ / dữ liệu lạ không làm hỏng trang)
const txt = (v) => (v == null ? '' : typeof v === 'object' ? '' : String(v));
const cleanRsvp = (v) => Object.entries(v && typeof v === 'object' ? v : {})
  .filter(([, r]) => r && typeof r === 'object')
  .map(([id, r]) => ({ id, name: txt(r.name) || '(không tên)', go: !!r.go, n: Number(r.n) || 0, side: ['trai', 'gai'].includes(r.side) ? r.side : '', note: txt(r.note), to: txt(r.to), g: txt(r.g), at: Number(r.at) || 0 }))
  .sort((a, b) => b.at - a.at);

const TABS = [['rsvp', '💌', 'Xác nhận'], ['content', '📝', 'Nội dung'], ['photos', '🖼️', 'Hình ảnh'], ['guests', '👥', 'Khách mời']];
const mock = import.meta.env.DEV && location.search.includes('mock');

export default function Admin() {
  const [api, setApi] = useState(null);
  const [user, setUser] = useState(undefined); // undefined = đang kiểm tra, null = chưa đăng nhập
  useEffect(() => {
    document.getElementById('card').classList.add('admin');
    document.title = 'Quản trị thiệp cưới';
    let off = () => {};
    backend().then((b) => { setApi(b); off = b.onAuth(setUser); });
    return () => off();
  }, []);
  if (!api || user === undefined) return <div className="ad-wrap"><div className="cd-splash"><i>💌</i><p>Đang tải…</p></div></div>;
  if (!user) return <Login api={api} />;
  return <Guard api={api}><Shell api={api} /></Guard>;
}

// Lỗi bất ngờ khi hiển thị → hiện lỗi + nút tải lại / đăng xuất, thay vì trang trắng
class Guard extends Component {
  constructor(props) { super(props); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) { console.error('Admin lỗi', err, info?.componentStack); }
  render() {
    const { err } = this.state;
    if (!err) return this.props.children;
    return (
      <div className="ad-wrap ad-login-wrap">
        <div className="ad-login">
          <div className="ad-login-ic">⚠️</div>
          <h1>Trang quản trị gặp lỗi</h1>
          <p className="ad-err" style={{ textAlign: 'left', overflowWrap: 'anywhere' }}>{String(err?.message || err)}</p>
          <p className="ad-muted small">Chụp màn hình này gửi người làm thiệp nhé.</p>
          <button className="ad-btn primary wide" onClick={() => { sessionStorage.removeItem('ad-tab'); location.reload(); }}>Tải lại</button>
          <button className="ad-btn ghost wide" onClick={() => { this.props.api.logout(); this.setState({ err: null }); }}>Đăng xuất</button>
        </div>
      </div>
    );
  }
}

function Login({ api }) {
  const [u, setU] = useState('');
  const [p, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try { await api.login(u, p); } catch (ex) { setErr(authMessage(ex)); }
    setBusy(false);
  };
  return (
    <div className="ad-wrap ad-login-wrap">
      <form className="ad-login" onSubmit={submit}>
        <div className="ad-login-ic">囍</div>
        <h1>Quản trị thiệp cưới</h1>
        <p className="ad-muted">Đăng nhập để sửa thiệp, xem khách xác nhận tham dự</p>
        <label>Tên đăng nhập<input autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} required autoFocus /></label>
        <label>Mật khẩu<input type="password" autoComplete="current-password" value={p} onChange={(e) => setP(e.target.value)} required /></label>
        {err && <p className="ad-err">{err}</p>}
        <button className="ad-btn primary wide" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
        {mock && <p className="ad-muted small">Chế độ chạy thử (dữ liệu giả trên máy)</p>}
      </form>
    </div>
  );
}

// Thông báo nhỏ ở đáy màn hình
export function useToast() {
  const [msg, setMsg] = useState('');
  const t = useRef(0);
  const toast = useCallback((m) => { setMsg(m); clearTimeout(t.current); t.current = setTimeout(() => setMsg(''), 2600); }, []);
  const el = <div className={`ad-toast${msg ? ' show' : ''}`}>{msg}</div>;
  return [toast, el];
}

function Shell({ api }) {
  const [tab, setTab] = useState(() => sessionStorage.getItem('ad-tab') || 'rsvp');
  const [saved, setSaved] = useState(null); // bản trên Firebase
  const [draft, setDraft] = useState(null); // bản đang sửa
  const [loadErr, setLoadErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [rsvp, setRsvp] = useState(null);
  const [toast, toastEl] = useToast();

  useEffect(() => { sessionStorage.setItem('ad-tab', tab); }, [tab]);
  useEffect(() => {
    api.get(SITE_PATH).then((v) => { const s = mergeSite(v); setSaved(s); setDraft(s); }).catch((e) => { setLoadErr(dbMessage(e)); const s = mergeSite(null); setSaved(s); setDraft(s); });
    return api.watch('wedding/rsvp', (v) => setRsvp(cleanRsvp(v)),
      (e) => { setRsvp([]); setLoadErr(dbMessage(e)); });
  }, [api]);

  const dirty = draft && saved && JSON.stringify(draft) !== JSON.stringify(saved);
  // Rời trang khi còn thay đổi chưa lưu → hỏi lại
  useEffect(() => {
    if (!dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    addEventListener('beforeunload', h);
    return () => removeEventListener('beforeunload', h);
  }, [dirty]);

  const save = async () => {
    setSaving(true);
    try {
      await api.set(SITE_PATH, draft);
      setSaved(draft);
      toast('✅ Đã lưu – khách mở thiệp sẽ thấy ngay bản mới');
    } catch (e) { toast(`⚠️ Chưa lưu được: ${dbMessage(e)}`); }
    setSaving(false);
  };
  const preview = () => {
    if (!saveDraft(draft)) { toast('⚠️ Máy hết bộ nhớ tạm, không xem thử được'); return; }
    open(`${location.pathname}?draft&noenv${mock ? '&mock' : ''}`, '_blank');
  };

  if (!draft) return <div className="ad-wrap"><div className="cd-splash"><i>💌</i><p>Đang tải dữ liệu…</p></div></div>;
  const tabProps = { api, draft, setDraft, toast };
  return (
    <div className="ad-wrap">
      <header className="ad-top">
        <div>
          <p className="ad-top-k">Quản trị thiệp cưới</p>
          <h1 className="script">{coupleOf(draft)}</h1>
        </div>
        <div className="ad-top-act">
          <a className="ad-btn sm" href={`${location.pathname}${mock ? '?mock' : ''}`} target="_blank" rel="noopener noreferrer">👀<span className="lb"> Xem thiệp</span></a>
          <button className="ad-btn sm ghost" onClick={() => { if (!dirty || confirm('Còn thay đổi chưa lưu. Vẫn đăng xuất?')) api.logout(); }}>Đăng xuất</button>
        </div>
      </header>
      <nav className="ad-tabs">
        {TABS.map(([k, ic, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            <i>{ic}</i>{l}{k === 'rsvp' && rsvp?.length ? <span className="ad-badge">{rsvp.length}</span> : null}
          </button>
        ))}
      </nav>
      {loadErr && <p className="ad-warn">⚠️ {loadErr}</p>}
      <main className="ad-main">
        {/* Một tab lỗi thì chỉ tab đó báo lỗi, các tab khác và nút Lưu vẫn dùng được */}
        <Boundary resetKey={tab} fallback={(err) => <p className="ad-warn">⚠️ Phần này gặp lỗi: {String(err?.message || err)}. Thử chuyển tab khác hoặc tải lại trang.</p>}>
        {tab === 'rsvp' && <RsvpTab api={api} rows={rsvp} toast={toast} />}
        {tab === 'content' && <ContentTab {...tabProps} />}
        {tab === 'photos' && <PhotosTab {...tabProps} />}
        {tab === 'guests' && <GuestsTab api={api} site={saved} rsvp={rsvp || []} toast={toast} />}
        </Boundary>
      </main>
      {(tab === 'content' || tab === 'photos' || dirty) && (
        <div className={`ad-savebar${dirty ? ' dirty' : ''}`}>
          <span>{dirty ? '● Có thay đổi chưa lưu' : '✓ Đã lưu'}</span>
          {dirty && <button className="ad-btn sm ghost" onClick={() => { if (confirm('Bỏ các thay đổi chưa lưu?')) setDraft(saved); }}>Bỏ thay đổi</button>}
          <button className="ad-btn sm" onClick={preview}>👀 Xem thử</button>
          <button className="ad-btn sm primary" disabled={!dirty || saving} onClick={save}>{saving ? 'Đang lưu…' : '💾 Lưu'}</button>
        </div>
      )}
      {toastEl}
    </div>
  );
}

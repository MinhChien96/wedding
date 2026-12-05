// Dữ liệu giả cho chạy thử trên máy (chỉ có khi npm run dev và link có ?mock): lưu trong localStorage.
// Thiệp mở bằng /?mock cũng đọc cấu hình thiệp từ đây (xem site.js không đụng tới – dùng nút "Xem thử").
const KEY = 'wedding-mock-db';
const seed = () => ({
  wedding: {
    rsvp: {
      u1: { name: 'Anh Tuấn', go: true, n: 2, side: 'trai', note: 'Chúc hai bạn trăm năm hạnh phúc, sớm có tin vui nha!', to: 'Anh Tuấn & người thương', g: 'abc123xy', at: Date.now() - 3600e3 },
      u2: { name: 'Chị Hoa', go: false, n: 0, side: 'gai', note: 'Tiếc quá chị bận công tác, chúc em hạnh phúc nhé ❤️', to: '', g: '', at: Date.now() - 86400e3 },
      u3: { name: 'Bác Minh', go: true, n: 3, side: '', note: '', to: 'Gia đình bác Minh', g: '', at: Date.now() - 2 * 86400e3 },
    },
    admin: { guests: { abc123xy: { t: 'Anh', n: 'Tuấn', w: 'nt', s: 'trai', m: '', c: Date.now() - 5 * 86400e3, x: Date.now() - 4 * 86400e3 } } },
    guests: { abc123xy: { t: 'Anh', n: 'Tuấn', w: 'nt', s: 'trai' } },
    views: { abc123xy: { d1: Date.now() - 2 * 3600e3 } },
  },
});
let tree = (() => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || seed(); } catch { return seed(); } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tree)); } catch (e) { console.warn('mock: đầy bộ nhớ', e); } };
const keys = (p) => p.split('/').filter(Boolean);
const read = (p) => keys(p).reduce((o, k) => (o == null ? undefined : o[k]), tree) ?? null;
function write(p, v) {
  const ks = keys(p);
  let o = tree;
  ks.slice(0, -1).forEach((k) => { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k]; });
  if (v === null || v === undefined) delete o[ks[ks.length - 1]];
  else o[ks[ks.length - 1]] = JSON.parse(JSON.stringify(v));
}
const watchers = new Set();
const notify = () => { save(); watchers.forEach((w) => w.cb(read(w.p))); };
let user = (() => { try { return JSON.parse(sessionStorage.getItem('mock-user') || 'null'); } catch { return null; } })();
const authCbs = new Set();
const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

export default {
  onAuth(cb) { authCbs.add(cb); setTimeout(() => cb(user), 50); return () => authCbs.delete(cb); },
  async login(u, p) {
    await delay(300);
    if (u.trim().toLowerCase() !== 'chixi' || p !== 'demo') throw Object.assign(new Error('x'), { code: 'auth/invalid-credential' });
    user = { email: 'chixi@wedding.admin' };
    sessionStorage.setItem('mock-user', JSON.stringify(user));
    authCbs.forEach((cb) => cb(user));
  },
  async logout() { user = null; sessionStorage.removeItem('mock-user'); authCbs.forEach((cb) => cb(null)); },
  watch(p, cb) { const w = { p, cb }; watchers.add(w); setTimeout(() => cb(read(p)), 30); return () => watchers.delete(w); },
  async get(p) { await delay(); return read(p); },
  async set(p, v) { await delay(); write(p, v); notify(); },
  async update(paths) { await delay(); Object.entries(paths).forEach(([p, v]) => write(p, v)); notify(); },
  async remove(p) { await delay(); write(p, null); notify(); },
};

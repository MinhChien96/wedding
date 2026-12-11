// Phần dùng chung của thiệp: khách trên link riêng, lịch, nhạc nền, hiệu ứng tim bay.
import { ROOT, rest, deviceUid } from '../fbconfig.js';
import { guestLabel, guestFull, withText, greeting, isGuestId, publicRecord } from '../guests.js';
import { vnDate } from '../site.js';
import { Music } from '../audio.js';
import { FileAudio, YTAudio } from '../ytaudio.js';

export const SIDES = { trai: 'Nhà trai', gai: 'Nhà gái' };
export const params = new URLSearchParams(location.search);
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bỏ qua */ } },
};

// ---------- Khách được mời (link riêng ?g=<id> hoặc ?to=<tên>&side=…, nhớ lại cho lần mở sau) ----------
export async function resolveGuest() {
  const raw = store.get('wedding-guest') || {};
  const saved = raw.n ? raw : { n: raw.to || '', s: raw.side || '' }; // bản lưu cũ chỉ có { to, side }
  let G = saved;
  const gid = (params.get('g') || '').toLowerCase();
  if (isGuestId(gid)) {
    G = saved.g === gid ? saved : {};
    try {
      const r = await fetch(rest(`${ROOT}/guests/${gid}`), { signal: AbortSignal.timeout?.(5000) });
      const d = r.ok ? await r.json() : null;
      if (d?.n) G = { ...publicRecord(d), g: gid };
    } catch { /* mạng lỗi: dùng bản đã lưu */ }
  } else if (params.has('to')) {
    const s = params.get('side');
    G = { n: params.get('to').trim().slice(0, 40), s: SIDES[s] ? s : '' };
  }
  if (params.has('g') || params.has('to')) store.set('wedding-guest', G);
  // Ghi nhận khách đã mở thiệp (mỗi phiên một lần, bỏ qua khi xem thử từ trang quản trị)
  if (G.g && !params.has('preview')) {
    try {
      if (!sessionStorage.getItem(`wedding-seen-${G.g}`)) {
        sessionStorage.setItem(`wedding-seen-${G.g}`, '1');
        fetch(rest(`${ROOT}/views/${G.g}/${deviceUid()}`), { method: 'PUT', body: JSON.stringify(Date.now()), keepalive: true }).catch(() => {});
      }
    } catch { /* chế độ riêng tư */ }
  }
  return { ...G, to: guestLabel(G), full: guestFull(G), with: withText(G), side: G.s || '', msg: G.m || '', g: G.g || '', greet: greeting(G) };
}

// ---------- Lưu tiệc vào lịch: iPhone/iPad/Mac mở file .ics, máy khác mở Google Lịch ----------
const utcStamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
export function addToCalendar(ev, couple) {
  const s = vnDate(ev.start);
  const e = ev.end ? vnDate(ev.end) : new Date(s.getTime() + 2 * 3600e3);
  const title = `${ev.name} – ${couple}`;
  const where = [ev.place, ev.address].filter(Boolean).join(', ');
  const details = `${ev.name} của ${couple}. Thiệp mời: ${location.origin}${location.pathname}`;
  if (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)) {
    const icsEsc = (t) => t.replace(/[\\,;]/g, (c) => `\\${c}`);
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//wedding//vi', 'BEGIN:VEVENT',
      `UID:${utcStamp(s)}-${ev.name.length}@wedding`, `DTSTAMP:${utcStamp(new Date())}`, `DTSTART:${utcStamp(s)}`, `DTEND:${utcStamp(e)}`,
      `SUMMARY:${icsEsc(title)}`, `LOCATION:${icsEsc(where)}`, `DESCRIPTION:${icsEsc(details)}`,
      'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(title)}`, 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
    a.download = 'dam-cuoi.ics';
    a.click();
  } else {
    open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${utcStamp(s)}/${utcStamp(e)}&location=${encodeURIComponent(where)}&details=${encodeURIComponent(details)}&ctz=Asia/Ho_Chi_Minh`, '_blank', 'noopener');
  }
}
export const dirUrl = (ev) => ev.mapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([ev.place, ev.address].filter(Boolean).join(', '))}`;
// Mã QR chỉ điền sẵn số tài khoản + tên chủ tài khoản; số tiền và nội dung để trống cho khách tự ghi
export const qrUrl = (g, tpl = 'compact') => `https://img.vietqr.io/image/${encodeURIComponent(g.bankId)}-${encodeURIComponent(g.account)}-${tpl}.png?accountName=${encodeURIComponent(g.owner || '')}`;

// ---------- Tim bay lên khi gửi xác nhận / mở hộp mừng cưới ----------
export function burst(host, icons = ['💗', '💖', '💕', '🌸']) {
  if (reduceMotion.matches || !host) return;
  for (let i = 0; i < 18; i++) {
    const h = document.createElement('i');
    h.className = 'cd-burst';
    h.textContent = icons[i % icons.length];
    h.style.left = `${40 + Math.random() * 20}%`;
    h.style.setProperty('--dx', `${(Math.random() - 0.5) * 260}px`);
    h.style.animationDelay = `${Math.random() * 0.3}s`;
    host.append(h);
    setTimeout(() => h.remove(), 2200);
  }
}

// ---------- Nhạc nền: file nhạc (nếu có) → tiếng video YouTube → nhạc tự sinh ----------
// Nguồn nào lỗi thì tự chuyển sang nguồn kế tiếp. YouTube tự bỏ qua trong Zalo/Messenger trên iPhone.
export function createMusic(url, volume = 70, onChange = () => {}, file = '') {
  const synth = new Music();
  const srcs = [new FileAudio(file, volume), new YTAudio(url, volume)];
  let cur = srcs.find((s) => !s.failed) || null;
  let on = false;
  const set = (v) => {
    if (v === on) return;
    on = v;
    // Luôn mở khoá âm thanh trong thao tác chạm, để nếu bài hát lỗi về sau vẫn phát được nhạc dự phòng
    if (!synth.ctx) synth.init();
    synth.ctx.resume();
    if (cur) { if (v) cur.play(); else cur.pause(); } else if (v) synth.start(); else synth.stop();
    onChange(v);
  };
  for (const s of srcs) {
    s.onFail = () => {
      if (s !== cur) return;
      cur = srcs.find((x) => !x.failed) || null;
      cur?.load();
      if (on) { on = false; set(true); }
    };
    s.onStop = () => { if (s === cur && on) { on = false; onChange(false); } };
  }
  addEventListener('pointerdown', () => { if (on) cur?.kick(); }, { passive: true });
  // song: đang phát bài hát (false = nhạc dự phòng tự sinh, không hiện tên bài)
  return { set, get on() { return on; }, get song() { return !!cur; }, load: () => cur?.load() };
}

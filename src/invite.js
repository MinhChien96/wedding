// Thiệp cưới online: trang đầu tiên khi mở link. Nhẹ (không tải Three.js) – bấm "Vào tiệc cưới 3D" mới tải main.js.
// Link riêng từng khách: ?g=<id> (tạo ở trang quản lý ?admin) · link cũ ?to=<tên>&side=trai|gai vẫn dùng được
// Bỏ qua thiệp vào thẳng tiệc 3D: ?3d
import './style.css';
import './card.css';
import { WEDDING, INVITE } from './config.js';
import { PHOTOS, ALBUM_DEMO, coverSrc } from './album.js';
import { Music } from './audio.js';
import { YTAudio } from './ytaudio.js';
import { ROOT, rest, deviceUid } from './fbconfig.js';
import { lunarText } from './lunar.js';
import { guestLabel, guestFull, withText, greeting, partySize, isGuestId, publicRecord } from './guests.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bỏ qua */ } },
};
const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const SIDES = { trai: 'Nhà trai', gai: 'Nhà gái' };
const couple = `${WEDDING.groom} & ${WEDDING.bride}`;

// ---------- Khách được mời (từ link riêng, nhớ lại cho lần mở sau) ----------
const params = new URLSearchParams(location.search);
const isAdmin = params.has('admin');
// Bản lưu cũ chỉ có { to, side }
const savedRaw = store.get('wedding-guest') || {};
const saved = savedRaw.n ? savedRaw : { n: savedRaw.to || '', s: savedRaw.side || '' };

// Link ?g=<id>: đọc thông tin khách qua REST (nhanh, chưa cần tải Firebase SDK), lỗi mạng thì dùng bản đã lưu
async function resolveGuest() {
  const gid = (params.get('g') || '').toLowerCase();
  if (isGuestId(gid)) {
    if (!(saved.g === gid)) card0.innerHTML = '<div class="cd-splash"><i>💌</i><p>Đang mở thiệp mời…</p></div>';
    try {
      const r = await fetch(rest(`${ROOT}/guests/${gid}`), { signal: AbortSignal.timeout?.(5000) });
      const d = r.ok ? await r.json() : null;
      if (d?.n) return { ...publicRecord(d), g: gid };
    } catch { /* mạng lỗi */ }
    if (saved.g === gid) return saved;
  }
  if (params.has('to')) {
    const s = params.get('side');
    return { n: params.get('to').trim().slice(0, 40), s: SIDES[s] ? s : '' };
  }
  return saved;
}
const card0 = document.querySelector('#card');
const G = isAdmin ? {} : await resolveGuest();
if (params.has('g') || params.has('to')) store.set('wedding-guest', G);
const guest = { ...G, to: guestLabel(G), full: guestFull(G), with: withText(G), side: G.s || '', msg: G.m || '', g: G.g || '' };
const greet = greeting(G);
if (guest.to) document.title = `💌 ${greet} ${guest.full} – Thiệp cưới ${couple}`;

// Ghi nhận khách đã mở thiệp (mỗi phiên một lần, bỏ qua khi cô dâu chú rể xem thử từ trang quản lý)
if (guest.g && !params.has('preview')) {
  try {
    if (!sessionStorage.getItem(`wedding-seen-${guest.g}`)) {
      sessionStorage.setItem(`wedding-seen-${guest.g}`, '1');
      fetch(rest(`${ROOT}/views/${guest.g}/${deviceUid()}`), { method: 'PUT', body: JSON.stringify(Date.now()), keepalive: true }).catch(() => {});
    }
  } catch { /* chế độ riêng tư */ }
}

// ---------- Firebase (tải khi cần) ----------
let fbP = null;
const firebase = () => (fbP ||= Promise.all([import('./firebase.js'), import('firebase/database')])
  .then(([f, d]) => ({ ...d, db: f.getDb(), ROOT: f.ROOT, uid: f.deviceUid() })));

// ---------- Ngày giờ ----------
const parts = (s) => { const [d, t = '00:00'] = s.split('T'); const [Y, M, D] = d.split('-').map(Number); return { Y, M, D, t }; };
const vnDate = (s) => new Date(`${s.length === 16 ? `${s}:00` : s}+07:00`);
const utcStamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const weekday = ({ Y, M, D }) => WEEKDAYS[new Date(Date.UTC(Y, M - 1, D)).getUTCDay()];
const pad = (n) => String(n).padStart(2, '0');

function calendarLinks(ev) {
  const s = vnDate(ev.start);
  const e = ev.end ? vnDate(ev.end) : new Date(s.getTime() + 2 * 3600e3);
  const title = `${ev.name} – ${couple}`;
  const where = [ev.place, ev.address].filter(Boolean).join(', ');
  const details = `${ev.name} của ${couple}. Thiệp mời: ${location.origin}${location.pathname}`;
  const google = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${utcStamp(s)}/${utcStamp(e)}&location=${encodeURIComponent(where)}&details=${encodeURIComponent(details)}&ctz=Asia/Ho_Chi_Minh`;
  const icsEsc = (t) => t.replace(/[\\,;]/g, (c) => `\\${c}`);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//wedding//vi', 'BEGIN:VEVENT',
    `UID:${utcStamp(s)}-${ev.name.length}@wedding`, `DTSTAMP:${utcStamp(new Date())}`, `DTSTART:${utcStamp(s)}`, `DTEND:${utcStamp(e)}`,
    `SUMMARY:${icsEsc(title)}`, `LOCATION:${icsEsc(where)}`, `DESCRIPTION:${icsEsc(details)}`,
    'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return { google, ics: `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}` };
}
const mapQuery = (ev) => encodeURIComponent([ev.place, ev.address].filter(Boolean).join(', '));

// ---------- Dựng thiệp ----------
const card = $('#card');
const order = guest.side === 'gai' ? [1, 0] : [0, 1];
const families = order.map((i) => INVITE.families[i]).filter(Boolean);
// "Ông Nguyễn Văn Chính" → chữ "Ông" nhỏ phía trên, họ tên giữ trên một dòng
const parentLine = (v) => {
  const m = String(v || '').match(/^(Ông|Bà|Cụ)\s+(.+)$/);
  return m ? `<p><i>${m[1]}</i>${esc(m[2])}</p>` : `<p>${esc(v)}</p>`;
};
const people = [
  { name: INVITE.groomFull || WEDDING.groom, short: WEDDING.groom, role: 'Chú rể', child: INVITE.families[0]?.child },
  { name: INVITE.brideFull || WEDDING.bride, short: WEDDING.bride, role: 'Cô dâu', child: INVITE.families[1]?.child },
];
const names = order.map((i) => people[i]);
const events = INVITE.events.filter((e) => !guest.side || e.side === 'all' || e.side === guest.side);
// Tiệc của hai nhà khác nhau (giờ, ngày, nơi tổ chức):
// - link riêng của khách một bên → chỉ tiệc bên đó, bìa và đếm ngược theo tiệc đó
// - link chung (khách cả hai bên) → lời mời ghi đủ tiệc của cả hai nhà, bìa và đếm ngược theo ngày cưới INVITE.at
const tiecs = events.filter((e) => e.kind === 'tiec');
const mainEv = (guest.side && tiecs.find((e) => e.side === guest.side)) || null;
const myTiecs = mainEv ? [mainEv] : tiecs;
const main = parts((mainEv?.start || INVITE.at).slice(0, 16));
const mainAt = mainEv ? vnDate(mainEv.start.slice(0, 16)) : new Date(INVITE.at);
// Địa điểm: gộp các lễ / tiệc tổ chức cùng một nơi
const places = [];
for (const e of events) {
  const key = `${e.place}|${e.address}`;
  const p = places.find((x) => x.key === key);
  if (p) p.evs.push(e.name);
  else places.push({ ...e, key, evs: [e.name] });
}
const PH = INVITE.photos || {};
const gifts = (INVITE.gifts || [{ side: 'trai', who: 'Chú rể', ...WEDDING.gift }]).filter((g) => g.account)
  .sort((a, b) => (b.side === guest.side) - (a.side === guest.side));
const lunarOf = (p) => lunarText(p.Y, p.M, p.D);
const dirUrl = (ev) => ev.mapUrl || `https://www.google.com/maps/search/?api=1&query=${mapQuery(ev)}`;
const qrUrl = (g) => `https://img.vietqr.io/image/${encodeURIComponent(g.bankId)}-${encodeURIComponent(g.account)}-compact2.png?addInfo=${encodeURIComponent(`Mung cuoi ${WEDDING.groom} ${WEDDING.bride}`)}&accountName=${encodeURIComponent(g.owner || '')}`;

// Lịch tháng có trái tim ở các ngày cưới (trong tháng của ngày chính)
function calendarHtml() {
  const { Y, M } = main;
  const days = new Set(events.map((e) => parts(e.start)).filter((p) => p.Y === Y && p.M === M).map((p) => p.D));
  days.add(main.D);
  const first = (new Date(Date.UTC(Y, M - 1, 1)).getUTCDay() + 6) % 7; // thứ Hai = 0
  const total = new Date(Date.UTC(Y, M, 0)).getUTCDate();
  const cells = Array.from({ length: first }, () => '<i></i>')
    .concat(Array.from({ length: total }, (_, i) => {
      const d = i + 1;
      const wk = (first + i) % 7;
      return `<i class="${days.has(d) ? 'on' : ''}${wk === 6 ? ' sun' : ''}">${days.has(d) ? '<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M16 29S2 20.3 2 10.2C2 5.6 5.6 2 10 2c2.6 0 4.8 1.3 6 3.3C17.2 3.3 19.4 2 22 2c4.4 0 8 3.6 8 8.2C30 20.3 16 29 16 29z"/></svg>' : ''}<span>${d}</span></i>`;
    }));
  const big = [...days].sort((a, b) => a - b).map(pad).join(', ');
  return { big, html: `<div class="cd-cal-head"><b>Tháng ${M}</b><span>${Y}</span></div>
    <div class="cd-cal-grid">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => `<em>${d}</em>`).join('')}${cells.join('')}</div>` };
}

// Hiệu ứng: phần tử có data-a="up|left|right|zoom|write|stamp|curtain" hiện ra khi cuộn tới, --d là độ trễ
const dl = (s) => `style="--d:${+s.toFixed(2)}s"`;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let animIO = null;
// Chữ "viết tay" bị clip-path che hết nên IntersectionObserver coi là không thấy → theo dõi phần tử cha thay cho nó
const animTargets = new Map();
const animate = (root) => root.querySelectorAll('[data-a]:not(.in)').forEach((el) => {
  const t = el.dataset.a === 'write' ? el.parentElement : el;
  if (!animTargets.has(t)) animTargets.set(t, []);
  animTargets.get(t).push(el);
  animIO.observe(t);
});

function renderCard() {
  const withEnvelope = !(params.has('3d') || location.hash === '#3d');
  const dateDots = `${pad(main.D)} . ${pad(main.M)} . ${main.Y}`;
  const cal = calendarHtml();
  const head = (t, sub = '') => `<header class="cd-head" data-a="up"><h2>${esc(t)}</h2>${sub ? `<p>${sub}</p>` : ''}</header>`;
  const hasSide = (n) => /nhà (trai|gái)/i.test(n);
  const guestName = guest.to ? esc(guest.full) : 'Quý khách';
  const k = (n) => `style="--k:${n}"`;
  card.style.setProperty('--bg', `url("${coverSrc()}")`);
  card.innerHTML = `
  <div class="cd-frame">
  <main class="cd" id="cdScroll">
    <section class="cd-cover" id="cdTop">
      <p class="cv-k" ${k(0)}>Wedding Invitation</p>
      <h1 class="cv-names script" ${k(1)}>${esc(names[0].short)}<i>&</i>${esc(names[1].short)}</h1>
      <div class="cv-photo" id="cdMedia" ${k(2)}><img class="cd-slide on" src="${esc(coverSrc())}" alt="Ảnh cưới ${esc(couple)}" /></div>
      <p class="cv-date" ${k(3)}>${dateDots}</p>
      <p class="cv-day" ${k(4)}>${weekday(main)}${mainEv ? ` · ${esc(main.t)}` : ''}</p>
      ${guest.to ? `<p class="cv-to" ${k(5)}>${greet} <b>${esc(guest.full)}</b></p>` : ''}
      <button class="cd-scroll-hint" id="cdHint" aria-label="Xem thiệp" ${k(6)}><i></i></button>
    </section>

    <section class="cd-sec cd-invite" id="cdInvite">
      <div class="cd-hy" data-a="stamp">囍</div>
      <div class="cd-families">
        ${families.map((f, i) => `<div class="cd-fam" data-a="up" ${dl(0.1 + i * 0.12)}><h4>${esc(f.title)}</h4>${parentLine(f.father)}${parentLine(f.mother)}<small>${esc(f.address)}</small></div>`).join('')}
      </div>
      <p class="cd-lead" data-a="up">Trân trọng báo tin lễ thành hôn của con chúng tôi</p>
      <div class="cd-couple">
        <div><p class="script" data-a="write">${esc(names[0].name)}</p><small data-a="up" ${dl(0.4)}>${esc(names[0].child || names[0].role)}</small></div>
        <span class="amp script" data-a="zoom" ${dl(0.5)}>&</span>
        <div><p class="script" data-a="write" ${dl(0.6)}>${esc(names[1].name)}</p><small data-a="up" ${dl(1)}>${esc(names[1].child || names[1].role)}</small></div>
      </div>
      <div class="cd-orn" aria-hidden="true">♥</div>
      <p class="cd-label" data-a="up">Trân trọng kính mời</p>
      <p class="cd-guest script" data-a="write">${guestName}</p>
      <p class="cd-text" data-a="up">tới dự bữa cơm thân mật chung vui cùng gia đình chúng tôi</p>
      ${myTiecs.map((ev) => partyBlock(ev, !mainEv)).join('<div class="cd-orn" aria-hidden="true">♥</div>')}
      <p class="cd-honor" data-a="up">Sự hiện diện của ${guestName} là niềm vinh hạnh cho gia đình chúng tôi!</p>
      ${guest.msg ? `<div class="cd-pnote" data-a="up">
        <span class="cd-pnote-k">✉️ Lời nhắn riêng cho ${esc(guest.to)}</span>
        <p>${esc(guest.msg)}</p>
        <b>${esc(couple)}</b>
      </div>` : ''}
    </section>

    ${PH.saveDate ? `<section class="cd-std" id="cdStd">
      <img class="cd-std-img" id="cdStdImg" src="${esc(PH.saveDate)}" alt="" loading="lazy" />
      <div class="cd-std-in">
        <p class="cd-std-k script" data-a="write">Save the Date</p>
        <div class="cd-std-row">
          <div class="cd-std-big" data-a="left"><b>${cal.big}</b><span>${pad(main.M)}</span><span>${main.Y}</span></div>
          <div class="cd-cal" data-a="right" ${dl(0.15)}>${cal.html}</div>
        </div>
      </div>
    </section>` : ''}

    <section class="cd-sec cd-count-sec" id="cdCount">
      <p class="cd-label" data-a="up">Đếm ngược tới ngày vui</p>
      <div class="cd-count" id="cdCountBox" data-a="up">${['Ngày', 'Giờ', 'Phút', 'Giây'].map((l) => `<div><b>00</b><span>${l}</span></div>`).join('')}</div>
      <p class="cd-count-date" data-a="up">${mainEv ? esc(mainEv.name) : 'Ngày cưới'} · ${weekday(main)}, ${pad(main.D)}.${pad(main.M)}.${main.Y}</p>
    </section>

    <section class="cd-sec" id="cdEvents">
      ${head('Lịch trình ngày cưới')}
      <div class="cd-evs">
      ${events.map((ev) => {
        const p = parts(ev.start);
        return `<article class="cd-ev${ev === mainEv ? ' main' : ''}" data-a="up">
          <div class="ev-time"><b>${esc(p.t)}</b><small>${weekday(p)}<br />${pad(p.D)}.${pad(p.M)}.${p.Y}</small></div>
          <div class="ev-info">
            <h3>${esc(ev.name)}</h3>
            ${ev.side !== 'all' && !hasSide(ev.name) ? `<span class="ev-tag">${esc(SIDES[ev.side] || '')}</span>` : ''}
            <p class="cd-lunar">(${lunarOf(p)})</p>
            <p class="ev-place">📍 <b>${esc(ev.place)}</b>${ev.address ? `<br /><span>${esc(ev.address)}</span>` : ''}</p>
          </div>
          ${ev.kind === 'tiec' ? `<div class="ev-cta">
            <button class="cd-btn primary" data-rsvp="${esc(ev.side)}">Xác nhận tham dự</button>
            ${gifts.length ? `<button class="cd-btn" data-gift="${esc(ev.side)}">🎁 Mừng cưới</button>` : ''}
          </div>` : ''}
        </article>`;
      }).join('')}
      </div>
    </section>

    <section class="cd-sec" id="cdPlaces">
      ${head('Địa điểm tổ chức')}
      <div class="cd-places">${places.map((v) => `<div class="cd-plc" data-a="up">
        ${v.side !== 'all' ? `<p class="pl-k">${esc(SIDES[v.side] || '')}</p>` : ''}
        <h3>${esc(v.place)}</h3>
        ${v.address ? `<p class="cd-addr">${esc(v.address)}</p>` : ''}
        <p class="pl-ev">${v.evs.map(esc).join(' · ')}</p>
        <a class="cd-btn" target="_blank" rel="noopener" href="${esc(dirUrl(v))}">🧭 Xem chỉ đường</a>
      </div>`).join('')}</div>
    </section>

    <section class="cd-sec" id="cdAlbum">
      ${head('Album hình cưới')}
      ${ALBUM_DEMO ? '<p class="cd-note" data-a="up">Đây là ảnh mẫu – thêm ảnh cưới thật bằng <code>npm run album</code>.</p>' : ''}
      <div class="cd-grid" id="cdGrid"></div>
    </section>

    <section class="cd-sec" id="cdRsvp">
      ${head('Xác nhận tham dự')}
      <p class="cd-note" data-a="up">Để gia đình chuẩn bị chu đáo, bạn vui lòng xác nhận${INVITE.rsvpBy ? ` trước ngày <b>${esc(INVITE.rsvpBy)}</b>` : ''} nhé!</p>
      <div class="cd-box" id="rsvpBox" data-a="up"></div>
    </section>

    ${gifts.length ? `<section class="cd-sec" id="cdGift">
      ${head('Hộp mừng cưới')}
      <p class="cd-note" data-a="up">Sự hiện diện của bạn là món quà lớn nhất. Nếu ở xa không đến được, bạn có thể gửi lời chúc phúc qua đây.</p>
      <div data-a="up"><button class="cd-btn primary cd-gift-btn" id="giftToggle"><span>🎁</span> Mở hộp mừng cưới</button></div>
      <div class="cd-gift hidden" id="giftBox">
        ${gifts.map((g) => `<div class="cd-gcard" data-side="${esc(g.side)}">
          <p class="cd-gwho">Mừng cưới ${esc(String(g.who || '').toLowerCase())}</p>
          <div class="cd-bank">
            <div class="bk-top"><b>${esc(g.bank)}</b><i class="bk-chip"></i></div>
            <div class="bk-num">${esc(String(g.account).replace(/(\d{4})(?=\d)/g, '$1 '))}</div>
            <div class="bk-foot"><span>${esc(g.owner)}</span><span>${esc(WEDDING.date)}</span></div>
          </div>
          ${g.bankId ? `<img loading="lazy" alt="Mã QR chuyển khoản cho ${esc(g.who)}" src="${esc(qrUrl(g))}" />` : ''}
          <button class="cd-btn primary" data-copy="${esc(g.account)}">📋 Sao chép số tài khoản</button>
        </div>`).join('')}
      </div>
    </section>` : ''}

    <section class="cd-sec" id="cdWish">
      ${head('Sổ lưu bút')}
      <form class="cd-form cd-box" id="wishForm" data-a="up">
        <input id="wName" maxlength="20" required placeholder="Tên của bạn" autocomplete="nickname" />
        <textarea id="wText" maxlength="300" rows="3" required placeholder="Gửi lời chúc tới cô dâu chú rể..."></textarea>
        <button class="cd-btn primary wide">💌 Gửi lời chúc</button>
      </form>
      <div class="cd-wishes" id="wishList"><p class="cd-note">Đang tải lời chúc...</p></div>
    </section>

    ${INVITE.party3d ? `<section class="cd-sec" id="cdParty">
      <div class="cd-party" data-a="up">
        <h3>🎉 Tiệc cưới 3D online</h3>
        <p>Tạo nhân vật, dạo quanh khuôn viên tiệc, chụp ảnh và trò chuyện cùng mọi người ngay trên trình duyệt.</p>
        <button class="cd-btn" id="cdEnter">Vào tiệc 3D</button>
      </div>
    </section>` : ''}

    <footer class="cd-foot">
      ${PH.thanks ? `<div class="cd-foot-photo" data-a="zoom"><img loading="lazy" src="${esc(PH.thanks)}" alt="Ảnh cưới ${esc(couple)}" /></div>` : ''}
      <p class="cd-foot-k" data-a="up">Rất hân hạnh được đón tiếp!</p>
      <p class="script" data-a="write">Thank you</p>
      <p data-a="up">${esc(names[0].name)} & ${esc(names[1].name)} · ${esc(WEDDING.date)}</p>
      <button class="cd-btn" id="cdShare" data-a="up">📤 Gửi thiệp cho bạn bè</button>
    </footer>
  </main>
  <button class="cd-fab cd-music" id="cdMusic" aria-label="Bật/tắt nhạc"><span class="ic">🎵</span><span class="cd-eq"><i></i><i></i><i></i><i></i></span></button>
  <button class="cd-fab cd-up" id="cdUp" aria-label="Lên đầu trang">↑</button>
  ${WEDDING.music?.title ? `<div class="cd-np" id="cdNp">🎵 <b>${esc(WEDDING.music.title)}</b></div>` : ''}
  ${withEnvelope ? `<div class="cd-env" id="cdEnv">
    <div class="env-hearts" aria-hidden="true">${'<i>❤</i>'.repeat(8)}</div>
    <div class="env-head">
      <p class="env-kicker">Wedding Invitation</p>
      ${guest.to ? `<p class="env-to">${greet}</p><p class="script env-name">${esc(guest.to)}</p>${guest.with ? `<p class="env-with">&amp; ${esc(guest.with)}</p>` : ''}` : '<p class="script env-name">Thiệp mời</p>'}
    </div>
    <div class="env" id="envBox" role="button" tabindex="0" aria-label="Mở thiệp">
      <div class="env-back"></div>
      <div class="env-letter"><small>Save the date</small><b class="script">${esc(names[0].short)} & ${esc(names[1].short)}</b><span>${dateDots}</span></div>
      <div class="env-front"></div>
      <div class="env-flap"></div>
      <span class="env-seal">囍</span>
    </div>
    <p class="env-hint">Chạm vào thiệp để mở</p>
  </div>` : ''}
  </div>`;

  const scroller = $('#cdScroll');
  // Cuộn trong khung thiệp (scrollIntoView ở các mục cuối sẽ kéo lệch cả khung #card)
  const goTo = (id) => { const el = $(`#${id}`); if (el) scroller.scrollTo({ top: el.offsetTop - 8, behavior: reduceMotion.matches ? 'auto' : 'smooth' }); };
  $('#cdHint').onclick = () => { if (!musicTouched) setMusic(true); goTo('cdInvite'); };
  $('#cdUp').onclick = () => scroller.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  $('#cdEnter')?.addEventListener('click', enter3d);
  $('#cdShare').onclick = share;
  $('#cdMusic').onclick = () => { musicTouched = true; setMusic(!musicOn); };
  $('#giftToggle')?.addEventListener('click', openGift);
  // Nút trong thiệp: tới phần xác nhận (chọn sẵn bên) hoặc mừng cưới (làm nổi tài khoản của bên đó); copy số tài khoản
  card.addEventListener('click', async (e) => {
    const r = e.target.closest('[data-rsvp]');
    if (r) {
      goTo('cdRsvp');
      const sel = $('#rSide');
      if (sel && r.dataset.rsvp !== 'all') sel.value = r.dataset.rsvp;
      return;
    }
    const g = e.target.closest('[data-gift]');
    if (g) {
      if ($('#giftToggle')) openGift({ currentTarget: $('#giftToggle') });
      goTo('cdGift');
      const gc = card.querySelector(`.cd-gcard[data-side="${g.dataset.gift}"]`);
      if (gc) { gc.classList.remove('flash'); void gc.offsetWidth; gc.classList.add('flash'); }
      return;
    }
    // Lưu tiệc vào lịch: iPhone/iPad/Mac mở file .ics, máy khác mở Google Lịch
    const cl = e.target.closest('[data-cal]');
    if (cl) {
      const links = calendarLinks(INVITE.events[+cl.dataset.cal]);
      if (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)) {
        const a = document.createElement('a');
        a.href = links.ics;
        a.download = 'dam-cuoi.ics';
        a.click();
      } else open(links.google, '_blank', 'noopener');
      return;
    }
    const c = e.target.closest('[data-copy]');
    if (c) {
      try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = '✅ Đã sao chép số tài khoản'; } catch { /* trình duyệt chặn */ }
    }
  });

  // Bì thư: chạm để mở (cũng là cử chỉ người dùng để trình duyệt cho phát nhạc)
  const envBox = $('#envBox');
  if (envBox) {
    $('#cdEnv').addEventListener('click', openEnvelope);
    envBox.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEnvelope(); } });
    requestAnimationFrame(() => envBox.focus({ preventScroll: true }));
  } else {
    card.classList.add('go');
    startSlides();
  }

  // Chạm vào chỗ trống: nảy một trái tim nhỏ (dùng click để không bắn tim khi đang vuốt cuộn)
  card.addEventListener('click', (e) => {
    if (reduceMotion.matches || !e.target.closest('.cd') || e.target.closest('button, a, input, textarea, select, label, .cd-env')) return;
    const h = document.createElement('i');
    h.className = 'cd-tap';
    h.textContent = '❤';
    h.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;--r:${Math.round((Math.random() - 0.5) * 50)}deg`;
    card.append(h);
    setTimeout(() => h.remove(), 1000);
  });

  // Gợn sóng khi bấm nút
  card.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.cd-btn');
    if (!b || reduceMotion.matches) return;
    const r = b.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span');
    s.className = 'cd-ripple';
    s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.append(s);
    setTimeout(() => s.remove(), 700);
  });

  // Hiện dần khi cuộn tới
  animIO = new IntersectionObserver((list) => {
    for (const en of list) {
      if (!en.isIntersecting) continue;
      animIO.unobserve(en.target);
      animTargets.get(en.target)?.forEach((el) => el.classList.add('in'));
      animTargets.delete(en.target);
    }
  }, { root: scroller, rootMargin: '0px 0px -6% 0px', threshold: 0.12 });
  animate(card);

  // Album dựng ngay (ảnh tự tải dần) để vị trí các phần bên dưới không đổi khi bấm nút cuộn tới; lời chúc tải khi sắp cuộn tới
  renderAlbum();
  const lazy = new IntersectionObserver((list) => {
    for (const en of list) {
      if (!en.isIntersecting) continue;
      lazy.unobserve(en.target);
      if (en.target.id === 'cdWish') loadWishes();
    }
  }, { root: scroller, rootMargin: '0px 0px 400px 0px' });
  lazy.observe($('#cdWish'));

  // Ảnh bìa chỉ đổi khi bìa đang hiện
  new IntersectionObserver(([en]) => { coverOn = en.isIntersecting; }, { root: scroller, threshold: 0.2 }).observe($('#cdTop'));

  // Cuộn: ảnh "Save the Date" trôi chậm hơn trang, nút lên đầu trang hiện sau màn đầu
  const stdImg = $('#cdStdImg');
  const up = $('#cdUp');
  let ticking = false;
  const update = () => {
    ticking = false;
    const h = scroller.clientHeight;
    const dr = stdImg?.parentElement.getBoundingClientRect();
    up.classList.toggle('show', scroller.scrollTop > h * 1.2);
    if (dr && !reduceMotion.matches && dr.bottom > 0 && dr.top < h) stdImg.style.transform = `translate3d(0, ${((dr.top + dr.height / 2 - h / 2) * -0.1).toFixed(1)}px, 0)`;
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  scroller.addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  update();

  startCountdown();
  renderRsvp();
  $('#wName').value = (store.get('wedding-profile')?.name || guest.to || '').slice(0, 20);
  $('#wishForm').addEventListener('submit', sendWish);
}

// Tiệc trong phần lời mời: (tên tiệc khi thiệp ghi cả hai nhà) · giờ ngày · âm lịch · nơi tổ chức · nút
function partyBlock(ev, titled) {
  const p = parts(ev.start.slice(0, 16));
  return `<div class="cd-pblk">
    ${titled ? `<h3 class="cd-pt" data-a="up">${esc(ev.name)}</h3>` : ''}
    <p class="cd-label" data-a="up">Vào lúc</p>
    <div data-a="up">${whenBlock(p)}</div>
    <p class="cd-lunar" data-a="up">(${lunarOf(p)})</p>
    <p class="cd-place" data-a="up">Tại ${esc(ev.place)}</p>
    ${ev.address ? `<p class="cd-addr" data-a="up">${esc(ev.address)}</p>` : ''}
    <div class="cd-actions" data-a="up">
      <a class="cd-btn" target="_blank" rel="noopener" href="${esc(dirUrl(ev))}">🧭 Chỉ đường</a>
      <button class="cd-btn primary" data-rsvp="${esc(ev.side)}">Xác nhận tham dự</button>
    </div>
    <button class="cd-calbtn" data-a="up" data-cal="${INVITE.events.indexOf(ev)}">📅 Lưu vào lịch điện thoại</button>
  </div>`;
}

// Khối ngày giờ kiểu thiệp in: giờ | thứ – ngày – tháng | năm
function whenBlock(p) {
  return `<div class="cd-when">
    <span class="w-side">${esc(p.t.replace(':', ' giờ '))}</span>
    <span class="w-mid"><small>${weekday(p)}</small><b>${pad(p.D)}</b><small>Tháng ${p.M}</small></span>
    <span class="w-side">Năm ${p.Y}</span>
  </div>`;
}

function openEnvelope() {
  const env = $('#cdEnv');
  if (!env || env.classList.contains('open')) return;
  env.classList.add('open');
  setMusic(true);
  navigator.vibrate?.(25);
  const t = reduceMotion.matches ? 0 : 1;
  setTimeout(() => { env.classList.add('done'); card.classList.add('go'); startSlides(); burst(['🌸', '💮', '✨', '💗']); }, 1750 * t);
  setTimeout(() => env.remove(), 2600 * t + 50);
}

// Ảnh bìa đổi dần qua các ảnh cưới (hiệu ứng Ken Burns), chỉ chạy khi bìa đang hiện
let coverOn = true;
let slideTimer = 0;
const KB = ['kb-in', 'kb-left', 'kb-right', 'kb-up'];
function startSlides() {
  if (reduceMotion.matches) return;
  const cover = coverSrc();
  const srcs = [() => cover, ...PHOTOS.slice(0, 6).map((p) => () => p.src)];
  if (srcs.length < 2) return;
  const media = $('#cdMedia');
  let k = 0;
  clearInterval(slideTimer);
  slideTimer = setInterval(() => {
    if (!coverOn || document.hidden || card.classList.contains('hidden') || !media.isConnected) return;
    k = (k + 1) % srcs.length;
    const src = srcs[k]();
    if (src === media.lastElementChild?.getAttribute('src')) return;
    const img = new Image();
    img.className = 'cd-slide';
    img.alt = '';
    img.style.animationName = KB[k % KB.length];
    img.onload = () => {
      const old = [...media.children];
      media.append(img);
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('on')));
      setTimeout(() => old.forEach((o) => o.remove()), 1900);
    };
    img.src = src;
  }, 6500);
}

function openGift(e) {
  e.currentTarget.parentElement.remove();
  $('#giftBox').classList.remove('hidden');
  $('#giftBox').classList.add('pop');
  burst(['🎁', '✨', '💝', '🎉']);
}

// Vị trí từng ảnh trong album ghép (lưới 6 cột): [ô theo grid-area "hàng đầu / cột đầu / span số hàng / span số cột", kiểu]
const COLLAGE = [
  ['1/1/span 7/span 4', 'ph-hero'],
  ['3/5/span 5/span 2', ''],
  ['8/1/span 4/span 3', 'ph-r1'],
  ['8/4/span 3/span 3', 'ph-round'],
  ['11/4/span 5/span 3', 'ph-r2'],
  ['12/1/span 4/span 3', 'ph-pola'],
  ['16/1/span 4/span 6', 'ph-wide'],
  ['23/1/span 4/span 2', 'ph-r1'],
  ['23/3/span 4/span 2', 'ph-pola ph-tilt'],
  ['23/5/span 4/span 2', 'ph-r2'],
  ['27/1/span 6/span 4', 'ph-r2'],
  ['27/5/span 3/span 2', 'ph-pola ph-tilt'],
  ['30/5/span 3/span 2', 'ph-arch'],
];

let albumDone = false;
function renderAlbum() {
  if (albumDone) return;
  albumDone = true;
  const grid = $('#cdGrid');
  const tile = (p, i, cls = '', style = '', big = false) => `<figure class="cd-ph ${cls}" data-a="curtain" style="--d:${(i % 3) * 0.1}s;${style}"><img loading="lazy" draggable="false" src="${esc(big ? p.src : p.thumb)}" alt="${esc(p.caption || 'Ảnh cưới')}" />${p.caption ? `<span>${esc(p.caption)}</span>` : ''}</figure>`;
  if (PHOTOS.length >= COLLAGE.length) {
    // Bố cục ghép kiểu tạp chí: ô to nhỏ, vòm, tròn, polaroid nghiêng, ô chữ
    grid.classList.add('collage');
    const verse = esc(INVITE.verse || 'Từ hôm nay, chung một nhà').replace(/\n/g, '<br />');
    grid.innerHTML = COLLAGE.map(([area, cls], i) => tile(PHOTOS[i], i, cls, `--gm:${area}`, /ph-hero|ph-wide/.test(cls))).join('')
      + `<div class="cd-gtxt t-count" data-a="up" style="--gm:1/5/span 2/span 2"><b>${COLLAGE.length}</b><small>khoảnh khắc</small><i>của chúng mình</i></div>`
      + `<div class="cd-gtxt t-quote" data-a="up" style="--gm:20/1/span 3/span 6"><i>${verse}</i></div>`;
  } else {
    grid.innerHTML = PHOTOS.slice(0, 9).map((p, i) => tile(p, i, i === 0 ? 'ph-xl' : (p.w || 4) > (p.h || 5) * 1.1 ? 'ph-land' : 'ph-port')).join('');
  }
  animate(grid);
}

// ---------- Đếm ngược ----------
function startCountdown() {
  const target = mainAt.getTime();
  const box = $('#cdCountBox');
  const cells = [...box.querySelectorAll('b')];
  const tick = () => {
    let s = Math.floor((target - Date.now()) / 1000);
    if (s <= 0) {
      box.innerHTML = s > -86400 ? '<p class="cd-today">💒 Hôm nay là ngày vui của chúng mình!</p>' : '<p class="cd-today">💕 Cảm ơn bạn đã cùng chung vui!</p>';
      return;
    }
    if (!box.isConnected) return;
    const d = Math.floor(s / 86400); s -= d * 86400;
    const h = Math.floor(s / 3600); s -= h * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    // Số nào đổi thì lật nhẹ
    [d, h, m, s].forEach((v, i) => {
      const b = cells[i];
      if (!b || b.textContent === pad(v)) return;
      b.textContent = pad(v);
      b.classList.remove('tick');
      void b.offsetWidth;
      b.classList.add('tick');
    });
    setTimeout(tick, 1000 - (Date.now() % 1000));
  };
  tick();
}

// ---------- Xác nhận tham dự ----------
function renderRsvp() {
  const box = $('#rsvpBox');
  const mine = store.get('wedding-rsvp');
  if (mine && !box.dataset.edit) {
    box.innerHTML = `<div class="cd-done pop">
      <p>${mine.go ? '🥳' : '💐'} <b>${esc(mine.name)}</b> ${mine.go ? `sẽ tham dự cùng <b>${mine.n}</b> người` : 'không thể tham dự'}${mine.side ? ` · ${esc(SIDES[mine.side])}` : ''}</p>
      ${mine.note ? `<p class="cd-note">“${esc(mine.note)}”</p>` : ''}
      <p class="cd-note">${mine.go ? 'Hẹn gặp bạn tại tiệc cưới nhé!' : 'Cảm ơn bạn đã báo – chúng mình vẫn rất vui khi nhận được lời chúc của bạn.'}</p>
      <button class="cd-btn sm" id="rsvpEdit">✏️ Sửa lại</button></div>`;
    $('#rsvpEdit').onclick = () => { box.dataset.edit = '1'; renderRsvp(); };
    return;
  }
  const v = mine || { name: guest.to, go: true, n: partySize(G), side: guest.side, note: '' };
  box.innerHTML = `<form class="cd-form" id="rsvpForm">
    <input id="rName" maxlength="40" required placeholder="Họ tên *" value="${esc(v.name || '')}" />
    <div class="cd-seg" id="rGo" style="--n:2;--i:${v.go ? 0 : 1}">
      <button type="button" data-v="1" class="${v.go ? 'on' : ''}">🥳 Mình sẽ đến</button>
      <button type="button" data-v="0" class="${v.go ? '' : 'on'}">😢 Rất tiếc, không đến được</button>
    </div>
    <label class="cd-row ${v.go ? '' : 'hidden'}" id="rCountRow">Số người tham dự
      <span class="cd-step"><button type="button" data-d="-1">−</button><b id="rN">${v.n || 1}</b><button type="button" data-d="1">+</button></span>
    </label>
    <label class="cd-row">Bạn là khách của
      <select id="rSide"><option value="">Cả hai bên</option><option value="trai" ${v.side === 'trai' ? 'selected' : ''}>Nhà trai</option><option value="gai" ${v.side === 'gai' ? 'selected' : ''}>Nhà gái</option></select>
    </label>
    <textarea id="rNote" maxlength="200" rows="2" placeholder="Lời nhắn (ăn chay, đi cùng em bé...)">${esc(v.note || '')}</textarea>
    <button class="cd-btn primary wide">Gửi xác nhận</button>
    <p class="cd-err hidden" id="rErr"></p>
  </form>`;
  let go = !!v.go;
  let n = v.n || 1;
  $('#rGo').addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    go = b.dataset.v === '1';
    $('#rGo').style.setProperty('--i', go ? 0 : 1);
    $('#rGo').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    $('#rCountRow').classList.toggle('hidden', !go);
  });
  $('#rCountRow').addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    e.preventDefault();
    n = Math.min(10, Math.max(1, n + +b.dataset.d));
    $('#rN').textContent = n;
    $('#rN').classList.remove('tick');
    void $('#rN').offsetWidth;
    $('#rN').classList.add('tick');
  });
  $('#rsvpForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter || $('#rsvpForm button.primary');
    const data = { name: $('#rName').value.trim().slice(0, 40), go, n: go ? n : 0, side: $('#rSide').value, note: $('#rNote').value.trim().slice(0, 200), to: guest.full.slice(0, 40), g: guest.g, at: Date.now() };
    if (!data.name) return;
    btn.disabled = true;
    btn.textContent = 'Đang gửi...';
    try {
      const fb = await firebase();
      await fb.set(fb.ref(fb.db, `${fb.ROOT}/rsvp/${fb.uid}`), data);
      store.set('wedding-rsvp', data);
      delete $('#rsvpBox').dataset.edit;
      renderRsvp();
      if (go) burst();
    } catch (err) {
      console.warn('RSVP failed', err);
      btn.disabled = false;
      btn.textContent = 'Gửi lại';
      $('#rErr').textContent = 'Chưa gửi được, bạn kiểm tra mạng rồi thử lại giúp mình nhé.';
      $('#rErr').classList.remove('hidden');
    }
  });
}

// ---------- Lời chúc (dùng chung sổ lưu bút với tiệc 3D) ----------
let wishes = [];
let wishesLoaded = false;
// Từ 4 lời chúc trở lên: "bức tường yêu thương" 2 hàng chạy ngang ngược chiều nhau (chạm/rê chuột để dừng)
function renderWishes(fresh = false) {
  const list = [...wishes].reverse().slice(0, 30);
  const item = (w, i, dup) => `<div class="cd-wish${fresh && !i && !dup ? ' new' : ''}"${dup ? ' aria-hidden="true"' : ''}><p>${esc(w.text)}</p><small>— <b>${esc(w.name)}</b>${w.sub ? ` · ${esc(w.sub)}` : ''}</small></div>`;
  const box = $('#wishList');
  box.classList.toggle('wall', list.length >= 4);
  if (!list.length) {
    box.innerHTML = '<p class="cd-note">Chưa có lời chúc nào. Hãy là người đầu tiên! ✍️</p>';
  } else if (list.length < 4) {
    box.innerHTML = `<div data-a="up">${list.map((w, i) => item(w, i)).join('')}</div>`;
  } else {
    const rows = [list.filter((_, i) => i % 2 === 0), list.filter((_, i) => i % 2 === 1)];
    box.innerHTML = rows.map((r, k) => `<div class="cd-wall-row${k ? ' rev' : ''}" data-a="${k ? 'right' : 'left'}" ${dl(k * 0.15)}>
      <div class="cd-wall-track" style="--t:${Math.max(24, r.length * 7)}s">${r.map((w) => item(w, list.indexOf(w))).join('')}${r.map((w) => item(w, 1, true)).join('')}</div></div>`).join('');
  }
  animate(box);
}
async function loadWishes() {
  if (wishesLoaded) return;
  wishesLoaded = true;
  try {
    const fb = await firebase();
    const snap = await fb.get(fb.query(fb.ref(fb.db, `${fb.ROOT}/wishes`), fb.orderByKey(), fb.limitToLast(30)));
    wishes = [];
    snap.forEach((s) => { wishes.push(s.val()); });
  } catch (err) {
    console.warn('Wishes failed', err);
  }
  renderWishes();
}
let lastWish = 0;
async function sendWish(e) {
  e.preventDefault();
  if (Date.now() - lastWish < 10000) return;
  const w = { name: $('#wName').value.trim().slice(0, 20) || 'Khách', sub: guest.side ? `Khách ${SIDES[guest.side].toLowerCase()}` : 'Thiệp mời', text: $('#wText').value.trim().slice(0, 300), gift: false, time: Date.now(), id: 'card' };
  if (!w.text) return;
  const btn = $('#wishForm button');
  btn.disabled = true;
  try {
    const fb = await firebase();
    await fb.set(fb.push(fb.ref(fb.db, `${fb.ROOT}/wishes`)), w);
    lastWish = Date.now();
    wishes.push(w);
    renderWishes(true);
    $('#wishList').scrollTop = 0;
    $('#wText').value = '';
    btn.textContent = '💖 Đã gửi, cảm ơn bạn!';
    burst();
  } catch (err) {
    console.warn('Wish failed', err);
    btn.textContent = 'Chưa gửi được – thử lại';
  }
  btn.disabled = false;
  setTimeout(() => { btn.textContent = '💌 Gửi lời chúc'; }, 3000);
}

// Tim bay lên khi gửi xong
function burst(icons = ['💗', '💖', '💕', '🌸']) {
  if (reduceMotion.matches) return;
  for (let i = 0; i < 18; i++) {
    const h = document.createElement('i');
    h.className = 'cd-burst';
    h.textContent = icons[i % icons.length];
    h.style.left = `${40 + Math.random() * 20}%`;
    h.style.setProperty('--dx', `${(Math.random() - 0.5) * 260}px`);
    h.style.animationDelay = `${Math.random() * 0.3}s`;
    card.append(h);
    setTimeout(() => h.remove(), 2200);
  }
}

// ---------- Nhạc: dùng chung bài YouTube với màn hình sân khấu tiệc 3D, lỗi thì dùng file nhạc / nhạc tự sinh ----------
const music = new Music();
const yt = new YTAudio(WEDDING.music?.youtube, WEDDING.music?.cardVolume ?? 70);
let musicOn = false;
let musicTouched = false;
if (WEDDING.music?.src) {
  // Dev server trả về index.html khi thiếu file → kiểm tra đúng là file nhạc
  fetch(WEDDING.music.src, { method: 'HEAD' }).then((r) => {
    if (r.ok && /audio|mpeg|ogg|mp4|octet/.test(r.headers.get('content-type') || '')) music.setTrack(WEDDING.music.src, WEDDING.music.title);
  }).catch(() => {});
}
function setMusic(on) {
  if (on === musicOn) return;
  musicOn = on;
  // Luôn mở khoá âm thanh trong thao tác chạm, để nếu YouTube lỗi về sau vẫn phát được nhạc dự phòng
  if (!music.ctx) music.init();
  music.ctx.resume();
  if (!yt.failed) {
    if (on) yt.play(); else yt.pause();
  } else if (on) music.start(); else music.stop();
  $('#cdMusic')?.classList.toggle('on', on);
  if (on) nowPlaying();
}
yt.onFail = () => {
  if (!musicOn) return;
  musicOn = false;
  setMusic(true);
};
addEventListener('pointerdown', () => { if (musicOn && !card.classList.contains('hidden')) yt.kick(); }, { passive: true });
let npTimer = 0;
function nowPlaying() {
  const np = $('#cdNp');
  if (!np || !WEDDING.music?.title) return;
  np.classList.add('show');
  clearTimeout(npTimer);
  npTimer = setTimeout(() => np.classList.remove('show'), 3800);
}

async function share() {
  const url = location.origin + location.pathname;
  const text = `Thiệp cưới ${couple} – ${WEDDING.dateLong} 💍`;
  try {
    if (navigator.share) { await navigator.share({ title: couple, text, url }); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    $('#cdShare').textContent = '📋 Đã copy link thiệp';
  } catch { /* người dùng huỷ */ }
}

// ---------- Chuyển qua lại giữa thiệp và tiệc 3D ----------
let party = null;
function showCard(on) {
  card.classList.toggle('hidden', !on);
  document.body.classList.toggle('card-open', on);
  document.body.classList.toggle('overlay-open', on);
}
async function enter3d() {
  setMusic(false);
  showCard(false);
  if (!party) {
    $('#loading')?.classList.remove('hidden');
    party = import('./main.js').catch((err) => {
      console.error(err);
      party = null;
      $('#loading')?.classList.add('hidden');
      showCard(true);
      alert('Không tải được tiệc 3D, bạn kiểm tra mạng rồi thử lại nhé.');
    });
  }
  await party;
}
$('#btnCard')?.addEventListener('click', () => showCard(true));

// ---------- Khởi động ----------
if (isAdmin) {
  // Trang quản lý tải riêng, không làm nặng thiệp gửi khách
  import('./admin.js').then((m) => m.renderAdmin(card));
} else {
  renderCard();
  if (params.has('3d') || location.hash === '#3d') enter3d();
  else {
    showCard(true);
    setTimeout(() => yt.load(), 600);
  }
}

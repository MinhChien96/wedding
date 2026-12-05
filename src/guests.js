// Khách mời của thiệp online. Mỗi khách có một link riêng ?g=<id>.
// - Bản hiển thị (công khai, chỉ đọc được khi biết id): wedding/guests/<id> = { n, t, w, s, m }
// - Bản quản lý đầy đủ (chỉ tài khoản quản trị đọc được): wedding/admin/guests/<id> (thêm c: lúc tạo, x: lúc đã gửi)
// Dùng chung cho thiệp, trang quản lý và middleware (ảnh xem trước khi gửi link) nên không đụng tới DOM.

// Xưng hô hay dùng trên thiệp
export const TITLES = ['Anh', 'Chị', 'Em', 'Bạn', 'Cô', 'Chú', 'Bác', 'Dì', 'Thầy', 'Ông', 'Bà', 'Anh chị', 'Cô chú', 'Ông bà', 'Gia đình'];
// Mời kèm ai
export const WITH = { '': 'Một mình', nt: 'Người thương', gd: 'Gia đình', bb: 'Bạn bè' };
const ELDER = /^(cô|chú|bác|dì|thầy|ông|bà|cô chú|ông bà|gia đình)(\s|$)/i;

export const guestLabel = (g) => [g.t, g.n].filter(Boolean).join(' ').trim();
export const withText = (g) => (g.w && WITH[g.w] ? WITH[g.w].toLowerCase() : '');
export const guestFull = (g) => guestLabel(g) + (withText(g) ? ` & ${withText(g)}` : '');
// Người lớn tuổi / cả gia đình → "Kính", bạn bè → "Thân"
export const isElder = (g) => ELDER.test(guestLabel(g));
export const greeting = (g) => (isElder(g) ? 'Kính gửi' : 'Thân gửi');
export const inviteVerb = (g) => (isElder(g) ? 'Kính mời' : 'Thân mời');
// Số người gợi ý khi xác nhận tham dự
export const partySize = (g) => ({ nt: 2, bb: 2, gd: 3 }[g.w] || 1);

// id 8 ký tự, bỏ các chữ dễ nhầm (l, o, 0, 1)
export function newGuestId() {
  const a = 'abcdefghijkmnpqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint8Array(8))].map((x) => a[x % a.length]).join('');
}
export const isGuestId = (id) => /^[a-z0-9]{6,12}$/.test(id || '');

// Bản công khai: chỉ giữ các trường cần để hiện thiệp
export function publicRecord(g) {
  const out = { n: String(g.n || '').trim().slice(0, 60) };
  for (const k of ['t', 'w', 's']) if (g[k]) out[k] = String(g[k]).slice(0, 30);
  if (g.m) out.m = String(g.m).trim().slice(0, 300);
  return out;
}

// Tiệc cưới của bên mời khách (trai / gai) trong INVITE.events → { time, dow, D, M, Y, place }
const DOW = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export function partyOf(events, side) {
  const ev = side && (events || []).find((e) => e.kind === 'tiec' && e.side === side);
  if (!ev?.start) return null;
  const [d, t = ''] = ev.start.split('T');
  const [Y, M, D] = d.split('-').map(Number);
  return { time: t.slice(0, 5), dow: DOW[new Date(Date.UTC(Y, M - 1, D)).getUTCDay()], D, M, Y, place: ev.place || '' };
}

// Khách cả hai bên: "19 & 20.12.2026" và "Tư gia nhà gái (19.12) và Nhà văn hóa thôn Đại Bản (20.12)"
export function bothParties(events) {
  const ps = (events || []).filter((e) => e.kind === 'tiec' && e.start).map((e) => {
    const [Y, M, D] = e.start.split('T')[0].split('-').map(Number);
    return { Y, M, D, place: e.place || '' };
  });
  if (!ps.length) return null;
  const pad = (n) => String(n).padStart(2, '0');
  const sameMonth = ps.every((p) => p.M === ps[0].M && p.Y === ps[0].Y);
  const days = sameMonth
    ? `${[...new Set(ps.map((p) => pad(p.D)))].join(' & ')}.${pad(ps[0].M)}.${ps[0].Y}`
    : ps.map((p) => `${pad(p.D)}.${pad(p.M)}.${p.Y}`).join(' & ');
  return { days, places: ps.map((p) => `${p.place} (${pad(p.D)}.${pad(p.M)})`).join(' và ') };
}

export const DEFAULT_TPL = '💌 {loi_moi} {ten} tới dự lễ cưới của {cap_doi} vào {ngay} tại {dia_diem}.\nThiệp mời dành riêng cho {ten}: {link}';
export const fillTemplate = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);

// Nhập nhiều khách: mỗi dòng "Xưng hô | Tên | Bên | Đi cùng | Lời nhắn" (hoặc các cột copy từ Excel, cách nhau bởi Tab).
// Cũng nhận định dạng cũ "Tên | trai/gai".
const sideOf = (v) => (/^(nhà\s*)?(trai|t)$/i.test(v) ? 'trai' : /^(nhà\s*)?(gái|gai|g)$/i.test(v) ? 'gai' : '');
const withOf = (v) => (/^(nt|người thương|ny|người yêu|vợ|chồng)/i.test(v) ? 'nt' : /^(gd|gia đình)/i.test(v) ? 'gd' : /^(bb|bạn)/i.test(v) ? 'bb' : '');
export function parseGuestLines(text) {
  return String(text || '').split(/\r?\n/).map((line) => line.split(line.includes('\t') ? '\t' : '|').map((x) => x.trim()))
    .filter((f) => f.some(Boolean)).map((f) => {
      if (f.length === 1) return { n: f[0] };
      if (f.length === 2 && sideOf(f[1])) return { n: f[0], s: sideOf(f[1]) };
      const known = TITLES.find((t) => t.toLowerCase() === f[0].toLowerCase());
      if (!known && f[0] && !f[1]) return { n: f[0] };
      return { t: known || f[0], n: f[1], s: sideOf(f[2] || ''), w: withOf(f[3] || ''), m: f[4] || '' };
    }).filter((g) => g.n);
}

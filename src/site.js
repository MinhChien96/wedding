// Cấu hình thiệp sửa được ở trang quản trị (?admin).
// - Mặc định lấy từ src/config.js + src/album.json.
// - Bản đã sửa lưu ở Firebase: wedding/site (ai cũng đọc được, chỉ tài khoản quản trị ghi được).
// - Ảnh tải lên ở trang quản trị: wedding/media/<id> = { f: ảnh lớn, t: ảnh nhỏ } (chuỗi data URL),
//   danh sách ảnh tải lên: wedding/admin/media/<id> = { w, h, at, name }.
// Ảnh trên thiệp ghi dạng { src, x, y, z }: src là '/album/03.webp' (ảnh có sẵn) hoặc 'fb:<id>' (ảnh tải lên),
// x/y là điểm lấy nét (%) khi ảnh bị cắt cho vừa khung, z là độ phóng (1 = vừa khung).
import { WEDDING } from './config.js';
import RAW from './album.json';
import { ROOT, rest } from './fbconfig.js';

export const SITE_PATH = `${ROOT}/site`;
export const MEDIA_PATH = `${ROOT}/media`;
export const MEDIA_INDEX = `${ROOT}/admin/media`;

// Chữ trên thiệp ({khach} = tên khách trên link riêng, không có thì "Quý khách")
export const TEXT_DEFAULTS = {
  kicker: 'Wedding Invitation',
  lead: 'Trân trọng báo tin lễ thành hôn của',
  invite: 'tới dự bữa cơm thân mật chung vui cùng gia đình chúng tôi',
  honor: 'Sự hiện diện của {khach} là niềm vinh hạnh cho gia đình chúng tôi!',
  rsvp: 'Để gia đình chuẩn bị đón tiếp chu đáo, bạn vui lòng báo giúp chúng mình nhé!',
  gift: 'Sự hiện diện của bạn là món quà lớn nhất. Nếu ở xa không đến được, bạn có thể gửi lời chúc phúc qua đây.',
  thanksK: 'Rất hân hạnh được đón tiếp!',
  thanks: 'Thank you',
};
// Các phần có thể ẩn / hiện
export const SECTIONS = { std: 'Save the Date + lịch tháng', count: 'Đếm ngược', events: 'Lịch trình ngày cưới', album: 'Album hình cưới', rsvp: 'Xác nhận tham dự', gift: 'Hộp mừng cưới' };

// Ảnh có sẵn trong public/album (kèm ảnh nhỏ trong public/album/thumb)
export const BUILTIN = RAW.map((p, i) => ({ src: p.src, thumb: p.thumb || p.src, w: p.w, h: p.h, name: `Ảnh ${String(i + 1).padStart(2, '0')}`, v: p.v, widths: p.widths }));
const BY_SRC = new Map(BUILTIN.map((p) => [p.src, p]));

// Ảnh có sẵn xuất nhiều cỡ / định dạng (scripts/album.mjs): trả về cách dựng srcset, null nếu không có
export function variantsOf(src) {
  const b = typeof src === 'string' && BY_SRC.get(src);
  if (!b || !b.v || !b.widths?.length) return null;
  const ws = b.widths;
  return {
    aspect: b.w / b.h,
    set: (ext) => ws.map((w) => `${b.v}-${w}.${ext} ${w}w`).join(', '),
    // Ảnh dự phòng khi trình duyệt không hiểu srcset (rất cũ)
    fallback: `${b.v}-${ws.find((w) => w >= 720) || ws[ws.length - 1]}.jpg`,
    // Ảnh nhỏ nhất (nền mờ phía sau cột thiệp trên máy tính)
    smallest: `${b.v}-${ws[0]}.jpg`,
  };
}

const clone = (v) => JSON.parse(JSON.stringify(v));
export const pic = (src = '', x = 50, y = 35, z = 1) => ({ src, x, y, z });

const BASE = {
  couple: { groom: WEDDING.groom, bride: WEDDING.bride, groomFull: WEDDING.groomFull, brideFull: WEDDING.brideFull },
  at: WEDDING.at,
  families: WEDDING.families,
  events: WEDDING.events,
  gifts: WEDDING.gifts,
  verse: WEDDING.verse,
  music: { youtube: WEDDING.music.youtube, title: WEDDING.music.title, file: WEDDING.music.file || '' },
  texts: TEXT_DEFAULTS,
  show: Object.fromEntries(Object.keys(SECTIONS).map((k) => [k, true])),
  cover: pic(WEDDING.photos.cover, 50, 30),
  saveDate: pic(WEDDING.photos.saveDate, 50, 30),
  thanks: pic(WEDDING.photos.thanks, 50, 30),
  // Album: lưới 2 cột khung dọc 3:4, ảnh "to" chiếm cả hàng (khung 4:5)
  album: BUILTIN.map((p, i) => ({ ...pic(p.src), big: i % 5 === 0 })),
};
export const defaultSite = () => clone(BASE);

// Firebase bỏ mảng rỗng và có thể trả mảng thành object {0:…,1:…}
const arr = (v, def) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : def).filter((x) => x && typeof x === 'object');

// Gộp bản đã lưu lên bản mặc định (trường nào thiếu thì giữ mặc định)
export function mergeSite(saved) {
  const d = defaultSite();
  if (!saved || typeof saved !== 'object') return d;
  const out = { ...d };
  for (const k of ['at', 'verse']) if (typeof saved[k] === 'string') out[k] = saved[k];
  for (const k of ['couple', 'music', 'texts', 'show']) out[k] = { ...d[k], ...(saved[k] || {}) };
  // Câu mặc định cũ (xưng "con chúng tôi") → câu chung mới
  if (out.texts.lead === 'Trân trọng báo tin lễ thành hôn của con chúng tôi') out.texts.lead = d.texts.lead;
  // Ảnh: src phải là chuỗi, x/y/z là số (dữ liệu lạ → bỏ ảnh đó chứ không làm hỏng thiệp)
  const photo = (p) => ({ ...pic(), ...(p && typeof p === 'object' ? p : {}), src: typeof p?.src === 'string' ? p.src : '' });
  for (const k of ['cover', 'saveDate', 'thanks']) if (saved[k]) out[k] = photo(saved[k]);
  out.families = arr(saved.families, d.families).map((f, i) => ({ ...d.families[i], ...f }));
  out.events = arr(saved.events, d.events).map((e) => ({ side: 'all', kind: 'le', name: '', start: out.at, end: '', place: '', address: '', mapUrl: '', ...e }));
  out.gifts = arr(saved.gifts, d.gifts).map((g, i) => ({ side: d.gifts[i]?.side || 'trai', who: '', bank: '', bankId: '', account: '', owner: '', ...g }));
  if ('album' in saved) out.album = arr(saved.album, []).map((p) => ({ ...photo(p), big: !!p?.big })).filter((p) => p.src);
  return out;
}

// ---------- Ngày giờ ----------
const DOW = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const pad = (n) => String(n).padStart(2, '0');
// "2026-12-20T11:00" → { Y, M, D, t, dow }
export function parts(s) {
  const [d, t = '00:00'] = String(s || '').slice(0, 16).split('T');
  const [Y, M, D] = d.split('-').map(Number);
  return { Y, M, D, t, dow: DOW[new Date(Date.UTC(Y, M - 1, D)).getUTCDay()] };
}
export const vnDate = (s) => new Date(`${String(s).slice(0, 16)}:00+07:00`);
export const coupleOf = (s) => `${s.couple.groom} & ${s.couple.bride}`;
export const dateOf = (s) => { const p = parts(s.at); return `${pad(p.D)}.${pad(p.M)}.${p.Y}`; };
export const dateLongOf = (s) => { const p = parts(s.at); return `${p.dow}, ngày ${p.D} tháng ${p.M} năm ${p.Y}`; };

// ---------- Đọc cấu hình ----------
// Bản xem thử của trang quản trị (bấm "Xem thử" trước khi lưu) – chỉ dùng khi link có ?draft
const DRAFT_KEY = 'wedding-site-draft';
export const saveDraft = (s) => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(s)); return true; } catch { return false; } };

// Thiệp gọi trước khi dựng: lấy bản mới nhất (tối đa 3 giây), lỗi mạng thì dùng bản đã lưu trên máy lần trước
export async function loadSite() {
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  if (new URLSearchParams(location.search).has('draft')) {
    const d = read(DRAFT_KEY);
    if (d) { try { return mergeSite(d); } catch { /* bản xem thử lỗi → đọc bản thật */ } }
  }
  let saved = null;
  try {
    const r = await fetch(rest(SITE_PATH), { signal: AbortSignal.timeout?.(3000), cache: 'no-store' });
    if (r.ok) {
      saved = await r.json();
      try { localStorage.setItem('wedding-site', JSON.stringify(saved)); } catch { /* bỏ qua */ }
    } else saved = read('wedding-site');
  } catch { saved = read('wedding-site'); }
  // Nội dung đã lưu bị lạ không gộp được → dùng nội dung mặc định, không để thiệp trắng
  try { return mergeSite(saved); } catch (e) { console.error('[thiệp] nội dung đã lưu lỗi:', e); return mergeSite(null); }
}

// ---------- Ảnh ----------
// kind 't' = ảnh nhỏ (lưới album, danh sách), 'f' = ảnh lớn (bìa, ảnh tràn màn hình)
const builtinThumb = (src) => BUILTIN.find((p) => p.src === src)?.thumb || src;
const mediaCache = new Map();
export function mediaUrl(src, kind = 'f') {
  if (!src || typeof src !== 'string') return Promise.resolve('');
  if (!src.startsWith('fb:')) return Promise.resolve(kind === 't' ? builtinThumb(src) : src);
  const key = `${src}|${kind}`;
  // Chạy thử trên máy (?mock): ảnh nằm trong dữ liệu giả ở localStorage
  if (import.meta.env.DEV && location.search.includes('mock')) {
    try { return Promise.resolve(JSON.parse(localStorage.getItem('wedding-mock-db')).wedding.media[src.slice(3)][kind] || ''); } catch { return Promise.resolve(''); }
  }
  if (!mediaCache.has(key)) {
    mediaCache.set(key, fetch(rest(`${MEDIA_PATH}/${src.slice(3)}/${kind}`))
      .then((r) => (r.ok ? r.json() : '')).then((v) => (typeof v === 'string' ? v : '')).catch(() => ''));
  }
  return mediaCache.get(key);
}
// Ảnh vừa tải lên: nhớ luôn, khỏi tải lại
export const rememberMedia = (src, kind, url) => mediaCache.set(`${src}|${kind}`, Promise.resolve(url));
// Ảnh có sẵn thì biết đường dẫn ngay (không phải chờ)
export const directUrl = (src, kind = 'f') => (typeof src === 'string' && src && !src.startsWith('fb:') ? (kind === 't' ? builtinThumb(src) : src) : '');

// Kiểu CSS cho điểm lấy nét + độ phóng (dùng "scale" riêng để không đè hiệu ứng transform có sẵn)
export function posStyle(p) {
  const x = +(p?.x ?? 50);
  const y = +(p?.y ?? 50);
  const z = Math.max(1, +(p?.z ?? 1));
  return { objectPosition: `${x}% ${y}%`, ...(z > 1 ? { scale: String(z), transformOrigin: `${x}% ${y}%` } : {}) };
}

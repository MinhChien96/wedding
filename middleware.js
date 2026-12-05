// Vercel Routing Middleware: khi gửi link thiệp riêng (?g=<id> hoặc ?to=<tên>) qua Zalo, Messenger, Facebook…
// ô xem trước sẽ ghi đúng tên khách ("💌 Thân mời Anh Tuấn – Thiệp cưới Chiến & Xim").
// Các ứng dụng này không chạy JavaScript nên phải sửa thẳng thẻ <meta> trong HTML trả về.
// Tên cặp đôi, giờ và nơi tổ chức lấy theo bản đã sửa ở trang quản trị (wedding/site), lỗi thì dùng bản mặc định.
// Có lỗi gì (mạng, không tìm thấy khách…) thì để nguyên trang gốc.
import { ROOT, rest } from './src/fbconfig.js';
import { bothParties, guestFull, inviteVerb, isElder, isGuestId, partyOf, publicRecord } from './src/guests.js';
import { WEDDING } from './src/config.js';
// Không import src/site.js: file đó kéo theo album.json và import.meta.env (chỉ có khi build bằng Vite)
// làm middleware trên Vercel lỗi 500 toàn trang. Ở đây chỉ cần tên cặp đôi, ngày cưới và lễ tiệc.

const SITE_PATH = `${ROOT}/site`;
const list = (v) => (Array.isArray(v) ? v.filter(Boolean) : v && typeof v === 'object' ? Object.values(v) : null);
// Bản đã sửa ở trang quản trị (wedding/site) gộp lên bản mặc định trong src/config.js
export function siteOf(saved) {
  const s = saved && typeof saved === 'object' ? saved : {};
  return {
    couple: { groom: WEDDING.groom, bride: WEDDING.bride, ...(s.couple || {}) },
    at: typeof s.at === 'string' ? s.at : WEDDING.at,
    events: list(s.events) || WEDDING.events,
  };
}
const pad = (n) => String(n).padStart(2, '0');
const coupleOf = (site) => `${site.couple.groom} & ${site.couple.bride}`;
const dateOf = (site) => { const [Y, M, D] = String(site.at).slice(0, 10).split('-'); return `${D}.${M}.${Y}`; };

export const config = { matcher: '/' };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const setMeta = (html, attr, name, value) => html.replace(
  new RegExp(`(<meta ${attr}="${name}" content=")[^"]*(")`), `$1${esc(value)}$2`,
);

async function getJson(path, fetchImpl) {
  try {
    const r = await fetchImpl(rest(path), { signal: AbortSignal.timeout(1500) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

export async function guestFromUrl(url, fetchImpl = fetch) {
  const gid = (url.searchParams.get('g') || '').toLowerCase();
  if (isGuestId(gid)) {
    const d = await getJson(`${ROOT}/guests/${gid}`, fetchImpl);
    return d?.n ? publicRecord(d) : null;
  }
  const to = (url.searchParams.get('to') || '').trim();
  return to ? { n: to.slice(0, 40) } : null;
}

// "11:00 Chủ nhật 20.12.2026 tại Nhà văn hóa …" theo tiệc của bên mời khách; không rõ bên thì không ghi giờ / nơi
export function partyText(site, side) {
  const p = partyOf(site.events, side);
  if (!p) return '';
  return `${p.time} ${p.dow} ${pad(p.D)}.${pad(p.M)}.${p.Y}${p.place ? ` tại ${p.place}` : ''}`;
}

export function personalize(html, g, pageUrl = '', site = siteOf(null)) {
  const couple = coupleOf(site);
  const verb = inviteVerb(g);
  const name = guestFull(g);
  const title = `💌 ${verb} ${name} · Thiệp mời cưới ${couple}`;
  const when = partyText(site, g.s);
  const desc = `${couple} ${isElder(g) ? 'trân trọng kính mời' : 'thân mời'} ${name} tới dự tiệc cưới ${when || `ngày ${bothParties(site.events)?.days || dateOf(site)}`}. Bấm để mở thiệp mời${isElder(g) ? '' : ' dành riêng cho bạn'} 💍`;
  let out = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  out = setMeta(out, 'name', 'description', desc);
  out = setMeta(out, 'property', 'og:title', title);
  out = setMeta(out, 'property', 'og:description', desc);
  out = setMeta(out, 'name', 'twitter:title', title);
  out = setMeta(out, 'name', 'twitter:description', desc);
  // Facebook / Messenger lấy lại thông tin theo og:url → phải là đúng link riêng, không phải trang chung
  if (pageUrl) out = setMeta(out, 'property', 'og:url', pageUrl);
  return out;
}

export default async function middleware(request) {
  const url = new URL(request.url);
  if (!url.searchParams.has('g') && !url.searchParams.has('to')) return undefined;
  const [g, saved] = await Promise.all([guestFromUrl(url), getJson(SITE_PATH, fetch)]);
  if (!g?.n) return undefined;
  try {
    const page = await fetch(new URL('/index.html', url));
    if (!page.ok) return undefined;
    return new Response(personalize(await page.text(), g, url.href, siteOf(saved)), {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-cache' },
    });
  } catch {
    return undefined;
  }
}

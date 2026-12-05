// Vercel Routing Middleware: khi gửi link thiệp riêng (?g=<id> hoặc ?to=<tên>) qua Zalo, Messenger, Facebook…
// ô xem trước sẽ ghi đúng tên khách ("💌 Thân mời Anh Tuấn – Thiệp cưới Chiến & Xim").
// Các ứng dụng này không chạy JavaScript nên phải sửa thẳng thẻ <meta> trong HTML trả về.
// Có lỗi gì (mạng, không tìm thấy khách…) thì để nguyên trang gốc.
import { WEDDING, INVITE } from './src/config.js';
import { ROOT, rest } from './src/fbconfig.js';
import { guestFull, inviteVerb, isElder, isGuestId, publicRecord } from './src/guests.js';

export const config = { matcher: '/' };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const setMeta = (html, attr, name, value) => html.replace(
  new RegExp(`(<meta ${attr}="${name}" content=")[^"]*(")`), `$1${esc(value)}$2`,
);

export async function guestFromUrl(url, fetchImpl = fetch) {
  const gid = (url.searchParams.get('g') || '').toLowerCase();
  if (isGuestId(gid)) {
    try {
      const r = await fetchImpl(rest(`${ROOT}/guests/${gid}`), { signal: AbortSignal.timeout(1500) });
      const d = r.ok ? await r.json() : null;
      if (d?.n) return publicRecord(d);
    } catch { /* để trang gốc */ }
    return null;
  }
  const to = (url.searchParams.get('to') || '').trim();
  return to ? { n: to.slice(0, 40) } : null;
}

const DOW = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
// "17:30 Chủ nhật 20.12.2026 tại Vườn tiệc …" theo tiệc của bên mời khách; không rõ bên thì không ghi giờ / nơi
export function partyText(side) {
  const ev = side && (INVITE.events || []).find((e) => e.kind === 'tiec' && e.side === side);
  if (!ev?.start) return '';
  const [d, t = ''] = ev.start.split('T');
  const [Y, M, D] = d.split('-').map(Number);
  const dow = DOW[new Date(Date.UTC(Y, M - 1, D)).getUTCDay()];
  const pad = (n) => String(n).padStart(2, '0');
  return `${t.slice(0, 5)} ${dow} ${pad(D)}.${pad(M)}.${Y}${ev.place ? ` tại ${ev.place}` : ''}`;
}

export function personalize(html, g, pageUrl = '') {
  const couple = `${WEDDING.groom} & ${WEDDING.bride}`;
  const verb = inviteVerb(g);
  const name = guestFull(g);
  const title = `💌 ${verb} ${name} · Thiệp mời cưới ${couple}`;
  const when = partyText(g.s);
  const desc = `${couple} ${isElder(g) ? 'trân trọng kính mời' : 'thân mời'} ${name} tới dự tiệc cưới ${when || `ngày ${WEDDING.date}`}. Bấm để mở thiệp mời${isElder(g) ? '' : ' dành riêng cho bạn'} 💍`;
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
  const g = await guestFromUrl(url);
  if (!g?.n) return undefined;
  try {
    const page = await fetch(new URL('/index.html', url));
    if (!page.ok) return undefined;
    return new Response(personalize(await page.text(), g, url.href), {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-cache' },
    });
  } catch {
    return undefined;
  }
}

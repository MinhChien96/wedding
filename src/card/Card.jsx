// Thiệp cưới online (một cột kiểu điện thoại, máy tính hiển thị giống hệt và căn giữa).
// Link riêng từng khách: ?g=<id> (tạo ở trang quản trị ?admin) · link cũ ?to=<tên>&side=trai|gai vẫn dùng được.
import { useEffect, useMemo, useRef, useState } from 'react';
import { lunarText } from '../lunar.js';
import { coupleOf, dateOf, dateLongOf, pad, parts, variantsOf, vnDate } from '../site.js';
import { params, reduceMotion, SIDES, store, addToCalendar, dirUrl, burst, createMusic } from './lib.js';
import { useReveal } from './reveal.js';
import Photo, { useMedia } from './Photo.jsx';
import Album from './Album.jsx';
import Rsvp from './Rsvp.jsx';
import Gift from './Gift.jsx';
import { Boundary, Safe } from '../safe.jsx';

const dl = (s) => ({ '--d': `${+s.toFixed(2)}s` });
const lunarOf = (p) => lunarText(p.Y, p.M, p.D);
// "Ông Nguyễn Văn Chính" → chữ "Ông" nhỏ phía trên, họ tên giữ trên một dòng
function Parent({ v }) {
  const m = String(v || '').match(/^(Ông|Bà|Cụ)\s+(.+)$/);
  return m ? <p><i>{m[1]}</i>{m[2]}</p> : <p>{v}</p>;
}
// Địa chỉ: viết hoa chữ đầu mỗi phần ("xã Thuận An" → "Xã Thuận An")
const addr = (a) => String(a || '').split(',').map((x) => x.trim().replace(/^\p{Ll}/u, (c) => c.toUpperCase())).filter(Boolean).join(', ');
const Orn = () => <div className="cd-orn" aria-hidden="true">♥</div>;

export default function Card({ site, guest }) {
  const S = site;
  const T = S.texts;
  const couple = coupleOf(S);
  const rootRef = useRef(null);
  const scrollerRef = useRef(null);
  const [opened, setOpened] = useState(params.has('noenv'));
  const [envState, setEnvState] = useState(params.has('noenv') ? 'gone' : 'closed');
  const [musicOn, setMusicOn] = useState(false);
  const [showUp, setShowUp] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftSide, setGiftSide] = useState('');
  const [rsvpSide, setRsvpSide] = useState({ side: guest.side, n: 0 });
  const [rsvpOpen, setRsvpOpen] = useState(false);
  const music = useMemo(() => createMusic(S.music.youtube, 100, setMusicOn, S.music.file), [S.music.youtube, S.music.file]);
  const musicTouched = useRef(false);

  // Khách nhà gái: nhà gái đứng trước
  const order = guest.side === 'gai' ? [1, 0] : [0, 1];
  const families = order.map((i) => S.families[i]).filter(Boolean);
  const people = [
    { name: S.couple.groomFull || S.couple.groom, short: S.couple.groom, role: 'Chú rể', child: S.families[0]?.child },
    { name: S.couple.brideFull || S.couple.bride, short: S.couple.bride, role: 'Cô dâu', child: S.families[1]?.child },
  ];
  const names = order.map((i) => people[i]);
  const events = S.events.filter((e) => e.start && (!guest.side || e.side === 'all' || e.side === guest.side));
  // Tiệc hai nhà khác giờ, khác nơi: link của khách một bên → chỉ tiệc bên đó, bìa và đếm ngược theo tiệc đó;
  // link chung → lời mời ghi đủ tiệc của cả hai nhà, bìa và đếm ngược theo ngày cưới chính
  const tiecs = events.filter((e) => e.kind === 'tiec');
  const mainEv = (guest.side && tiecs.find((e) => e.side === guest.side)) || null;
  const myTiecs = mainEv ? [mainEv] : tiecs;
  const main = parts(mainEv?.start || S.at);
  const mainAt = vnDate(mainEv?.start || S.at);
  const gifts = S.gifts.filter((g) => g.account).sort((a, b) => (b.side === guest.side) - (a.side === guest.side));
  const guestName = guest.to ? guest.full : 'Quý khách';
  const dateDots = `${pad(main.D)} . ${pad(main.M)} . ${main.Y}`;
  const show = S.show;
  // Nền ảnh cưới mờ phía sau cột thiệp – chỉ màn hình rộng hơn cột thiệp mới thấy (điện thoại thì không tải),
  // ảnh đã làm mờ nên dùng cỡ nhỏ nhất
  const wide = useMemo(() => matchMedia('(min-width: 460px)').matches, []);
  const coverV = variantsOf(S.cover.src);
  const coverSmall = useMedia(wide && !coverV ? S.cover.src : '', 't');
  const bgUrl = wide ? (coverV ? coverV.smallest : coverSmall) : '';

  useReveal(rootRef, scrollerRef);
  useEffect(() => { document.getElementById('card')?.style.setProperty('--bg', bgUrl ? `url("${bgUrl}")` : 'none'); }, [bgUrl]);
  useEffect(() => { document.title = guest.to ? `💌 ${guest.greet} ${guest.full} – Thiệp cưới ${couple}` : `${couple} · Thiệp mời cưới ${dateOf(S)}`; }, [guest, couple, S]);
  useEffect(() => { const t = setTimeout(() => music.load(), 600); return () => clearTimeout(t); }, [music]);

  // Cuộn trong khung thiệp
  const goTo = (id) => {
    const el = document.getElementById(id);
    if (el) scrollerRef.current.scrollTo({ top: el.offsetTop - 8, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  };
  const toggleMusic = () => { musicTouched.current = true; music.set(!music.on); };

  // Bì thư: chạm để mở (cũng là cử chỉ người dùng để trình duyệt cho phát nhạc)
  const openEnvelope = () => {
    if (envState !== 'closed') return;
    setEnvState('open');
    music.set(true);
    navigator.vibrate?.(25);
    const t = reduceMotion.matches ? 0 : 1;
    setTimeout(() => { setEnvState('done'); setOpened(true); burst(rootRef.current, ['🌸', '💮', '✨', '💗']); }, 1750 * t);
    setTimeout(() => setEnvState('gone'), 2600 * t + 50);
  };

  // Nút lên đầu trang + ảnh "Save the Date" trôi chậm hơn trang
  const stdRef = useRef(null);
  useEffect(() => {
    const sc = scrollerRef.current;
    let ticking = false;
    const update = () => {
      ticking = false;
      const h = sc.clientHeight;
      setShowUp(sc.scrollTop > h * 1.2);
      const img = stdRef.current;
      const dr = img?.parentElement.getBoundingClientRect();
      if (dr && !reduceMotion.matches && dr.bottom > 0 && dr.top < h) img.style.transform = `translate3d(0, ${((dr.top + dr.height / 2 - h / 2) * -0.1).toFixed(1)}px, 0)`;
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    sc.addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    update();
    return () => { sc.removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); };
  }, []);

  // Chạm vào chỗ trống: nảy trái tim nhỏ; bấm nút: gợn sóng
  const onClick = (e) => {
    if (reduceMotion.matches || !e.target.closest('.cd') || e.target.closest('button, a, input, textarea, select, label, .cd-env')) return;
    const h = document.createElement('i');
    h.className = 'cd-tap';
    h.textContent = '❤';
    h.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;--r:${Math.round((Math.random() - 0.5) * 50)}deg`;
    rootRef.current.append(h);
    setTimeout(() => h.remove(), 1000);
  };
  const onPointerDown = (e) => {
    const b = e.target.closest('.cd-btn');
    if (!b || reduceMotion.matches) return;
    const r = b.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span');
    s.className = 'cd-ripple';
    s.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.append(s);
    setTimeout(() => s.remove(), 700);
  };

  // Xác nhận tham dự mở dạng khung nổi ngay tại chỗ (không cuộn trang đi nơi khác)
  const askRsvp = (side) => { if (side && side !== 'all') setRsvpSide((v) => ({ side, n: v.n + 1 })); setRsvpOpen(true); };
  // Mở hộp mừng cưới dạng khung nổi; bấm từ tiệc của bên nào thì chỉ hiện tài khoản bên đó
  const askGift = (side) => { setGiftSide(side === 'all' ? '' : side); setGiftOpen(true); burst(rootRef.current, ['🎁', '✨', '💝', '🎉']); };
  const share = async () => {
    const url = location.origin + location.pathname;
    const text = `Thiệp cưới ${couple} – ${dateLongOf(S)} 💍`;
    try {
      if (navigator.share) { await navigator.share({ title: couple, text, url }); return; }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      document.getElementById('cdShare').textContent = '📋 Đã copy link thiệp';
    } catch { /* người dùng huỷ */ }
  };

  const fill = (t) => String(t || '').replace(/\{khach\}/g, guestName);
  const Head = ({ t }) => <header className="cd-head" data-a="up"><h2>{t}</h2></header>;

  return (
    <div ref={rootRef} className={`cd-root${opened ? ' go' : ''}`} onClick={onClick} onPointerDown={onPointerDown}>
      <div className="cd-frame">
        <main className="cd" id="cdScroll" ref={scrollerRef}>
          <Safe><Cover S={S} names={names} main={main} mainEv={mainEv} guest={guest} dateDots={dateDots} T={T} running={opened}
            onHint={() => { if (!musicTouched.current) music.set(true); goTo('cdInvite'); }} /></Safe>

          <Safe><section className="cd-sec cd-invite" id="cdInvite">
            <div className="cd-hy" data-a="stamp">囍</div>
            <div className="cd-families">
              {families.map((f, i) => (
                <div className="cd-fam" data-a="up" style={dl(0.1 + i * 0.12)} key={f.side || i}>
                  <h4>{f.title}</h4><Parent v={f.father} /><Parent v={f.mother} /><small>{addr(f.address)}</small>
                </div>
              ))}
            </div>
            <p className="cd-lead" data-a="up">{T.lead}</p>
            <div className="cd-couple">
              <div><p className="script" data-a="write">{names[0].name}</p>{names[0].child && <small data-a="up" style={dl(0.4)}>{names[0].child}</small>}</div>
              <span className="amp script" data-a="zoom" style={dl(0.5)}>&</span>
              <div><p className="script" data-a="write" style={dl(0.6)}>{names[1].name}</p>{names[1].child && <small data-a="up" style={dl(1)}>{names[1].child}</small>}</div>
            </div>
            <Orn />
            <p className="cd-label" data-a="up">Trân trọng kính mời</p>
            <p className="cd-guest script" data-a="write">{guestName}</p>
            <p className="cd-text" data-a="up">{T.invite}</p>
            {myTiecs.map((ev, i) => (
              <div key={i}>
                {i > 0 && <Orn />}
                <PartyBlock ev={ev} titled={!mainEv} onRsvp={askRsvp} onCal={() => addToCalendar(ev, couple)} />
              </div>
            ))}
            <p className="cd-honor" data-a="up">{fill(T.honor)}</p>
            {guest.msg && (
              <div className="cd-pnote" data-a="up">
                <span className="cd-pnote-k">✉️ Lời nhắn riêng cho {guest.to}</span>
                <p>{guest.msg}</p>
                <b>{couple}</b>
              </div>
            )}
          </section></Safe>

          <Safe>{show.std && S.saveDate.src && <SaveDate S={S} main={main} events={events} imgRef={stdRef} />}</Safe>

          <Safe>{show.count && (
            <section className="cd-sec cd-count-sec" id="cdCount">
              <p className="cd-label" data-a="up">Đếm ngược tới ngày vui</p>
              <Countdown at={mainAt} />
              <p className="cd-count-date" data-a="up">{mainEv ? mainEv.name : 'Ngày cưới'} · {main.dow}, {pad(main.D)}.{pad(main.M)}.{main.Y}</p>
            </section>
          )}</Safe>

          <Safe>{show.events && (
            <section className="cd-sec" id="cdEvents">
              <Head t="Lịch trình ngày cưới" />
              <div className="cd-evs">
                {events.map((ev, i) => {
                  const p = parts(ev.start);
                  return (
                    <article className={`cd-ev${ev === mainEv ? ' main' : ''}`} data-a="up" key={i}>
                      <div className="ev-time"><b>{p.t}</b><small>{p.dow}<br />{pad(p.D)}.{pad(p.M)}.{p.Y}</small></div>
                      <div className="ev-info">
                        <h3>{ev.name}</h3>
                        {ev.side !== 'all' && !/nhà (trai|gái)/i.test(ev.name) && <span className="ev-tag">{SIDES[ev.side] || ''}</span>}
                        <p className="cd-lunar">({lunarOf(p)})</p>
                        <p className="ev-place">📍 <b>{ev.place}</b>{ev.address && <><br /><span>{addr(ev.address)}</span></>}</p>
                      </div>
                      {ev.kind === 'tiec' && (
                        <div className="ev-cta">
                          {show.rsvp && <button className="cd-btn primary" onClick={() => askRsvp(ev.side)}>Xác nhận tham dự</button>}
                          {show.gift && gifts.length > 0 && <button className="cd-btn" onClick={() => askGift(ev.side)}>🎁 Mừng cưới</button>}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}</Safe>

          <Safe>{show.album && S.album.length > 0 && (
            <section className="cd-sec" id="cdAlbum">
              <Head t="Album hình cưới" />
              <Album album={S.album} verse={S.verse} />
            </section>
          )}</Safe>

          <Safe>{show.rsvp && (
            <section className="cd-sec" id="cdRsvp">
              <Head t="Xác nhận tham dự" />
              <p className="cd-note" data-a="up">{T.rsvp}</p>
              <RsvpCta onOpen={() => askRsvp('')} />
            </section>
          )}</Safe>

          <Safe>{show.gift && gifts.length > 0 && (
            <section className="cd-sec" id="cdGift">
              <Head t="Hộp mừng cưới" />
              <p className="cd-note" data-a="up">{T.gift}</p>
              <div data-a="up"><button className="cd-btn primary cd-gift-btn" onClick={() => askGift('')}><span>🎁</span> Mở hộp mừng cưới</button></div>
            </section>
          )}</Safe>

          <Safe><footer className="cd-foot">
            {S.thanks.src && <div className="cd-foot-photo" data-a="zoom"><Photo p={S.thanks} loading="lazy" alt={`Ảnh cưới ${couple}`} /></div>}
            <p className="cd-foot-k" data-a="up">{T.thanksK}</p>
            <p className="script" data-a="write">{T.thanks}</p>
            <p data-a="up">{names[0].name} & {names[1].name} · {dateOf(S)}</p>
            <button className="cd-btn" id="cdShare" data-a="up" onClick={share}>📤 Gửi thiệp cho bạn bè</button>
          </footer></Safe>
        </main>

        <button className={`cd-fab cd-music${musicOn ? ' on' : ''}`} aria-label="Bật/tắt nhạc" onClick={toggleMusic}>
          <span className="ic">🎵</span><span className="cd-eq"><i /><i /><i /><i /></span>
        </button>
        <button className={`cd-fab cd-up${showUp ? ' show' : ''}`} aria-label="Lên đầu trang"
          onClick={() => scrollerRef.current.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' })}>↑</button>
        <Safe>{rsvpOpen && (
          <Sheet title="Xác nhận tham dự" note={T.rsvp} onClose={() => setRsvpOpen(false)}>
            <Rsvp guest={guest} side={rsvpSide} host={rootRef} onClose={() => setRsvpOpen(false)} />
          </Sheet>
        )}</Safe>
        <Safe>{giftOpen && (
          <Sheet title="Hộp mừng cưới" note={T.gift} onClose={() => setGiftOpen(false)}>
            <Gift gifts={gifts} side={giftSide} couple={couple} />
          </Sheet>
        )}</Safe>
        <Safe>{S.music.title && music.song && <NowPlaying on={musicOn} title={S.music.title} />}</Safe>
        {/* Bì thư lỗi → bỏ qua bì thư, mở thẳng thiệp */}
        <Boundary onError={() => { setEnvState('gone'); setOpened(true); }}>{envState !== 'gone' && <Envelope state={envState} guest={guest} names={names} dateDots={dateDots} T={T} onOpen={openEnvelope} />}</Boundary>
      </div>
    </div>
  );
}

// Nút mở khung xác nhận; đã xác nhận rồi thì hiện tóm tắt
function RsvpCta({ onOpen }) {
  const mine = store.get('wedding-rsvp');
  return (
    <div data-a="up">
      {mine && <p className="cd-rsvp-sum">{mine.go ? `🥳 ${mine.name} sẽ tham dự cùng ${mine.n} người` : `💐 ${mine.name} không thể tham dự`}</p>}
      <button className="cd-btn primary cd-rsvp-btn" onClick={onOpen}>{mine ? '✏️ Xem / sửa xác nhận' : '💌 Xác nhận tham dự'}</button>
    </div>
  );
}

// Khung nổi trượt lên từ dưới (đóng bằng ✕, chạm nền tối hoặc phím Esc)
function Sheet({ title, note, onClose, children }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="cd-modal" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="cd-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <button className="cd-sheet-x" aria-label="Đóng" onClick={onClose}>✕</button>
        <h2 className="cd-sheet-t">{title}</h2>
        {note && <p className="cd-note">{note}</p>}
        {children}
      </div>
    </div>
  );
}

// ---------- Bìa: tên, ảnh trong khung vòm (đổi dần qua các ảnh cưới), ngày ----------
const KB = ['kb-in', 'kb-left', 'kb-right', 'kb-up'];
function Cover({ S, names, main, mainEv, guest, dateDots, T, running, onHint }) {
  const list = useMemo(() => [S.cover, ...S.album.slice(0, 6)].filter((p) => p?.src), [S]);
  const [slides, setSlides] = useState(() => [{ key: 0, p: S.cover, anim: '' }]);
  const visible = useRef(true);
  const boxRef = useRef(null);
  useEffect(() => {
    const io = new IntersectionObserver(([en]) => { visible.current = en.isIntersecting; }, { threshold: 0.2 });
    io.observe(boxRef.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!running || reduceMotion.matches || list.length < 2) return undefined;
    let k = 0;
    const t = setInterval(() => {
      if (!visible.current || document.hidden) return;
      k = (k + 1) % list.length;
      const key = Date.now();
      setSlides((s) => [...s.slice(-1), { key, p: list[k], anim: KB[k % KB.length] }]);
    }, 6500);
    return () => clearInterval(t);
  }, [running, list]);
  return (
    <section className="cd-cover" id="cdTop">
      <p className="cv-k" style={{ '--k': 0 }}>{T.kicker}</p>
      <h1 className="cv-names script" style={{ '--k': 1 }}>{names[0].short}<i>&</i>{names[1].short}</h1>
      <div className="cv-photo" style={{ '--k': 2 }} ref={boxRef}>
        {slides.map((s) => <Slide key={s.key} p={s.p} anim={s.anim} />)}
      </div>
      <p className="cv-date" style={{ '--k': 3 }}>{dateDots}</p>
      <p className="cv-day" style={{ '--k': 4 }}>{main.dow}{mainEv ? ` · ${main.t}` : ''}</p>
      {guest.to && <p className="cv-to" style={{ '--k': 5 }}>{guest.greet} <b>{guest.full}</b></p>}
      <button className="cd-scroll-hint" aria-label="Xem thiệp" style={{ '--k': 6 }} onClick={onHint}><i /></button>
    </section>
  );
}
function Slide({ p, anim }) {
  const url = useMedia(p.src, 'f');
  const [on, setOn] = useState(!anim);
  const ready = () => { if (!on) requestAnimationFrame(() => requestAnimationFrame(() => setOn(true))); };
  if (!url) return null;
  // Bỏ qua ảnh trống tạm (lúc chưa đo khung) – chỉ hiện slide khi ảnh thật đã tải xong
  const onLoad = (e) => { if (!String(e.currentTarget.currentSrc || e.currentTarget.src).startsWith('data:image/gif')) ready(); };
  // zoom 1.15: hiệu ứng phóng chậm ở bìa → chọn ảnh đủ nét cả lúc phóng to nhất
  return <Photo p={p} zoom={1.15} className={`cd-slide${on ? ' on' : ''}`} style={anim ? { animationName: anim } : undefined}
    fetchpriority={anim ? undefined : 'high'} onLoad={onLoad} />;
}

// ---------- Tiệc trong lời mời: (tên tiệc khi ghi cả hai nhà) · giờ ngày · âm lịch · nơi tổ chức · nút ----------
function PartyBlock({ ev, titled, onRsvp, onCal }) {
  const p = parts(ev.start);
  return (
    <div className="cd-pblk">
      {titled && <h3 className="cd-pt" data-a="up">{ev.name}</h3>}
      <p className="cd-label" data-a="up">Vào lúc</p>
      <div data-a="up">
        <div className="cd-when">
          <span className="w-side">{p.t.replace(':', ' giờ ')}</span>
          <span className="w-mid"><small>{p.dow}</small><b>{pad(p.D)}</b><small>Tháng {p.M}</small></span>
          <span className="w-side">Năm {p.Y}</span>
        </div>
      </div>
      <p className="cd-lunar" data-a="up">({lunarOf(p)})</p>
      <p className="cd-place" data-a="up">Tại {ev.place}</p>
      {ev.address && <p className="cd-addr" data-a="up">{addr(ev.address)}</p>}
      <div className="cd-actions" data-a="up">
        <a className="cd-btn" target="_blank" rel="noopener noreferrer" href={dirUrl(ev)}>🧭 Chỉ đường</a>
        <button className="cd-btn primary" onClick={() => onRsvp(ev.side)}>Xác nhận tham dự</button>
      </div>
      <button className="cd-calbtn" data-a="up" onClick={onCal}>📅 Lưu vào lịch điện thoại</button>
    </div>
  );
}

// ---------- Save the Date: ảnh tràn màn hình + lịch tháng có tim ở các ngày cưới ----------
function SaveDate({ S, main, events, imgRef }) {
  const { Y, M } = main;
  const days = new Set(events.map((e) => parts(e.start)).filter((p) => p.Y === Y && p.M === M).map((p) => p.D));
  days.add(main.D);
  const first = (new Date(Date.UTC(Y, M - 1, 1)).getUTCDay() + 6) % 7; // thứ Hai = 0
  const total = new Date(Date.UTC(Y, M, 0)).getUTCDate();
  const big = [...days].sort((a, b) => a - b).map(pad).join(', ');
  return (
    <section className="cd-std" id="cdStd">
      <Photo p={S.saveDate} className="cd-std-img" ref={imgRef} loading="lazy" />
      <div className="cd-std-in">
        <p className="cd-std-k script" data-a="write">Save the Date</p>
        <div className="cd-std-row">
          <div className="cd-std-big" data-a="left"><b>{big}</b><span>{pad(M)}</span><span>{Y}</span></div>
          <div className="cd-cal" data-a="right" style={dl(0.15)}>
            <div className="cd-cal-head"><b>Tháng {M}</b><span>{Y}</span></div>
            <div className="cd-cal-grid">
              {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => <em key={d}>{d}</em>)}
              {Array.from({ length: first }, (_, i) => <i key={`e${i}`} />)}
              {Array.from({ length: total }, (_, i) => {
                const d = i + 1;
                const on = days.has(d);
                return (
                  <i key={d} className={`${on ? 'on' : ''}${(first + i) % 7 === 6 ? ' sun' : ''}`}>
                    {on && <svg viewBox="0 0 32 30" aria-hidden="true"><path d="M16 29S2 20.3 2 10.2C2 5.6 5.6 2 10 2c2.6 0 4.8 1.3 6 3.3C17.2 3.3 19.4 2 22 2c4.4 0 8 3.6 8 8.2C30 20.3 16 29 16 29z" /></svg>}
                    <span>{d}</span>
                  </i>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------- Đếm ngược ----------
function Countdown({ at }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let t;
    const tick = () => { setNow(Date.now()); t = setTimeout(tick, 1000 - (Date.now() % 1000)); };
    tick();
    return () => clearTimeout(t);
  }, []);
  let s = Math.floor((at.getTime() - now) / 1000);
  if (s <= 0) {
    return <div className="cd-count" data-a="up"><p className="cd-today">{s > -86400 ? '💒 Hôm nay là ngày vui của chúng mình!' : '💕 Cảm ơn bạn đã cùng chung vui!'}</p></div>;
  }
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  return (
    <div className="cd-count" data-a="up">
      {[[d, 'Ngày'], [h, 'Giờ'], [m, 'Phút'], [s, 'Giây']].map(([v, l]) => (
        <div key={l}><b key={v} className="tick">{pad(v)}</b><span>{l}</span></div>
      ))}
    </div>
  );
}

function NowPlaying({ on, title }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!on) return undefined;
    setShown(true);
    const t = setTimeout(() => setShown(false), 3800);
    return () => clearTimeout(t);
  }, [on]);
  return <div className={`cd-np${shown ? ' show' : ''}`}>🎵 <b>{title}</b></div>;
}

// ---------- Bì thư mở đầu ----------
function Envelope({ state, guest, names, dateDots, T, onOpen }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return (
    <div id="cdEnv" className={`cd-env${state !== 'closed' ? ' open' : ''}${state === 'done' ? ' done' : ''}`} onClick={onOpen}>
      <div className="env-hearts" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i}>❤</i>)}</div>
      <div className="env-head">
        <p className="env-kicker">{T.kicker}</p>
        {guest.to ? (
          <>
            <p className="env-to">{guest.greet}</p>
            <p className="script env-name">{guest.to}</p>
            {guest.with && <p className="env-with">& {guest.with}</p>}
          </>
        ) : <p className="script env-name">Thiệp mời</p>}
      </div>
      <div className="env" ref={ref} role="button" tabIndex={0} aria-label="Mở thiệp"
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
        <div className="env-back" />
        <div className="env-letter"><small>Save the date</small><b className="script">{names[0].short} & {names[1].short}</b><span>{dateDots}</span></div>
        <div className="env-front" />
        <div className="env-flap" />
        <span className="env-seal">囍</span>
      </div>
      <p className="env-hint">Chạm vào thiệp để mở</p>
    </div>
  );
}

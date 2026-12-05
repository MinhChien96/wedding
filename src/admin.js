// Trang quản lý thiệp mời: ?admin=<khoá>. Đường dẫn có khoá chính là "mật khẩu" của sổ khách mời –
// mở trên máy khác cũng dùng đúng link đó. Chỉ tải khi mở trang quản lý nên không làm nặng thiệp.
import { WEDDING, INVITE } from './config.js';
import { ROOT } from './fbconfig.js';
import { TITLES, WITH, guestLabel, guestFull, inviteVerb, greeting, newGuestId, publicRecord, parseGuestLines, DEFAULT_TPL, fillTemplate, partyOf, bothParties } from './guests.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bỏ qua */ } },
};
const SIDES = { trai: 'Nhà trai', gai: 'Nhà gái' };
const couple = `${WEDDING.groom} & ${WEDDING.bride}`;
const fmt = (t) => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
// Khoá 20 ký tự ngẫu nhiên cho sổ khách mời
const newKey = () => [...crypto.getRandomValues(new Uint8Array(20))].map((x) => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('');

export async function renderAdmin(card) {
  const params = new URLSearchParams(location.search);
  let key = params.get('admin') || '';
  if (!/^[a-z0-9]{16,40}$/.test(key)) key = store.get('wedding-admin-key') || newKey();
  store.set('wedding-admin-key', key);
  if (params.get('admin') !== key) history.replaceState(null, '', `${location.pathname}?admin=${key}`);
  const base = location.origin + location.pathname;
  const adminUrl = `${base}?admin=${key}`;
  const linkOf = (id) => `${base}?g=${id}`;

  card.classList.add('admin');
  card.innerHTML = `<main class="cd ad">
    <header class="ad-head">
      <h1 class="script">${esc(couple)}</h1>
      <p class="cd-note">Sổ khách mời · mỗi khách một link thiệp riêng có tên của họ</p>
    </header>
    <div class="ad-key">
      <span>🔐 Link quản lý riêng của bạn – lưu lại để mở trên máy khác, <b>đừng gửi cho khách</b>:</span>
      <input readonly value="${esc(adminUrl)}" /><button class="cd-btn sm" id="adKeyCopy">📋 Copy</button>
    </div>
    <div class="cd-seg" id="adTabs" style="--n:3;--i:0"><button class="on" data-t="guests">💌 Khách mời</button><button data-t="rsvp">✅ Xác nhận</button><button data-t="wish">💬 Lời chúc</button></div>

    <section data-p="guests">
      <div class="ad-stats" id="gStats"></div>
      <form class="ad-add" id="gForm" autocomplete="off">
        <h3 id="gFormTitle">Thêm khách mời</h3>
        <div class="ad-add-grid">
          <label>Xưng hô<select id="gT"><option value="">(không)</option>${TITLES.map((t) => `<option>${t}</option>`).join('')}</select></label>
          <label class="wide">Tên khách *<input id="gN" required maxlength="60" placeholder="VD: Tuấn, bác Minh, Lan Anh" /></label>
          <label>Mời kèm<select id="gW">${Object.entries(WITH).map(([k, v]) => `<option value="${k}">${k ? `& ${v.toLowerCase()}` : v}</option>`).join('')}</select></label>
          <label>Khách của<select id="gS"><option value="">Cả hai bên</option><option value="trai">Nhà trai</option><option value="gai">Nhà gái</option></select></label>
          <label class="full">Lời nhắn riêng (tuỳ chọn – hiện trong thiệp của khách này)<input id="gM" maxlength="300" placeholder="VD: Nhất định phải đến nha, tụi mình để dành chỗ ngồi đẹp nhất cho cậu đó!" /></label>
        </div>
        <div class="ad-add-foot">
          <p class="ad-prev" id="gPrev"></p>
          <button type="button" class="cd-btn hidden" id="gCancel">Huỷ sửa</button>
          <button class="cd-btn primary" id="gSave">＋ Thêm khách</button>
        </div>
      </form>
      <details class="ad-more">
        <summary>📥 Nhập nhiều khách cùng lúc (dán từ Excel / Google Sheets)</summary>
        <p class="cd-note">Mỗi dòng một khách: <code>Xưng hô | Tên | Bên | Mời kèm | Lời nhắn</code>, hoặc copy nguyên các cột đó từ Excel. Bên: <code>trai</code> / <code>gai</code>. Mời kèm: <code>nt</code> (người thương), <code>gd</code> (gia đình), <code>bb</code> (bạn bè).</p>
        <textarea id="gBulk" rows="5" placeholder="Anh | Tuấn | trai | nt&#10;Chị | Hoa | gai&#10;Gia đình | bác Minh | trai&#10;Bạn | Lan Anh | gai | bb | Nhớ rủ cả nhóm lớp nha!"></textarea>
        <div class="ad-row"><button class="cd-btn" id="gImport">Nhập danh sách</button><span class="cd-note" id="gImportMsg"></span></div>
      </details>
      <details class="ad-more">
        <summary>✉️ Mẫu tin nhắn gửi kèm link</summary>
        <p class="cd-note">Các ô tự điền: <code>{loi_moi}</code> (Kính mời / Thân mời theo xưng hô), <code>{ten}</code>, <code>{cap_doi}</code>, <code>{ngay}</code>, <code>{dia_diem}</code>, <code>{link}</code>.</p>
        <textarea id="gTpl" rows="3"></textarea>
        <p class="cd-note" id="gTplPrev"></p>
      </details>
      <div class="ad-tools">
        <input id="gQ" placeholder="🔎 Tìm tên khách…" />
        <div class="ad-chips" id="gF">
          ${[['all', 'Tất cả'], ['unsent', 'Chưa gửi'], ['sent', 'Đã gửi'], ['seen', 'Đã xem'], ['unseen', 'Chưa xem'], ['yes', 'Sẽ đến'], ['no', 'Không đến'], ['trai', 'Nhà trai'], ['gai', 'Nhà gái']]
            .map(([k, v], i) => `<button class="${i ? '' : 'on'}" data-f="${k}">${v}</button>`).join('')}
        </div>
        <button class="cd-btn sm" id="gCsv">⬇️ Xuất Excel</button>
      </div>
      <div class="ad-glist" id="gList"><p class="cd-note">Đang tải sổ khách mời…</p></div>
    </section>

    <section data-p="rsvp" class="hidden"><div class="ad-stats" id="adStats"></div><button class="cd-btn" id="adCsv">⬇️ Tải file Excel (CSV)</button><div id="adRsvp" class="ad-table"></div></section>
    <section data-p="wish" class="hidden"><div id="adWish"></div></section>
  </main>
  <div class="ad-modal hidden" id="adModal"><div class="ad-modal-box" id="adModalBox"></div></div>
  <div class="ad-toast" id="adToast"></div>`;

  const toast = (t) => { const el = $('#adToast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2200); };
  const copy = async (text, ok = '📋 Đã copy') => { try { await navigator.clipboard.writeText(text); toast(ok); return true; } catch { prompt('Copy nội dung này:', text); return false; } };
  $('#adKeyCopy').onclick = () => copy(adminUrl, '🔐 Đã copy link quản lý');
  $('#adTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    $('#adTabs').querySelectorAll('button').forEach((x, i) => { x.classList.toggle('on', x === b); if (x === b) $('#adTabs').style.setProperty('--i', i); });
    card.querySelectorAll('[data-p]').forEach((p) => p.classList.toggle('hidden', p.dataset.p !== b.dataset.t));
  });

  const [{ getDb }, fb] = await Promise.all([import('./firebase.js'), import('firebase/database')]);
  const db = getDb();
  const R = (p) => fb.ref(db, `${ROOT}/${p}`);
  const vault = `vault/${key}`;

  // ---------- Dữ liệu ----------
  let guests = {}; // id → bản đầy đủ
  let views = {}; // id → { n: số máy đã mở, last }
  let rsvpBy = {}; // id khách → phản hồi mới nhất
  let rsvpRows = [];
  let tpl = store.get('wedding-invite-tpl') || DEFAULT_TPL;
  let filter = 'all';
  let editing = '';
  const viewSubs = {};

  // Giờ, ngày, nơi theo tiệc của bên mời khách (khách nhà gái → tiệc nhà gái); khách cả hai bên → ghi tiệc của cả hai nhà
  const varsOf = (id, g) => {
    const p = g.s ? partyOf(INVITE.events, g.s) : null;
    const both = p ? null : bothParties(INVITE.events);
    return {
      loi_moi: inviteVerb(g), ten: guestFull(g), cap_doi: couple,
      ngay: p ? `lúc ${p.time.replace(':', 'h')}, ${p.dow}, ngày ${p.D} tháng ${p.M} năm ${p.Y}` : both ? `ngày ${both.days}` : `lúc ${WEDDING.time}, ${WEDDING.dateLong}`,
      dia_diem: p?.place || both?.places || WEDDING.venue, link: linkOf(id),
    };
  };
  const messageOf = (id) => fillTemplate(tpl, varsOf(id, guests[id]));
  const statusOf = (id) => {
    const r = rsvpBy[id];
    return { sent: !!guests[id]?.x, seen: !!views[id]?.n, rsvp: r ? (r.go ? 'yes' : 'no') : '' };
  };

  let raf = 0;
  const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(renderGuests); };

  fb.onValue(R(`${vault}/guests`), (snap) => {
    guests = snap.val() || {};
    // Theo dõi lượt mở thiệp của từng khách (nút views/<id> chỉ đọc được khi biết id)
    for (const id of Object.keys(guests)) {
      if (viewSubs[id]) continue;
      viewSubs[id] = fb.onValue(R(`views/${id}`), (s) => {
        const v = s.val() || {};
        const times = Object.values(v).filter((x) => typeof x === 'number');
        views[id] = { n: times.length, last: times.length ? Math.max(...times) : 0 };
        redraw();
      });
    }
    for (const id of Object.keys(viewSubs)) if (!guests[id]) { viewSubs[id](); delete viewSubs[id]; delete views[id]; }
    redraw();
  }, (err) => { $('#gList').innerHTML = `<p class="cd-err">Không đọc được sổ khách mời (${esc(err.message)}). Bạn đã dán Rules mới trong database.rules.json lên Firebase chưa?</p>`; });
  fb.get(R(`${vault}/tpl`)).then((s) => { if (s.val()) { tpl = s.val(); $('#gTpl').value = tpl; showTplPrev(); } }).catch(() => {});

  fb.onValue(R('rsvp'), (snap) => {
    rsvpRows = [];
    snap.forEach((s) => { rsvpRows.push(s.val()); });
    rsvpRows.sort((a, b) => b.at - a.at);
    rsvpBy = {};
    for (const r of rsvpRows) if (r.g && !rsvpBy[r.g]) rsvpBy[r.g] = r;
    renderRsvp();
    redraw();
  }, (err) => { $('#adStats').innerHTML = `<p class="cd-err">Không đọc được dữ liệu (${esc(err.message)}).</p>`; });

  // ---------- Danh sách khách ----------
  function renderGuests() {
    const ids = Object.keys(guests).sort((a, b) => (guests[b].c || 0) - (guests[a].c || 0));
    const st = Object.fromEntries(ids.map((id) => [id, statusOf(id)]));
    const people = ids.reduce((a, id) => a + (rsvpBy[id]?.go ? rsvpBy[id].n || 0 : 0), 0);
    $('#gStats').innerHTML = `
      <div><b>${ids.length}</b><span>khách mời</span></div>
      <div><b>${ids.filter((id) => st[id].sent).length}</b><span>đã gửi link</span></div>
      <div><b>${ids.filter((id) => st[id].seen).length}</b><span>đã mở thiệp</span></div>
      <div><b>${ids.filter((id) => st[id].rsvp === 'yes').length}</b><span>xác nhận đến</span></div>
      <div><b>${people}</b><span>người sẽ đến</span></div>
      <div><b>${ids.filter((id) => st[id].rsvp === 'no').length}</b><span>không đến được</span></div>`;
    const q = $('#gQ').value.trim().toLowerCase();
    const shown = ids.filter((id) => {
      const g = guests[id];
      const s = st[id];
      if (q && !guestFull(g).toLowerCase().includes(q)) return false;
      return { all: true, unsent: !s.sent, sent: s.sent, seen: s.seen, unseen: !s.seen, yes: s.rsvp === 'yes', no: s.rsvp === 'no', trai: g.s === 'trai', gai: g.s === 'gai' }[filter];
    });
    if (!ids.length) { $('#gList').innerHTML = '<div class="ad-empty">📭 Chưa có khách nào. Thêm khách ở trên – mỗi khách sẽ có một link thiệp riêng ghi đúng tên họ.</div>'; return; }
    if (!shown.length) { $('#gList').innerHTML = '<p class="cd-note">Không có khách nào khớp bộ lọc.</p>'; return; }
    $('#gList').innerHTML = shown.map((id) => {
      const g = guests[id];
      const s = st[id];
      const r = rsvpBy[id];
      const v = views[id];
      return `<article class="ad-g" data-id="${id}">
        <div class="ad-g-main">
          <p class="ad-g-name"><span class="ad-g-greet">${greeting(g)}</span> <b>${esc(guestLabel(g))}</b>${g.w ? ` <em>& ${esc(WITH[g.w].toLowerCase())}</em>` : ''}${g.s ? ` <span class="ad-tag">${SIDES[g.s]}</span>` : ''}</p>
          ${g.m ? `<p class="ad-g-msg">✉️ ${esc(g.m)}</p>` : ''}
          <p class="ad-g-link">${esc(linkOf(id))}</p>
        </div>
        <div class="ad-g-st">
          <button class="ad-pill ${s.sent ? 'ok' : ''}" data-act="sent" title="Bấm để đổi trạng thái">${s.sent ? `📨 Đã gửi ${fmt(g.x)}` : '○ Chưa gửi'}</button>
          <span class="ad-pill ${s.seen ? 'seen' : 'mute'}">${s.seen ? `👀 Đã xem${v.n > 1 ? ` · ${v.n} máy` : ''} · ${fmt(v.last)}` : '🙈 Chưa xem'}</span>
          ${r ? `<span class="ad-pill ${r.go ? 'yes' : 'no'}" title="${esc(r.note || '')}">${r.go ? `✅ Sẽ đến · ${r.n} người` : '❌ Không đến được'}</span>` : '<span class="ad-pill mute">⏳ Chưa xác nhận</span>'}
        </div>
        <div class="ad-g-act">
          <button class="cd-btn sm primary" data-act="copy">📋 Copy lời mời</button>
          <button class="cd-btn sm" data-act="share">📤 Gửi</button>
          <a class="cd-btn sm" target="_blank" rel="noopener" href="${esc(linkOf(id))}&preview=1" title="Xem thiệp của khách này (không tính là khách đã xem)">👀 Xem thử</a>
          <button class="cd-btn sm" data-act="qr" title="Mã QR in kèm thiệp giấy">▦ QR</button>
          <button class="cd-btn sm" data-act="edit" title="Sửa">✏️</button>
          <button class="cd-btn sm" data-act="del" title="Xoá">🗑️</button>
        </div>
      </article>`;
    }).join('');
  }
  $('#gQ').addEventListener('input', redraw);
  $('#gF').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    filter = b.dataset.f;
    $('#gF').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    redraw();
  });

  // Lưu cả bản đầy đủ (sổ quản lý) lẫn bản hiển thị (thiệp) trong một lần ghi
  const saveGuests = (list) => fb.update(fb.ref(db), Object.fromEntries(list.flatMap(([id, g]) => [
    [`${ROOT}/${vault}/guests/${id}`, g],
    [`${ROOT}/guests/${id}`, g ? publicRecord(g) : null],
  ])));
  const markSent = (id) => { if (!guests[id]?.x) fb.update(R(`${vault}/guests/${id}`), { x: Date.now() }); };

  $('#gList').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    const g = guests[id];
    const act = b.dataset.act;
    if (act === 'copy') { if (await copy(messageOf(id), `📋 Đã copy lời mời cho ${guestLabel(g)} – dán vào Zalo/Messenger để gửi`)) markSent(id); }
    if (act === 'share') {
      if (navigator.share) {
        try { await navigator.share({ title: `Thiệp cưới ${couple}`, text: messageOf(id) }); markSent(id); } catch { /* huỷ */ }
      } else if (await copy(messageOf(id), '📋 Máy tính không mở được Zalo trực tiếp – đã copy lời mời, dán vào Zalo/Messenger nhé')) markSent(id);
    }
    if (act === 'sent') fb.update(R(`${vault}/guests/${id}`), { x: g.x ? 0 : Date.now() });
    if (act === 'edit') startEdit(id);
    if (act === 'del' && confirm(`Xoá ${guestFull(g)} khỏi sổ khách mời? Link thiệp đã gửi cho khách này sẽ không còn hiện tên.`)) saveGuests([[id, null]]);
    if (act === 'qr') showQr(id);
  });

  // ---------- Thêm / sửa khách ----------
  const formVal = () => ({ t: $('#gT').value, n: $('#gN').value.trim(), w: $('#gW').value, s: $('#gS').value, m: $('#gM').value.trim() });
  const showPrev = () => {
    const g = formVal();
    $('#gPrev').innerHTML = g.n ? `Thiệp sẽ ghi: <b>${esc(greeting(g))} ${esc(guestFull(g))}</b>` : '';
  };
  $('#gForm').addEventListener('input', showPrev);
  function startEdit(id) {
    const g = guests[id];
    editing = id;
    $('#gT').value = TITLES.includes(g.t) ? g.t : '';
    $('#gN').value = TITLES.includes(g.t) || !g.t ? g.n : `${g.t} ${g.n}`;
    $('#gW').value = g.w || '';
    $('#gS').value = g.s || '';
    $('#gM').value = g.m || '';
    $('#gFormTitle').textContent = `Sửa thông tin: ${guestFull(g)}`;
    $('#gSave').textContent = '💾 Lưu thay đổi';
    $('#gCancel').classList.remove('hidden');
    $('#gForm').classList.add('editing');
    $('#gForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
    showPrev();
  }
  const resetForm = () => {
    editing = '';
    $('#gForm').reset();
    $('#gFormTitle').textContent = 'Thêm khách mời';
    $('#gSave').textContent = '＋ Thêm khách';
    $('#gCancel').classList.add('hidden');
    $('#gForm').classList.remove('editing');
    showPrev();
  };
  $('#gCancel').onclick = resetForm;
  $('#gForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = formVal();
    if (!v.n) return;
    const id = editing || newGuestId();
    const old = guests[id] || {};
    const rec = { ...v, c: old.c || Date.now(), x: old.x || 0 };
    $('#gSave').disabled = true;
    try {
      await saveGuests([[id, rec]]);
      toast(editing ? '💾 Đã lưu' : `✅ Đã thêm ${guestFull(v)} – bấm "Copy lời mời" để gửi`);
      resetForm();
      $('#gN').focus();
    } catch (err) { toast(`⚠️ Chưa lưu được: ${err.message}`); }
    $('#gSave').disabled = false;
  });

  $('#gImport').onclick = async () => {
    const list = parseGuestLines($('#gBulk').value);
    if (!list.length) { $('#gImportMsg').textContent = 'Không đọc được dòng nào.'; return; }
    const now = Date.now();
    try {
      await saveGuests(list.map((g, i) => [newGuestId(), { t: g.t || '', n: g.n.slice(0, 60), w: g.w || '', s: g.s || '', m: (g.m || '').slice(0, 300), c: now - i, x: 0 }]));
      $('#gImportMsg').textContent = `✅ Đã nhập ${list.length} khách.`;
      $('#gBulk').value = '';
    } catch (err) { $('#gImportMsg').textContent = `⚠️ ${err.message}`; }
  };

  // ---------- Mẫu tin nhắn ----------
  $('#gTpl').value = tpl;
  function showTplPrev() {
    const sample = { t: 'Anh', n: 'Tuấn', w: 'nt' };
    $('#gTplPrev').innerHTML = `Ví dụ: <i>${esc(fillTemplate(tpl, varsOf('abc123xy', sample))).replace(/\n/g, '<br>')}</i>`;
  }
  showTplPrev();
  let tplTimer = 0;
  $('#gTpl').addEventListener('input', () => {
    tpl = $('#gTpl').value || DEFAULT_TPL;
    store.set('wedding-invite-tpl', tpl);
    showTplPrev();
    clearTimeout(tplTimer);
    tplTimer = setTimeout(() => fb.set(R(`${vault}/tpl`), tpl).catch(() => {}), 800);
  });

  // ---------- Mã QR (in kèm thiệp giấy) ----------
  async function showQr(id) {
    const g = guests[id];
    const { default: qrcode } = await import('qrcode-generator');
    const qr = qrcode(0, 'M');
    qr.addData(linkOf(id));
    qr.make();
    // Vẽ thẻ QR có tên khách để tải về in
    const n = qr.getModuleCount();
    const cell = Math.floor(520 / (n + 8));
    const size = cell * (n + 8);
    const cv = document.createElement('canvas');
    cv.width = size + 80;
    cv.height = size + 230;
    const x = cv.getContext('2d');
    x.fillStyle = '#fff8fa';
    x.fillRect(0, 0, cv.width, cv.height);
    x.fillStyle = '#fff';
    x.fillRect(40, 110, size, size);
    x.fillStyle = '#4a2c3d';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) x.fillRect(40 + (c + 4) * cell, 110 + (r + 4) * cell, cell, cell);
    x.textAlign = 'center';
    x.fillStyle = '#b64a72';
    x.font = '600 28px "Playfair Display", serif';
    x.fillText(`${greeting(g)} ${guestFull(g)}`, cv.width / 2, 60, cv.width - 40);
    x.font = '500 18px "Be Vietnam Pro", sans-serif';
    x.fillStyle = '#9a7f8d';
    x.fillText('Quét mã để mở thiệp mời', cv.width / 2, 92);
    x.font = '52px "Alex Brush", "Great Vibes", cursive';
    x.fillStyle = '#d4658b';
    x.fillText(couple, cv.width / 2, size + 175);
    x.font = '500 18px "Be Vietnam Pro", sans-serif';
    x.fillStyle = '#9a7f8d';
    x.fillText(WEDDING.date, cv.width / 2, size + 210);
    const url = cv.toDataURL('image/png');
    $('#adModalBox').innerHTML = `<button class="ad-x" data-close>✕</button><img src="${url}" alt="Mã QR thiệp mời" />
      <div class="ad-row"><a class="cd-btn primary" href="${url}" download="qr-thiep-${esc(guestLabel(g).replace(/\s+/g, '-'))}.png">⬇️ Tải ảnh QR</a><button class="cd-btn" data-close>Đóng</button></div>`;
    $('#adModal').classList.remove('hidden');
  }
  $('#adModal').addEventListener('click', (e) => { if (e.target === e.currentTarget || e.target.closest('[data-close]')) $('#adModal').classList.add('hidden'); });

  // ---------- Xuất Excel ----------
  const downloadCsv = (rows, name) => {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`﻿${rows.map((r) => r.map(q).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
    a.download = name;
    a.click();
  };
  $('#gCsv').onclick = () => downloadCsv([['Xưng hô', 'Tên', 'Mời kèm', 'Khách của', 'Lời nhắn riêng', 'Link thiệp', 'Đã gửi', 'Đã xem', 'Xác nhận', 'Số người']]
    .concat(Object.entries(guests).map(([id, g]) => {
      const r = rsvpBy[id];
      return [g.t, g.n, g.w ? WITH[g.w] : '', SIDES[g.s] || 'Cả hai', g.m, linkOf(id), g.x ? fmt(g.x) : '', views[id]?.n ? fmt(views[id].last) : '', r ? (r.go ? 'Sẽ đến' : 'Không đến') : '', r?.go ? r.n : ''];
    })), 'so-khach-moi.csv');

  // ---------- Tab xác nhận tham dự ----------
  function renderRsvp() {
    const yes = rsvpRows.filter((r) => r.go);
    const people = (side) => yes.filter((r) => side === undefined || r.side === side).reduce((a, r) => a + (r.n || 0), 0);
    $('#adStats').innerHTML = `
      <div><b>${rsvpRows.length}</b><span>phản hồi</span></div><div><b>${people()}</b><span>người sẽ đến</span></div>
      <div><b>${people('trai')}</b><span>nhà trai</span></div><div><b>${people('gai')}</b><span>nhà gái</span></div>
      <div><b>${people('')}</b><span>cả hai bên</span></div><div><b>${rsvpRows.length - yes.length}</b><span>không đến</span></div>`;
    $('#adRsvp').innerHTML = rsvpRows.length ? `<table><tr><th>Tên</th><th>Đến?</th><th>Số người</th><th>Bên</th><th>Lời nhắn</th><th>Lúc</th></tr>${rsvpRows.map((r) => `<tr>
      <td>${esc(r.name)}${r.to && r.to !== r.name ? `<br><small>thiệp: ${esc(r.to)}</small>` : ''}</td><td>${r.go ? '✅' : '❌'}</td><td>${r.n || 0}</td>
      <td>${esc(SIDES[r.side] || 'Cả hai')}</td><td>${esc(r.note || '')}</td><td><small>${new Date(r.at).toLocaleString('vi-VN')}</small></td></tr>`).join('')}</table>` : '<p class="cd-note">Chưa có ai xác nhận.</p>';
  }
  $('#adCsv').onclick = () => downloadCsv([['Tên', 'Thiệp của', 'Tham dự', 'Số người', 'Bên', 'Lời nhắn', 'Thời gian']]
    .concat(rsvpRows.map((r) => [r.name, r.to, r.go ? 'Có' : 'Không', r.n || 0, SIDES[r.side] || 'Cả hai', r.note, new Date(r.at).toLocaleString('vi-VN')])), 'xac-nhan-tham-du.csv');

  // ---------- Tab lời chúc ----------
  const ws = await fb.get(R('wishes')).catch(() => null);
  const list = [];
  ws?.forEach((s) => { list.push(s.val()); });
  $('#adWish').innerHTML = `<p class="cd-note">${list.length} lời chúc (gồm cả lời chúc gửi trong tiệc 3D)</p>${list.reverse().map((w) => `<div class="cd-wish"><p>${esc(w.text)}</p><small>— <b>${esc(w.name)}</b> · ${esc(w.sub || '')} · ${new Date(w.time).toLocaleString('vi-VN')}${w.gift ? ' · 🧧' : ''}</small></div>`).join('')}`;
}

// Sửa nội dung thiệp: cô dâu chú rể, ngày cưới, gia đình, lễ & tiệc, chữ trên thiệp, mừng cưới, nhạc, ẩn/hiện các phần
import { BANKS } from '../config.js';
import { SECTIONS, TEXT_DEFAULTS, defaultSite, parts } from '../site.js';
import { lunarText } from '../lunar.js';
import { Card, Field, Select, setIn } from './ui.jsx';

const SIDE_OPTS = [['trai', 'Nhà trai'], ['gai', 'Nhà gái'], ['all', 'Cả hai nhà']];
const KIND_OPTS = [['tiec', 'Tiệc (có nút xác nhận & mừng cưới)'], ['le', 'Lễ']];
const TEXT_LABELS = {
  kicker: 'Dòng chữ nhỏ trên bìa', lead: 'Câu báo tin (dưới tên bố mẹ)', invite: 'Câu mời (dưới tên khách)',
  honor: 'Câu cuối lời mời ({khach} = tên khách)', rsvp: 'Lời nhắn ở phần xác nhận tham dự', gift: 'Lời nhắn ở hộp mừng cưới',
  thanksK: 'Dòng trên chữ cảm ơn', thanks: 'Chữ cảm ơn (chữ viết tay)',
};
const lunarHint = (s) => { const p = parts(s); return p.Y ? `Âm lịch: ${lunarText(p.Y, p.M, p.D)}` : ''; };

export default function ContentTab({ draft: S, setDraft }) {
  const set = (path) => (v) => setDraft((d) => setIn(d, path, v));
  const events = S.events;
  const setEvents = (list) => setDraft((d) => ({ ...d, events: list }));
  const move = (i, d) => { const l = [...events]; [l[i], l[i + d]] = [l[i + d], l[i]]; setEvents(l); };
  const addEvent = () => setEvents([...events, { side: 'trai', kind: 'le', name: 'Lễ mới', start: S.at, end: '', place: '', address: '', mapUrl: '' }]);

  return (
    <section className="ad-sec">
      <Card title="💑 Cô dâu & chú rể">
        <div className="ad-grid">
          <Field label="Tên gọi chú rể (trên bìa)" value={S.couple.groom} onChange={set('couple.groom')} />
          <Field label="Họ tên chú rể (trong lời mời)" value={S.couple.groomFull} onChange={set('couple.groomFull')} />
          <Field label="Tên gọi cô dâu (trên bìa)" value={S.couple.bride} onChange={set('couple.bride')} />
          <Field label="Họ tên cô dâu (trong lời mời)" value={S.couple.brideFull} onChange={set('couple.brideFull')} />
          <Field label="Thứ bậc chú rể" value={S.families[0]?.child} onChange={set('families.0.child')} placeholder="(không ghi)" hint="VD: Trưởng nam, Thứ nam. Để trống thì không ghi gì dưới tên" />
          <Field label="Thứ bậc cô dâu" value={S.families[1]?.child} onChange={set('families.1.child')} placeholder="(không ghi)" hint="VD: Trưởng nữ, Út nữ. Để trống thì không ghi gì dưới tên" />
        </div>
      </Card>

      <Card title="📅 Ngày cưới chính" sub="Hiện trên bìa và dùng để đếm ngược khi link không ghi khách nhà nào. Khách nhà trai / nhà gái tự đếm ngược tới tiệc của nhà mình.">
        <div className="ad-grid">
          <Field label="Ngày giờ" type="datetime-local" value={S.at} onChange={set('at')} hint={lunarHint(S.at)} />
        </div>
      </Card>

      <Card title="🏠 Gia đình hai bên">
        <div className="ad-grid two">
          {S.families.map((f, i) => (
            <div className="ad-sub" key={i}>
              <Field label="Tiêu đề" value={f.title} onChange={set(`families.${i}.title`)} />
              <Field label="Bố" value={f.father} onChange={set(`families.${i}.father`)} placeholder="Ông …" />
              <Field label="Mẹ" value={f.mother} onChange={set(`families.${i}.mother`)} placeholder="Bà …" />
              <Field label="Địa chỉ" value={f.address} onChange={set(`families.${i}.address`)} area={2} />
            </div>
          ))}
        </div>
      </Card>

      <Card title="🥂 Lễ & tiệc" sub="Khách nhà trai chỉ thấy lễ / tiệc nhà trai (và mục “Cả hai nhà”), khách nhà gái tương tự. Link chung thấy tất cả."
        actions={<button className="ad-btn sm" onClick={addEvent}>＋ Thêm</button>}>
        <div className="ad-evs">
          {events.map((e, i) => (
            <div className="ad-sub ad-ev" key={i}>
              <div className="ad-ev-head">
                <b>{i + 1}. {e.name || '(chưa đặt tên)'}</b>
                <span className="ad-ev-tools">
                  <button className="ad-icon" disabled={!i} onClick={() => move(i, -1)} title="Lên">↑</button>
                  <button className="ad-icon" disabled={i === events.length - 1} onClick={() => move(i, 1)} title="Xuống">↓</button>
                  <button className="ad-icon danger" onClick={() => { if (confirm(`Xoá “${e.name}”?`)) setEvents(events.filter((_, j) => j !== i)); }} title="Xoá">✕</button>
                </span>
              </div>
              <div className="ad-grid">
                <Field label="Tên" value={e.name} onChange={set(`events.${i}.name`)} />
                <Select label="Của" value={e.side} onChange={set(`events.${i}.side`)} options={SIDE_OPTS} />
                <Select label="Loại" value={e.kind} onChange={set(`events.${i}.kind`)} options={KIND_OPTS} />
                <Field label="Bắt đầu" type="datetime-local" value={e.start} onChange={set(`events.${i}.start`)} hint={lunarHint(e.start)} />
                <Field label="Nơi tổ chức" value={e.place} onChange={set(`events.${i}.place`)} />
                <Field label="Địa chỉ" value={e.address} onChange={set(`events.${i}.address`)} />
                <Field label="Link Google Maps (không bắt buộc)" value={e.mapUrl} onChange={set(`events.${i}.mapUrl`)} placeholder="https://maps.app.goo.gl/…" wide hint="Mở Google Maps → chọn địa điểm → Chia sẻ → Sao chép đường liên kết. Để trống thì tìm theo địa chỉ." />
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title="✍️ Chữ trên thiệp" actions={<button className="ad-btn sm ghost" onClick={() => setDraft((d) => ({ ...d, texts: { ...TEXT_DEFAULTS }, verse: defaultSite().verse }))}>Khôi phục chữ mặc định</button>}>
        <div className="ad-grid">
          {Object.keys(TEXT_DEFAULTS).map((k) => (
            <Field key={k} label={TEXT_LABELS[k]} value={S.texts[k]} onChange={set(`texts.${k}`)} placeholder={TEXT_DEFAULTS[k]} area={k === 'gift' || k === 'rsvp' || k === 'honor' ? 2 : undefined} />
          ))}
          <Field label="Câu thơ trên album (xuống dòng để ngắt câu)" value={S.verse} onChange={set('verse')} area={2} />
        </div>
      </Card>

      <Card title="🎁 Mừng cưới" sub="Để trống số tài khoản thì không hiện thẻ của bên đó.">
        <div className="ad-grid two">
          {S.gifts.map((g, i) => (
            <div className="ad-sub" key={i}>
              <Field label="Mừng cưới cho" value={g.who} onChange={set(`gifts.${i}.who`)} placeholder={i ? 'Cô dâu' : 'Chú rể'} />
              <label className="ad-field">
                <span>Ngân hàng</span>
                <select value={g.bankId || ''} onChange={(ev) => {
                  const b = BANKS.find(([, id]) => id === ev.target.value);
                  setDraft((d) => setIn(setIn(d, `gifts.${i}.bankId`, ev.target.value), `gifts.${i}.bank`, b ? b[0] : ''));
                }}>
                  <option value="">— Chọn ngân hàng —</option>
                  {BANKS.map(([n, id]) => <option key={id} value={id}>{n}</option>)}
                </select>
              </label>
              <Field label="Số tài khoản" value={g.account} onChange={(v) => set(`gifts.${i}.account`)(v.replace(/\s/g, ''))} inputMode="numeric" />
              <Field label="Chủ tài khoản" value={g.owner} onChange={(v) => set(`gifts.${i}.owner`)(v.toUpperCase())} placeholder="NGUYEN VAN A" />
            </div>
          ))}
        </div>
      </Card>

      <Card title="🎵 Nhạc nền">
        <div className="ad-grid">
          <Field label="File nhạc" value={S.music.file} onChange={set('music.file')} placeholder="/music/ten-bai.mp3"
            hint="Ưu tiên phát file này (chạy được cả trong Zalo). File đặt trong thư mục public/music của code. Để trống thì dùng YouTube." />
          <Field label="Link YouTube" value={S.music.youtube} onChange={set('music.youtube')} placeholder="https://youtu.be/…"
            hint="Dùng khi không có file nhạc. Trong Zalo/Messenger trên iPhone, YouTube không phát được nên thiệp dùng nhạc dự phòng." />
          <Field label="Tên bài hát" value={S.music.title} onChange={set('music.title')} />
        </div>
      </Card>

      <Card title="👁️ Ẩn / hiện các phần">
        <div className="ad-checks">
          {Object.entries(SECTIONS).map(([k, l]) => (
            <label key={k} className="ad-check"><input type="checkbox" checked={!!S.show[k]} onChange={(e) => set(`show.${k}`)(e.target.checked)} /> {l}</label>
          ))}
        </div>
      </Card>
    </section>
  );
}

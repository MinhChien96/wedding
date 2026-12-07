// Hộp mừng cưới: mã QR VietQR + tên chủ tài khoản, số tài khoản + nút sao chép số tài khoản.
// Mở từ tiệc của bên nào thì chỉ hiện tài khoản bên đó; mở từ cuối thiệp thì có nút chuyển giữa hai bên (khỏi phải cuộn).
import { useState } from 'react';
import { qrUrl } from './lib.js';
import { BANK_LOGOS } from '../config.js';

function GiftCard({ g, couple }) {
  const [copied, setCopied] = useState(false);
  // Ngân hàng có logo mới (VietQR còn dùng logo cũ) → mã QR trơn đặt vào khung VietQR, logo ngân hàng mới ở chân
  const logo = BANK_LOGOS[g.bankId];
  const copy = async () => { try { await navigator.clipboard.writeText(g.account); setCopied(true); } catch { /* trình duyệt chặn */ } };
  return (
    <div className="cd-gcard pop">
      {g.bankId && (logo ? (
        // Khung giống hệt ảnh VietQR (logo VietQR, viền, napas 247) – chỉ thay logo ngân hàng bằng logo mới
        <div className="cd-qr cd-qrf" role="img" aria-label={`Mã QR chuyển khoản cho ${g.who}`}>
          <img className="qf-bg" src="/banks/vietqr-frame.svg" alt="" />
          <img className="qf-qr" src={qrUrl(g, couple, 'qr_only')} alt="" />
          <img className="qf-bank" src={logo.src} alt={logo.name} />
        </div>
      ) : <img className="cd-qr" alt={`Mã QR chuyển khoản cho ${g.who}`} src={qrUrl(g, couple)} />)}
      <p className="cd-acc">{!g.bankId && <><b>{g.bank}</b><br /></>}<b>{g.owner}</b><br />{String(g.account).replace(/(\d{4})(?=\d)/g, '$1 ')}</p>
      <button className="cd-btn primary" onClick={copy}>{copied ? '✅ Đã sao chép số tài khoản' : '📋 Sao chép số tài khoản'}</button>
    </div>
  );
}

export default function Gift({ gifts, side, couple }) {
  const mine = gifts.filter((g) => g.side === side);
  const list = mine.length ? mine : gifts;
  const [i, setI] = useState(0);
  const g = list[Math.min(i, list.length - 1)];
  return (
    <div className="cd-gift">
      {list.length > 1 ? (
        <div className="cd-seg cd-gtabs" style={{ '--n': list.length, '--i': i }}>
          {list.map((x, j) => <button key={x.side} type="button" className={j === i ? 'on' : ''} onClick={() => setI(j)}>Mừng cưới {String(x.who || '').toLowerCase()}</button>)}
        </div>
      ) : <p className="cd-gwho">Mừng cưới {String(g.who || '').toLowerCase()}</p>}
      <GiftCard key={g.side} g={g} couple={couple} />
    </div>
  );
}

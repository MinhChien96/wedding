// Hộp mừng cưới: thẻ ngân hàng + mã QR VietQR + nút sao chép số tài khoản (mỗi bên một tài khoản)
import { useEffect, useRef, useState } from 'react';
import { qrUrl } from './lib.js';

function GiftCard({ g, couple, date, flash }) {
  const ref = useRef(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!flash || !ref.current) return;
    ref.current.classList.remove('flash');
    void ref.current.offsetWidth;
    ref.current.classList.add('flash');
  }, [flash]);
  const copy = async () => { try { await navigator.clipboard.writeText(g.account); setCopied(true); } catch { /* trình duyệt chặn */ } };
  return (
    <div className="cd-gcard" ref={ref}>
      <p className="cd-gwho">Mừng cưới {String(g.who || '').toLowerCase()}</p>
      <div className="cd-bank">
        <div className="bk-top"><b>{g.bank}</b><i className="bk-chip" /></div>
        <div className="bk-num">{String(g.account).replace(/(\d{4})(?=\d)/g, '$1 ')}</div>
        <div className="bk-foot"><span>{g.owner}</span><span>{date}</span></div>
      </div>
      {g.bankId && <img loading="lazy" alt={`Mã QR chuyển khoản cho ${g.who}`} src={qrUrl(g, couple)} />}
      <button className="cd-btn primary" onClick={copy}>{copied ? '✅ Đã sao chép số tài khoản' : '📋 Sao chép số tài khoản'}</button>
    </div>
  );
}

export default function Gift({ gifts, couple, date, open, flash, onOpen }) {
  if (!open) {
    return <div data-a="up"><button className="cd-btn primary cd-gift-btn" onClick={onOpen}><span>🎁</span> Mở hộp mừng cưới</button></div>;
  }
  return (
    <div className="cd-gift pop">
      {gifts.map((g) => <GiftCard key={g.side} g={g} couple={couple} date={date} flash={flash.side === g.side ? flash.n : 0} />)}
    </div>
  );
}

// Điểm vào: ?admin → trang quản trị, còn lại → thiệp cưới.
// Chống trang trắng: lỗi tải code → tự tải lại 1 lần; thiệp lỗi với nội dung đã lưu → hiện lại bằng nội dung mặc định;
// vẫn lỗi → màn hình báo lỗi có nút "Tải lại" (index.html cũng tự hiện màn hình này nếu code không chạy được).
import './base.css';
import './card.css';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { loadSite, mergeSite } from './site.js';
import { params, resolveGuest } from './card/lib.js';
import Card from './card/Card.jsx';
import { Boundary, Fatal, isChunkError, markBooted, reloadOnce, showFatal } from './safe.jsx';

// Vừa đăng bản mới mà trình duyệt còn giữ trang cũ → file code cũ không còn → tải lại trang
addEventListener('vite:preloadError', (e) => { if (reloadOnce()) e.preventDefault(); });
addEventListener('unhandledrejection', (e) => { if (isChunkError(e.reason)) reloadOnce(); });

function Booted({ children }) {
  useEffect(() => { markBooted(); }, []);
  return children;
}

// Thiệp: lỗi khi hiện nội dung đã lưu ở trang quản trị → hiện lại bằng nội dung mặc định
function CardApp({ site, guest }) {
  const [safe, setSafe] = useState(false);
  return (
    <Boundary key={safe ? 'safe' : 'saved'} onError={() => { if (!safe) setSafe(true); }} fallback={safe ? (err) => <Fatal err={err} /> : null}>
      <Card site={safe ? mergeSite(null) : site} guest={guest} />
    </Boundary>
  );
}

async function boot() {
  const host = document.getElementById('card');
  const root = createRoot(host);
  try {
    if (params.has('admin')) {
      const { default: Admin } = await import('./admin/Admin.jsx');
      root.render(<Booted><Boundary fallback={(err) => <Fatal err={err} />}><Admin /></Boundary></Booted>);
    } else {
      root.render(<Booted><div className="cd-splash"><i>💌</i><p>Đang mở thiệp mời…</p></div></Booted>);
      const [site, guest] = await Promise.all([loadSite(), resolveGuest()]);
      root.render(<Booted><CardApp site={site} guest={guest} /></Booted>);
    }
  } catch (err) {
    console.error('[thiệp] không khởi động được:', err);
    if (isChunkError(err) && reloadOnce()) return;
    root.render(<Fatal err={err} />);
    showFatal(String((err && err.message) || err));
  }
}

boot();

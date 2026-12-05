// Điểm vào: ?admin → trang quản trị, còn lại → thiệp cưới
import './base.css';
import './card.css';
import { createRoot } from 'react-dom/client';
import { loadSite } from './site.js';
import { params, resolveGuest } from './card/lib.js';
import Card from './card/Card.jsx';

const host = document.getElementById('card');
const root = createRoot(host);

if (params.has('admin')) {
  const { default: Admin } = await import('./admin/Admin.jsx');
  root.render(<Admin />);
} else {
  root.render(<div className="cd-splash"><i>💌</i><p>Đang mở thiệp mời…</p></div>);
  const [site, guest] = await Promise.all([loadSite(), resolveGuest()]);
  root.render(<Card site={site} guest={guest} />);
}

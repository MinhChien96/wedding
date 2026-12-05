// Chống "trang trắng": lỗi ở đâu thì chỉ chỗ đó hỏng, phần còn lại vẫn hiện.
import { Component } from 'react';

// Bắt lỗi hiển thị của phần con. fallback: nội dung thay thế (hoặc hàm (lỗi) => nội dung), mặc định là không hiện gì.
// resetKey đổi → thử hiện lại phần con.
export class Boundary extends Component {
  constructor(props) {
    super(props);
    this.state = { err: null };
  }

  static getDerivedStateFromError(err) { return { err }; }

  componentDidCatch(err, info) {
    console.error('[thiệp] lỗi hiển thị:', err, info && info.componentStack);
    if (this.props.onError) this.props.onError(err);
  }

  componentDidUpdate(prev) {
    if (this.state.err && prev.resetKey !== this.props.resetKey) this.setState({ err: null });
  }

  render() {
    if (!this.state.err) return this.props.children;
    const f = this.props.fallback;
    return typeof f === 'function' ? f(this.state.err) : f === undefined ? null : f;
  }
}

// Bọc một phần của thiệp: phần đó lỗi thì ẩn đi, không kéo cả thiệp trắng theo
export const Safe = ({ children }) => <Boundary>{children}</Boundary>;

// Lỗi tải file code: thường do vừa đăng bản mới, trình duyệt còn giữ trang cũ trỏ tới file đã bị xoá
export const isChunkError = (e) => /dynamically imported module|Importing a module script failed|error loading dynamically|Unable to preload|ChunkLoadError|Failed to fetch dynamically/i
  .test(String((e && (e.message || e.reason)) || e));

// Tải lại trang (tối đa 1 lần / phút để không lặp vô hạn)
export function reloadOnce() {
  try {
    const k = 'wedding-reloaded';
    if (Date.now() - (Number(sessionStorage.getItem(k)) || 0) < 60000) return false;
    sessionStorage.setItem(k, String(Date.now()));
  } catch { return false; }
  location.reload();
  return true;
}

// Màn hình báo lỗi dựng sẵn trong index.html (không cần React)
export const showFatal = (detail) => { if (window.__weddingFatal) window.__weddingFatal(detail); };
export const markBooted = () => { if (window.__weddingBooted) window.__weddingBooted(); };

// Nội dung thay thế khi cả thiệp không hiện được
export function Fatal({ err }) {
  return (
    <div className="cd-splash">
      <i>💌</i>
      <p>Thiệp chưa mở được, bạn tải lại trang giúp mình nhé.</p>
      <button className="cd-btn primary" style={{ marginTop: 12 }} onClick={() => location.reload()}>Tải lại trang</button>
      {err && <small style={{ marginTop: 10, opacity: 0.6, maxWidth: 300, textAlign: 'center', overflowWrap: 'anywhere' }}>{String(err.message || err)}</small>}
    </div>
  );
}

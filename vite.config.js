import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { WEDDING } from './src/config.js';

// Điền tiêu đề / ảnh xem trước (Zalo, Messenger, Facebook không chạy JS nên phải có sẵn trong HTML).
// Ảnh og:image cần đường dẫn tuyệt đối: đặt VITE_SITE_URL=https://ten-mien-cua-ban trong .env,
// trên Vercel tự lấy tên miền production.
function weddingMeta() {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const couple = `${WEDDING.groom} & ${WEDDING.bride}`;
  const [Y, M, D] = WEDDING.at.slice(0, 10).split('-');
  const date = `${D}.${M}.${Y}`;
  const host = process.env.VITE_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  // ?v=… đổi mỗi khi ảnh đổi → Messenger/Zalo/Facebook tải lại ảnh mới thay vì dùng bản đã lưu
  let ver = '';
  try { ver = createHash('md5').update(readFileSync(new URL('./public/og.jpg', import.meta.url))).digest('hex').slice(0, 8); } catch { /* chưa có ảnh */ }
  const vars = {
    SITE_URL: host.replace(/\/$/, ''),
    OG_IMAGE: `${host.replace(/\/$/, '')}/og.jpg${ver ? `?v=${ver}` : ''}`,
    OG_ALT: `Ảnh cưới ${couple} – Thiệp mời cưới ${date}`,
    SITE_NAME: `Đám cưới ${couple}`,
    PAGE_TITLE: `${couple} · Thiệp mời cưới ${date}`,
    PAGE_DESC: `Trân trọng kính mời bạn tới chung vui trong ngày cưới của ${couple} – ${date}. Xem thiệp, lịch lễ cưới hai họ, chỉ đường và xác nhận tham dự.`,
    OG_TITLE: `💌 Thiệp mời cưới ${couple} · ${date}`,
    OG_DESC: `Trân trọng kính mời bạn tới chung vui cùng gia đình hai họ trong ngày trọng đại của chúng mình. Bấm để xem thiệp, giờ lễ, chỉ đường và xác nhận tham dự 💍`,
  };
  return {
    name: 'wedding-meta',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace(/%(SITE_URL|OG_IMAGE|OG_ALT|SITE_NAME|PAGE_TITLE|PAGE_DESC|OG_TITLE|OG_DESC)%/g, (_, k) => esc(vars[k])),
    },
  };
}

export default defineConfig({
  plugins: [react(), weddingMeta()],
  server: { port: 5173 },
  // Chạy được cả trên iPhone / Android đời cũ (Safari 13+, Chrome 80+) – bản quá mới làm máy cũ trắng trang
  build: { target: ['es2019', 'safari13', 'chrome80'], chunkSizeWarningLimit: 1200 },
});

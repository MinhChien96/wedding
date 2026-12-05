// Thu nhỏ ảnh cưới cho web: node scripts/album.mjs <thư-mục-ảnh-gốc> [--og] [--cover tên-ảnh.jpg]
//  → public/album/v/NN-<mã>-<rộng>.{avif,webp,jpg}: mỗi ảnh 6 cỡ × 3 định dạng cho thiệp. Thiệp đo khung ảnh thật
//    rồi để trình duyệt chọn cỡ vừa đủ nét (màn hình 3x) và định dạng nhẹ nhất máy đọc được
//    (AVIF → WebP → JPEG cho iPhone đời cũ). <mã> đổi khi ảnh đổi → cho trình duyệt lưu ảnh lâu dài (vercel.json).
//  → public/album/NN.webp (rộng 1440px, dùng ở trang quản trị) và public/album/thumb/NN.webp (480px, lưới ảnh quản trị),
//    src/album.json, và public/og.jpg (1200×630, ảnh hiện khi gửi link) nếu chưa có hoặc có --og.
// Chú thích ảnh: đặt tên file kiểu "03 - Dạo phố cổ.jpg" → chú thích "Dạo phố cổ". Ảnh xếp theo tên file.
// Cần sharp: npm i -D sharp (hoặc yarn add -D sharp)
import { readdir, mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, basename, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// Các cỡ (chiều rộng) xuất cho thiệp: 360 → 1920px
const WIDTHS = [360, 540, 720, 1080, 1440, 1920];
// Đổi số này khi đổi cách nén → tên file đổi → trình duyệt tải bản mới
const ENC = 'q1';

const args = process.argv.slice(2);
const src = args.find((a) => !a.startsWith('--'));
const coverArg = args.includes('--cover') ? args[args.indexOf('--cover') + 1] : null;
if (!src) {
  console.log('Cách dùng: npm run album -- <thư-mục-ảnh-gốc> [--cover ten-anh.jpg]');
  process.exit(1);
}
let sharp;
try { sharp = (await import('sharp')).default; } catch {
  console.error('Thiếu thư viện sharp. Cài bằng: npm i -D sharp   (hoặc: yarn add -D sharp)');
  process.exit(1);
}

const root = resolve(import.meta.dirname, '..');
const out = join(root, 'public/album');
await rm(out, { recursive: true, force: true });
await mkdir(join(out, 'thumb'), { recursive: true });
await mkdir(join(out, 'v'), { recursive: true });

const files = (await readdir(src)).filter((f) => /\.(jpe?g|png|webp|heic|avif|tiff?)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
if (!files.length) { console.error('Không thấy ảnh nào trong', src); process.exit(1); }

const list = [];
for (const [i, f] of files.entries()) {
  const id = String(i + 1).padStart(2, '0');
  const img = sharp(join(src, f)).rotate(); // xoay theo EXIF
  const big = await img.clone().resize({ width: 1440, height: 2400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82, smartSubsample: true }).toFile(join(out, `${id}.webp`));
  await img.clone().resize({ width: 480, height: 800, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toFile(join(out, 'thumb', `${id}.webp`));
  // Các cỡ cho thiệp (không phóng to quá ảnh gốc)
  const meta = await img.clone().metadata();
  const srcW = (meta.orientation || 1) >= 5 ? meta.height : meta.width;
  const hash = createHash('md5').update(await readFile(join(src, f))).update(ENC).digest('hex').slice(0, 8);
  const v = WIDTHS.filter((w) => w <= srcW);
  if (!v.length) v.push(srcW);
  let bytes = 0;
  for (const w of v) {
    const r = img.clone().resize({ width: w });
    const base = join(out, 'v', `${id}-${hash}-${w}`);
    const [a, b, c] = await Promise.all([
      r.clone().avif({ quality: 50, effort: 5 }).toFile(`${base}.avif`),
      r.clone().webp({ quality: 78, smartSubsample: true }).toFile(`${base}.webp`),
      r.clone().jpeg({ quality: 80, mozjpeg: true }).toFile(`${base}.jpg`),
    ]);
    if (w === 720) bytes = [a.size, b.size, c.size];
  }
  // Tên file máy ảnh (IMG_1234, DSC01234…) không phải chú thích
  const name = basename(f, extname(f));
  const caption = /^(img|dsc|dscf|dcim|pxl|photo|_mg)[\s_-]*\d+/i.test(name) ? '' : name.replace(/^[\d\s._-]+/, '').replace(/[_]+/g, ' ').trim();
  list.push({ src: `/album/${id}.webp`, thumb: `/album/thumb/${id}.webp`, w: big.width, h: big.height, caption, v: `/album/v/${id}-${hash}`, widths: v, file: f });
  console.log(`✔ ${f} → ${id} (${v.join('/')}px; cỡ 720: avif ${Math.round(bytes[0] / 1024)} KB · webp ${Math.round(bytes[1] / 1024)} KB · jpg ${Math.round(bytes[2] / 1024)} KB)`);
}

// Ảnh xem trước khi gửi link: chỉ tạo khi chưa có (hoặc chạy kèm --og / --cover) để không đè ảnh đã thiết kế riêng
const ogPath = join(root, 'public/og.jpg');
if (!existsSync(ogPath) || args.includes('--og') || coverArg) {
  const cover = list.find((p) => p.file === coverArg) || list.find((p) => p.w >= p.h) || list[0];
  await sharp(join(src, cover.file)).rotate().resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 84, mozjpeg: true }).toFile(ogPath);
  console.log(`✔ Ảnh xem trước khi gửi link: public/og.jpg (từ ${cover.file})`);
} else console.log('• Giữ nguyên public/og.jpg (thêm --og để tạo lại từ ảnh)');

await writeFile(join(root, 'src/album.json'), `${JSON.stringify(list.map(({ file, ...p }) => p), null, 1)}\n`);
console.log(`\nXong ${list.length} ảnh → src/album.json. Muốn đổi ảnh bìa thiệp: sửa INVITE.cover trong src/config.js (ví dụ '/album/01.webp').`);

// Thu nhỏ ảnh ngay trên trình duyệt trước khi lưu lên Firebase:
// f = ảnh lớn (rộng tối đa 1440px) cho bìa / ảnh to / ảnh tràn màn hình, t = ảnh nhỏ (rộng tối đa 720px) cho lưới album.
// Tính theo chiều rộng để ảnh dọc vẫn đủ nét trên điện thoại màn hình 3x.
// Ưu tiên WebP; trình duyệt không xuất được WebP (Safari cũ) thì dùng JPEG.
async function decode(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* thử cách khác */ }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally { URL.revokeObjectURL(url); }
}

function encode(src, w, h, maxW, maxH, q) {
  const s = Math.min(1, maxW / w, maxH / h);
  const c = document.createElement('canvas');
  c.width = Math.round(w * s);
  c.height = Math.round(h * s);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  let out = c.toDataURL('image/webp', q);
  if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q);
  return { url: out, w: c.width };
}

export async function processImage(file) {
  let img;
  try { img = await decode(file); } catch {
    throw new Error(`Không đọc được ảnh "${file.name}"${/heic|heif/i.test(file.name) ? ' (ảnh HEIC của iPhone: đổi sang JPG rồi tải lại)' : ''}`);
  }
  const w = img.width || img.naturalWidth;
  const h = img.height || img.naturalHeight;
  const f = encode(img, w, h, 1440, 2400, 0.82);
  const t = encode(img, w, h, 720, 1200, 0.8);
  img.close?.();
  // fw: chiều rộng ảnh lớn đã lưu (ảnh tải lên bản cũ không có → biết là ảnh độ nét thấp)
  return { f: f.url, t: t.url, w, h, fw: f.w };
}

export const newMediaId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// "Dấu vân tay" nhỏ của ảnh (16×16 trắng đen) để nhận ra hai ảnh giống nhau
export async function imageHash(url) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, 16, 16);
  const d = g.getImageData(0, 0, 16, 16).data;
  const grey = [];
  for (let i = 0; i < d.length; i += 4) grey.push(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
  const mean = grey.reduce((a, b) => a + b, 0) / grey.length;
  return grey.map((v) => (v > mean ? 1 : 0));
}
export const hashDistance = (a, b) => a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0);

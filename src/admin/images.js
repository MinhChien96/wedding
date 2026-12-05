// Thu nhỏ ảnh ngay trên trình duyệt trước khi lưu lên Firebase:
// f = ảnh lớn (cạnh dài 1400px) cho bìa / ảnh to, t = ảnh nhỏ (600px) cho lưới album.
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

function encode(src, w, h, max, q) {
  const s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * s);
  c.height = Math.round(h * s);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  let out = c.toDataURL('image/webp', q);
  if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', q);
  return out;
}

export async function processImage(file) {
  let img;
  try { img = await decode(file); } catch {
    throw new Error(`Không đọc được ảnh "${file.name}"${/heic|heif/i.test(file.name) ? ' (ảnh HEIC của iPhone: đổi sang JPG rồi tải lại)' : ''}`);
  }
  const w = img.width || img.naturalWidth;
  const h = img.height || img.naturalHeight;
  const f = encode(img, w, h, 1400, 0.82);
  const t = encode(img, w, h, 600, 0.78);
  img.close?.();
  return { f, t, w, h };
}

export const newMediaId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

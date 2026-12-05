export type Img = { id: string; file: File; bitmap: ImageBitmap; w: number; h: number };

let seq = 0;

export async function loadImage(file: File): Promise<Img> {
  const bitmap = await createImageBitmap(file);
  return { id: 'img' + ++seq, file, bitmap, w: bitmap.width, h: bitmap.height };
}

export const PRESETS: { label: string; w: number; h: number; group: string }[] = [
  { label: 'منشور إنستجرام (مربع)', w: 1080, h: 1080, group: 'سوشيال ميديا' },
  { label: 'ستوري / ريلز (9:16)', w: 1080, h: 1920, group: 'سوشيال ميديا' },
  { label: 'بوست أفقي (1.91:1)', w: 1200, h: 628, group: 'سوشيال ميديا' },
  { label: 'غلاف فيسبوك', w: 820, h: 312, group: 'سوشيال ميديا' },
  { label: 'صورة بروفايل', w: 400, h: 400, group: 'سوشيال ميديا' },
  { label: 'يوتيوب ثامبنيل', w: 1280, h: 720, group: 'سوشيال ميديا' },
  { label: 'بطاقة شخصية', w: 1013, h: 638, group: 'مستندات' },
  { label: 'صورة شخصية 4×6', w: 600, h: 900, group: 'مستندات' },
  { label: 'A4 عند 150dpi', w: 1240, h: 1754, group: 'مستندات' },
  { label: 'A4 عند 300dpi', w: 2480, h: 3508, group: 'مستندات' },
  { label: 'شعار مربع', w: 512, h: 512, group: 'مستندات' },
];

export function resizeCanvas(img: Img, w: number, h: number, fit: 'stretch' | 'contain' | 'cover'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  if (fit === 'stretch') {
    ctx.drawImage(img.bitmap, 0, 0, c.width, c.height);
  } else {
    const scale = fit === 'cover' ? Math.max(c.width / img.w, c.height / img.h) : Math.min(c.width / img.w, c.height / img.h);
    const dw = img.w * scale;
    const dh = img.h * scale;
    ctx.drawImage(img.bitmap, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
  }
  return c;
}

export function cropCanvas(img: Img, x: number, y: number, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  c.getContext('2d')!.drawImage(img.bitmap, x, y, w, h, 0, 0, c.width, c.height);
  return c;
}

export function adjustCanvas(src: HTMLCanvasElement, opts: { brightness: number; contrast: number; saturation: number; grayscale: boolean }): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d')!;
  ctx.filter = `brightness(${opts.brightness}%) contrast(${opts.contrast}%) saturate(${opts.saturation}%)${opts.grayscale ? ' grayscale(1)' : ''}`;
  ctx.drawImage(src, 0, 0);
  return c;
}

export function watermarkCanvas(src: HTMLCanvasElement, opts: { text: string; size: number; color: string; opacity: number; position: 'center' | 'bottom' | 'top' | 'tile' }): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  ctx.globalAlpha = opts.opacity;
  ctx.fillStyle = opts.color;
  const fs = Math.max(10, Math.round((opts.size / 100) * Math.min(c.width, c.height) * 0.6));
  ctx.font = `bold ${fs}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (opts.position === 'tile') {
    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(-Math.PI / 6);
    const stepX = ctx.measureText(opts.text).width + fs * 2;
    const stepY = fs * 4;
    for (let y = -c.height; y < c.height; y += stepY) {
      for (let x = -c.width; x < c.width; x += stepX) ctx.fillText(opts.text, x, y);
    }
    ctx.restore();
  } else {
    const y = opts.position === 'top' ? fs : opts.position === 'bottom' ? c.height - fs * 1.5 : c.height / 2;
    ctx.fillText(opts.text, c.width / 2, y);
  }
  return c;
}

export function toBlob(c: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((res) => c.toBlob((b) => res(b!), type, quality));
}

export async function compressToTarget(c: HTMLCanvasElement, maxKB: number, type: string): Promise<{ blob: Blob; quality: number }> {
  let lo = 0.25;
  let hi = 0.95;
  let best: Blob | null = null;
  let bestQ = hi;
  for (let i = 0; i < 7; i++) {
    const q = (lo + hi) / 2;
    const blob = await toBlob(c, type, q);
    if (blob.size / 1024 <= maxKB) {
      best = blob;
      bestQ = q;
      lo = q;
    } else {
      hi = q;
    }
  }
  if (!best) best = await toBlob(c, type, 0.25);
  return { blob: best, quality: bestQ };
}

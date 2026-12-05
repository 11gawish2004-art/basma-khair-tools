import { PDFDocument, degrees } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type Bytes = Uint8Array;

/** أرقام عربية-هندية للعرض فقط. */
export const ar = (v: string | number) => String(v).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);

export async function readFile(f: File): Promise<Bytes> {
  return new Uint8Array(await f.arrayBuffer());
}

export async function pageCount(bytes: Bytes): Promise<number> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
}

export function parseRanges(input: string, total: number): number[] {
  const out = new Set<number>();
  input.split(',').forEach((part) => {
    const p = part.trim();
    if (!p) return;
    const m = p.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) {
      const a = Math.max(1, +m[1]);
      const b = Math.min(total, +m[2]);
      for (let i = a; i <= b; i++) out.add(i);
    } else if (/^\d+$/.test(p)) {
      const n = +p;
      if (n >= 1 && n <= total) out.add(n);
    }
  });
  return [...out].sort((a, b) => a - b);
}

export async function mergePdfs(list: Bytes[]): Promise<Bytes> {
  const out = await PDFDocument.create();
  for (const bytes of list) {
    const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return out.save();
}

export async function extractPages(bytes: Bytes, pages: number[]): Promise<Bytes> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, pages.map((p) => p - 1));
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

export async function deletePages(bytes: Bytes, pages: number[]): Promise<Bytes> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const drop = new Set(pages.map((p) => p - 1));
  for (let i = src.getPageCount() - 1; i >= 0; i--) if (drop.has(i)) src.removePage(i);
  return src.save();
}

export async function reorderPages(bytes: Bytes, order: number[]): Promise<Bytes> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, order.map((p) => p - 1));
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

export async function rotatePages(bytes: Bytes, pages: number[], angle: 90 | 180 | 270): Promise<Bytes> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const set = new Set(pages.map((p) => p - 1));
  doc.getPages().forEach((page, i) => {
    if (!set.size || set.has(i)) {
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + angle) % 360));
    }
  });
  return doc.save();
}

export async function imagesToPdf(images: { bytes: Bytes; type: string }[], opts: { pageSize: 'fit' | 'a4'; margin: number }): Promise<Bytes> {
  const doc = await PDFDocument.create();
  for (const img of images) {
    let embedded;
    if (img.type.includes('png')) embedded = await doc.embedPng(img.bytes);
    else if (img.type.includes('jpeg') || img.type.includes('jpg')) embedded = await doc.embedJpg(img.bytes);
    else {
      const converted = await convertToJpeg(img.bytes, img.type);
      embedded = await doc.embedJpg(converted);
    }
    if (opts.pageSize === 'fit') {
      const page = doc.addPage([embedded.width + opts.margin * 2, embedded.height + opts.margin * 2]);
      page.drawImage(embedded, { x: opts.margin, y: opts.margin, width: embedded.width, height: embedded.height });
    } else {
      const page = doc.addPage([595.28, 841.89]);
      const maxW = 595.28 - opts.margin * 2;
      const maxH = 841.89 - opts.margin * 2;
      const scale = Math.min(maxW / embedded.width, maxH / embedded.height);
      const w = embedded.width * scale;
      const h = embedded.height * scale;
      page.drawImage(embedded, { x: (595.28 - w) / 2, y: (841.89 - h) / 2, width: w, height: h });
    }
  }
  return doc.save();
}

export async function convertToJpeg(bytes: Bytes, type: string): Promise<Uint8Array> {
  const blob = new Blob([bytes as unknown as BlobPart], { type });
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  canvas.getContext('2d')!.drawImage(bmp, 0, 0);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const bin = atob(dataUrl.split(',')[1]);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}


/** يرسم النص على كانفس بالمتصفح (يدعم العربية بشكل صحيح) ثم يرجع PNG شفاف. */
async function textPng(text: string, size: number, color: string, opacity: number): Promise<{ bytes: Uint8Array; w: number; h: number }> {
  const pad = Math.ceil(size * 0.35);
  const probe = document.createElement('canvas').getContext('2d')!;
  const font = `bold ${size}px "Segoe UI", "Noto Kufi Arabic", system-ui, sans-serif`;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + pad * 2;
  const h = Math.ceil(size * 1.6) + pad * 2;
  const c = document.createElement('canvas');
  c.width = Math.max(2, w);
  c.height = Math.max(2, h);
  const ctx = c.getContext('2d')!;
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.globalAlpha = Math.max(0.02, Math.min(1, opacity));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2);
  const dataUrl = c.toDataURL('image/png');
  const bin = atob(dataUrl.split(',')[1]);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return { bytes: out, w: c.width, h: c.height };
}

export async function addWatermark(
  bytes: Bytes,
  opts: { text: string; opacity: number; size: number; rotate: number; color: string; pages: number[] }
): Promise<Bytes> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const png = await textPng(opts.text, opts.size, opts.color, opts.opacity);
  const img = await doc.embedPng(png.bytes);
  const set = new Set(opts.pages.map((p) => p - 1));
  doc.getPages().forEach((page, i) => {
    if (set.size && !set.has(i)) return;
    const { width, height } = page.getSize();
    const scale = Math.min(1, (width * 0.9) / png.w);
    const w = png.w * scale;
    const h = png.h * scale;
    const cx = width / 2;
    const cy = height / 2;
    const rad = (opts.rotate * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    // pdf-lib يرسم من الزاوية السفلى اليسرى مع الدوران حول تلك النقطة
    page.drawImage(img, {
      x: cx - (w / 2) * cos + (h / 2) * sin,
      y: cy - (w / 2) * sin - (h / 2) * cos,
      width: w,
      height: h,
      rotate: degrees(opts.rotate),
      opacity: 1,
    });
  });
  return doc.save();
}

export async function addPageNumbers(bytes: Bytes, opts: { text: string; size: number; color: string; start: number }): Promise<Bytes> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = doc.getPageCount();
  for (let i = 0; i < total; i++) {
    const page = doc.getPage(i);
    const label = opts.text.replace('{n}', String(i + opts.start)).replace('{total}', String(total));
    const png = await textPng(label, opts.size * 1.6, opts.color, 1);
    const img = await doc.embedPng(png.bytes);
    page.drawImage(img, { x: page.getWidth() / 2 - png.w / 2, y: 18, width: png.w, height: png.h });
  }
  return doc.save();
}

export async function addTextLayer(
  bytes: Bytes,
  opts: { text: string; page: number; x: number; y: number; size: number; color: string; opacity: number }
): Promise<Bytes> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const page = doc.getPage(Math.min(Math.max(opts.page - 1, 0), doc.getPageCount() - 1));
  const png = await textPng(opts.text, opts.size * 1.6, opts.color, opts.opacity);
  const img = await doc.embedPng(png.bytes);
  page.drawImage(img, {
    x: opts.x,
    y: page.getHeight() - opts.y - png.h,
    width: png.w,
    height: png.h,
  });
  return doc.save();
}

export async function stampImage(
  bytes: Bytes,
  image: { bytes: Bytes; type: string },
  opts: { page: number; x: number; y: number; width: number; opacity: number }
): Promise<Bytes> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const embedded = image.type.includes('png') ? await doc.embedPng(image.bytes) : await doc.embedJpg(await convertToJpeg(image.bytes, image.type));
  const page = doc.getPage(Math.min(Math.max(opts.page - 1, 0), doc.getPageCount() - 1));
  const ratio = embedded.height / embedded.width;
  page.drawImage(embedded, {
    x: opts.x,
    y: page.getHeight() - opts.y - opts.width * ratio,
    width: opts.width,
    height: opts.width * ratio,
    opacity: opts.opacity,
  });
  return doc.save();
}

export async function setMetadata(
  bytes: Bytes,
  meta: { title?: string; author?: string; subject?: string; keywords?: string }
): Promise<Bytes> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  if (meta.title) doc.setTitle(meta.title);
  if (meta.author) doc.setAuthor(meta.author);
  if (meta.subject) doc.setSubject(meta.subject);
  if (meta.keywords) doc.setKeywords(meta.keywords.split(',').map((k) => k.trim()));
  doc.setModificationDate(new Date());
  return doc.save();
}

const pdfDocCache = new WeakMap<Bytes, Promise<pdfjs.PDFDocumentProxy>>();

/** يفتح مستند pdf.js مرة واحدة لكل نسخة من البايتات ويعيد استخدامه (بدل تحليل الملف مع كل صفحة). */
export function getPdfDoc(bytes: Bytes): Promise<pdfjs.PDFDocumentProxy> {
  let p = pdfDocCache.get(bytes);
  if (!p) {
    p = pdfjs.getDocument({ data: bytes.slice(0) }).promise;
    pdfDocCache.set(bytes, p);
  }
  return p;
}

export async function renderPageToCanvas(bytes: Bytes, pageNumber: number, scale = 1.5): Promise<HTMLCanvasElement> {
  const doc = await getPdfDoc(bytes);
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d')!;
  await page.render({ canvasContext: ctx, viewport, canvas } as never).promise;
  return canvas;
}

export async function pdfToImages(bytes: Bytes, scale: number, format: 'png' | 'jpeg', quality = 0.92): Promise<{ name: string; blob: Blob }[]> {
  const doc = await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
  const out: { name: string; blob: Blob }[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas } as never).promise;
    const blob: Blob = await new Promise((res) => canvas.toBlob((b) => res(b!), format === 'png' ? 'image/png' : 'image/jpeg', quality));
    out.push({ name: `page-${String(i).padStart(2, '0')}.${format === 'png' ? 'png' : 'jpg'}`, blob });
  }
  return out;
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function toBlob(bytes: Bytes): Blob {
  return new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
}

export function fmtSize(n: number): string {
  return ar(fmtSizeRaw(n));
}

function fmtSizeRaw(n: number): string {
  if (n < 1024) return n + ' بايت';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' ك.ب';
  return (n / 1024 / 1024).toFixed(2) + ' م.ب';
}

/** إعادة ترتيب صفحات PDF بترتيب جديد (0-based). */
export async function reorderPdf(bytes: Bytes, order: number[]): Promise<Bytes> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, order);
  pages.forEach((p) => out.addPage(p));
  return out.save();
}

/** نقل صفحة من موضع لموضع. */
export async function movePage(bytes: Bytes, from: number, to: number): Promise<Bytes> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const order = [...Array(doc.getPageCount()).keys()];
  const [m] = order.splice(from, 1);
  order.splice(to, 0, m);
  return reorderPdf(bytes, order);
}

/** حذف صفحة واحدة. */
export async function removePageAt(bytes: Bytes, index: number): Promise<Bytes> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const order = [...Array(doc.getPageCount()).keys()].filter((i) => i !== index);
  if (!order.length) throw new Error('لا يمكن حذف كل الصفحات');
  return reorderPdf(bytes, order);
}

/** إدراج صفحة بيضاء فارغة في موضع معيّن. */
export async function insertBlankPage(bytes: Bytes, index: number): Promise<Bytes> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const n = src.getPageCount();
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, [...Array(n).keys()]);
  const { width, height } = src.getPage(0).getSize();
  for (let i = 0; i <= n; i++) {
    if (i === index) out.addPage([width, height]);
    if (i < n) out.addPage(pages[i]);
  }
  return out.save();
}

/** إدراج كل صفحات ملف PDF آخر داخل الملف في موضع معيّن. */
export async function insertPagesFromPdf(target: Bytes, source: Bytes, at: number): Promise<Bytes> {
  const dst = await PDFDocument.load(target, { ignoreEncryption: true });
  const src = await PDFDocument.load(source, { ignoreEncryption: true });
  const copied = await dst.copyPages(src, src.getPageIndices());
  copied.forEach((p, k) => dst.insertPage(Math.min(at + k, dst.getPageCount()), p));
  return dst.save();
}

/** إدراج صفحة من صورة داخل الملف في موضع معيّن (بمقاس الصفحة الأولى). */
export async function insertImagePage(target: Bytes, image: { bytes: Bytes; type: string }, at: number): Promise<Bytes> {
  const dst = await PDFDocument.load(target, { ignoreEncryption: true });
  const { width, height } = dst.getPage(0).getSize();
  const page = dst.insertPage(Math.min(at, dst.getPageCount()), [width, height]);
  const embedded = image.type.includes('png') ? await dst.embedPng(image.bytes) : await dst.embedJpg(await convertToJpeg(image.bytes, image.type));
  const margin = 24;
  const scale = Math.min((width - margin * 2) / embedded.width, (height - margin * 2) / embedded.height);
  const w = embedded.width * scale;
  const h = embedded.height * scale;
  page.drawImage(embedded, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h });
  return dst.save();
}

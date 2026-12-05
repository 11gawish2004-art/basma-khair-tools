import { PDFDocument } from 'pdf-lib';
import { convertToJpeg, renderPageToCanvas, type Bytes } from './pdf';

/** صفحة داخل نموذج المستند: من ملف PDF أصلي، أو بيضاء، أو من صورة. */
export type PageItem =
  | { id: string; kind: 'src'; src: Bytes; index: number }
  | { id: string; kind: 'blank'; w: number; h: number }
  | { id: string; kind: 'img'; bytes: Bytes; type: string };

let seq = 0;
export const newId = (p: string) => `${p}${++seq}`;

const srcCache = new WeakMap<Bytes, Promise<PDFDocument>>();

function loadSrc(b: Bytes): Promise<PDFDocument> {
  let p = srcCache.get(b);
  if (!p) {
    p = PDFDocument.load(b, { ignoreEncryption: true });
    srcCache.set(b, p);
  }
  return p;
}

/** يرسم صفحة واحدة كصورة (dataURL) بالدقة المطلوبة. */
export async function renderItem(item: PageItem, scale: number): Promise<string> {
  if (item.kind === 'src') {
    const c = await renderPageToCanvas(item.src, item.index + 1, scale);
    return c.toDataURL('image/jpeg', 0.9);
  }
  if (item.kind === 'blank') {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(item.w * scale));
    c.height = Math.max(2, Math.round(item.h * scale));
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.9);
  }
  const blob = new Blob([item.bytes as unknown as BlobPart], { type: item.type || 'image/png' });
  const bmp = await createImageBitmap(blob);
  const target = Math.max(80, Math.round(595 * scale));
  const r = Math.min(1, target / bmp.width);
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(bmp.width * r));
  c.height = Math.max(2, Math.round(bmp.height * r));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.9);
}

async function baseSize(items: PageItem[]): Promise<{ w: number; h: number }> {
  for (const it of items) {
    if (it.kind === 'src') {
      const d = await loadSrc(it.src);
      const p = d.getPage(Math.min(it.index, d.getPageCount() - 1));
      const s = p.getSize();
      return { w: s.width, h: s.height };
    }
  }
  return { w: 595.28, h: 841.89 };
}

/** مقاس الصفحة الأول (تُستخدم للصفحات البيضاء والصور). */
export async function firstPageSize(items: PageItem[]) {
  return baseSize(items);
}

/** يبني ملف PDF من النموذج — يُنادى مرة واحدة قبل التنزيل أو أي أداة أخرى. */
export async function buildPdf(items: PageItem[]): Promise<Bytes> {
  const out = await PDFDocument.create();
  const base = await baseSize(items);
  for (const it of items) {
    if (it.kind === 'src') {
      const src = await loadSrc(it.src);
      const [p] = await out.copyPages(src, [Math.min(it.index, src.getPageCount() - 1)]);
      out.addPage(p);
    } else if (it.kind === 'blank') {
      out.addPage([it.w, it.h]);
    } else {
      const emb = it.type.includes('png') ? await out.embedPng(it.bytes) : await out.embedJpg(it.type.includes('jpeg') || it.type.includes('jpg') ? it.bytes : await convertToJpeg(it.bytes, it.type));
      const margin = 24;
      const scale = Math.min((base.w - margin * 2) / emb.width, (base.h - margin * 2) / emb.height);
      const w = emb.width * scale;
      const h = emb.height * scale;
      const page = out.addPage([base.w, base.h]);
      page.drawImage(emb, { x: (base.w - w) / 2, y: (base.h - h) / 2, width: w, height: h });
    }
  }
  return out.save();
}

/** كل صفحات ملف PDF آخر كنموذج صفحات. */
export async function itemsFromPdf(bytes: Bytes): Promise<PageItem[]> {
  const d = await loadSrc(bytes);
  const n = d.getPageCount();
  return Array.from({ length: n }, (_, i) => ({ id: newId('s'), kind: 'src' as const, src: bytes, index: i }));
}

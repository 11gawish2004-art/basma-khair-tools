import { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import { Card, Dropzone, Field, Note, Steps, Thumb, Zoom } from './ui';
import DocViewer from './DocViewer';
import { buildPdf, firstPageSize, itemsFromPdf, newId, renderItem, type PageItem } from '../lib/pages';
import {
  addPageNumbers, addTextLayer, addWatermark, deletePages, download, extractPages, fmtSize, imagesToPdf, ar,
  mergePdfs, pageCount, parseRanges, pdfToImages, readFile, renderPageToCanvas, reorderPages, rotatePages,
  setMetadata, stampImage, toBlob, type Bytes,
} from '../lib/pdf';

type Tool = 'merge' | 'split' | 'delete' | 'rotate' | 'reorder' | 'img2pdf' | 'watermark' | 'numbers' | 'text' | 'stamp' | 'meta' | 'pdf2img';

const TOOLS: { id: Tool; label: string }[] = [
  { id: 'merge', label: 'دمج ملفات' },
  { id: 'split', label: 'استخراج / تقسيم' },
  { id: 'delete', label: 'حذف صفحات' },
  { id: 'rotate', label: 'تدوير' },
  { id: 'reorder', label: 'ترتيب الصفحات' },
  { id: 'img2pdf', label: 'صور إلى PDF' },
  { id: 'watermark', label: 'علامة مائية' },
  { id: 'numbers', label: 'ترقيم الصفحات' },
  { id: 'text', label: 'إضافة نص' },
  { id: 'stamp', label: 'صورة أو توقيع' },
  { id: 'meta', label: 'بيانات الملف' },
  { id: 'pdf2img', label: 'PDF إلى صور' },
];

export default function PdfTools({ initialTool, onToolChange }: { initialTool?: string; onToolChange?: (id: string) => void }) {
  const [tool, setTool] = useState<Tool>((initialTool as Tool) || 'merge');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(null);

  // single pdf state
  const [name, setName] = useState('');
  const [bytes, setBytes] = useState<Bytes | null>(null);
  const [total, setTotal] = useState(0);
  const [range, setRange] = useState('');
  const [angle, setAngle] = useState<90 | 180 | 270>(90);
  const [order, setOrder] = useState<number[]>([]);
  const [items, setItems] = useState<PageItem[]>([]);

  // merge state
  const [mergeList, setMergeList] = useState<{ name: string; bytes: Bytes; thumb?: string }[]>([]);

  // images -> pdf
  const [imgs, setImgs] = useState<{ name: string; bytes: Bytes; type: string; file: File }[]>([]);
  const [pageSize, setPageSize] = useState<'fit' | 'a4'>('fit');
  const [margin, setMargin] = useState(18);

  // watermark / numbers / text
  const [wmText, setWmText] = useState('جمعية بصمة خير');
  const [wmOpacity, setWmOpacity] = useState(0.18);
  const [wmSize, setWmSize] = useState(48);
  const [wmRotate, setWmRotate] = useState(45);
  const [wmColor, setWmColor] = useState('#0b5132');
  const [numText, setNumText] = useState('{n} / {total}');
  const [numSize, setNumSize] = useState(11);
  const [numColor, setNumColor] = useState('#333333');
  const [numStart, setNumStart] = useState(1);
  const [txtBody, setTxtBody] = useState('');
  const [txtPage, setTxtPage] = useState(1);
  const [txtX, setTxtX] = useState(60);
  const [txtY, setTxtY] = useState(60);
  const [txtSize, setTxtSize] = useState(14);
  const [txtColor, setTxtColor] = useState('#111111');
  const [stamp, setStamp] = useState<{ bytes: Bytes; type: string; file: File } | null>(null);
  const [stampWidth, setStampWidth] = useState(140);
  const [stampPage, setStampPage] = useState(1);
  const [stampX, setStampX] = useState(60);
  const [stampY, setStampY] = useState(60);

  // metadata
  const [meta, setMeta] = useState({ title: '', author: '', subject: '', keywords: '' });

  // pdf -> images
  const [imgScale, setImgScale] = useState(2);
  const [imgFormat, setImgFormat] = useState<'png' | 'jpeg'>('png');

  const previewRef = useRef<HTMLCanvasElement>(null);

  const selected = useMemo(() => (bytes ? parseRanges(range, total) : []), [range, total, bytes]);

  useEffect(() => { setMsg(null); }, [tool]);

  async function loadSingle(files: File[]) {
    const f = files[0];
    if (!f) return;
    setBusy(true);
    try {
      const b = await readFile(f);
      const n = await pageCount(b);
      const its = await itemsFromPdf(b);
      itemsRef.current = its;
      setItems(its);
      setBytes(b); setName(f.name); setTotal(n); setRange(n ? '1' : ''); setOrder(Array.from({ length: n }, (_, i) => i + 1));
      setMsg({ kind: 'ok', text: `تم تحميل «${f.name}» — ${ar(n)} صفحة، ${fmtSize(f.size)}` });
    } catch {
      setMsg({ kind: 'err', text: 'تعذّر قراءة الملف. تأكد أنه PDF سليم وغير محمي بكلمة مرور.' });
    } finally {
      setBusy(false);
    }
  }

  const itemsRef = useRef<PageItem[]>([]);
  const pending = useRef<Promise<unknown> | null>(null);

  /** تعديل فوري في النموذج، وبناء ملف الـPDF في الخلفية بعد ما العارض يتحدّث. */
  function commit(next: PageItem[], note: string) {
    itemsRef.current = next;
    setItems(next);
    setTotal(next.length);
    setOrder(Array.from({ length: next.length }, (_, k) => k + 1));
    setMsg({ kind: 'ok', text: note });
    setBusy(true);
    const p = buildPdf(next)
      .then((out) => setBytes(out))
      .catch(() => setMsg({ kind: 'err', text: 'تعذّر تحديث الملف بعد التعديل.' }))
      .finally(() => { pending.current = null; setBusy(false); });
    pending.current = p;
  }

  async function addBlank(after: number) {
    const { w, h } = await firstPageSize(itemsRef.current);
    const c = [...itemsRef.current];
    c.splice(Math.max(0, Math.min(after, c.length)), 0, { id: newId('b'), kind: 'blank', w, h });
    commit(c, 'تمت إضافة صفحة بيضاء.');
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMsg(null);
    try {
      if (pending.current) await pending.current;
      await fn();
    } catch (e) {
      setMsg({ kind: 'err', text: 'حدث خطأ أثناء التنفيذ: ' + (e instanceof Error ? e.message : String(e)) });
    } finally {
      setBusy(false);
    }
  }

  const baseName = (n: string) => n.replace(/\.pdf$/i, '') || 'ملف';

  return (
    <div className="grid">
      <div className="card" style={{ paddingBottom: 12 }}>
        <div className="row" style={{ gap: 6 }}>
          {TOOLS.map((t) => (
            <button key={t.id} className={'chip' + (tool === t.id ? ' on' : '')} onClick={() => { setTool(t.id); onToolChange?.(t.id); }}>{t.label}</button>
          ))}
        </div>
      </div>

      <Steps current={bytes ? 2 : 1} />
      {msg && <Note kind={msg.kind}>{msg.text}</Note>}

      {(tool === 'merge') && (
        <Card title="دمج عدة ملفات PDF في ملف واحد" hint="الملفات تُدمج بنفس الترتيب الظاهر بالأسفل. استخدم الأسهم لتغيير الترتيب.">
          <Dropzone accept=".pdf,application/pdf" multiple title="اختر ملفات PDF" onFiles={async (fs) => {
            const list: { name: string; bytes: Bytes; thumb?: string }[] = [];
            for (const f of fs) {
              const bytes = await readFile(f);
              let thumb: string | undefined;
              try {
                const c = await renderPageToCanvas(bytes, 1, 0.35);
                thumb = c.toDataURL('image/jpeg', 0.7);
              } catch { /* preview only */ }
              list.push({ name: f.name, bytes, thumb });
            }
            setMergeList((p) => [...p, ...list]);
          }} />
          {mergeList.length > 0 && (
            <ul className="filelist">
              {mergeList.map((m, i) => (
                <li key={i}>
                  <span className="n">{i + 1}</span>
                  {m.thumb && <Zoom src={m.thumb} alt={m.name} className="mini" />}
                  <span className="nm">{m.name}</span>
                  <button title="أعلى" onClick={() => setMergeList((p) => { if (i === 0) return p; const c = [...p]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; return c; })}>↑</button>
                  <button title="أسفل" onClick={() => setMergeList((p) => { if (i === p.length - 1) return p; const c = [...p]; [c[i + 1], c[i]] = [c[i], c[i + 1]]; return c; })}>↓</button>
                  <button title="إزالة" onClick={() => setMergeList((p) => p.filter((_, k) => k !== i))}>×</button>
                </li>
              ))}
            </ul>
          )}
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" disabled={busy || mergeList.length < 2} onClick={() => run(async () => {
              const out = await mergePdfs(mergeList.map((m) => m.bytes));
              download(toBlob(out), `مدمج-${mergeList.length}-ملفات.pdf`);
              setMsg({ kind: 'ok', text: `تم الدمج: ${ar(mergeList.length)} ملفات في ملف واحد (${fmtSize(out.length)}).` });
            })}>{busy ? <span className="spin" /> : '🔗'} دمج وتنزيل</button>
            <button className="btn ghost small" onClick={() => setMergeList([])}>تفريغ القائمة</button>
          </div>
        </Card>
      )}

      {tool !== 'merge' && tool !== 'img2pdf' && (
        <Card title={tool === 'pdf2img' ? 'ملف PDF المصدر' : 'ملف PDF'} hint="اختر ملفًا واحدًا للعمل عليه. كل شيء يحدث داخل المتصفح.">
          <Dropzone accept=".pdf,application/pdf" title="اختر ملف PDF" onFiles={loadSingle} />
          {bytes && (
            <>
              <div className="row" style={{ marginTop: 10 }}>
                <span className="pill">📄 {name}</span>
                <span className="pill">{ar(total)} صفحة</span>
                <span className="pill">{fmtSize(bytes.length)}</span>
              </div>
              {bytes && total > 0 && (
                <>
                  <DocViewer doc={{
                    ids: items.map((it) => it.id),
                    getPage: async (id, scale) => {
                      const it = itemsRef.current.find((x) => x.id === id);
                      return it ? renderItem(it, scale) : '';
                    },
                    onMove: (from, to) => {
                      const c = [...itemsRef.current];
                      const [m] = c.splice(from, 1);
                      c.splice(to, 0, m);
                      commit(c, 'تم تغيير ترتيب الصفحات.');
                    },
                    onDelete: (idx) => {
                      const c = itemsRef.current.filter((_, k) => k !== idx);
                      if (!c.length) return;
                      commit(c, 'تم حذف الصفحة.');
                    },
                    onAdd: (after) => { void addBlank(after); },
                  }} />
                  <p className="muted" style={{ marginTop: 6 }}>
                    اسحب أي مصغرة لفوق أو لتحت لترتيب الصفحات، واستخدم «+ صفحة» و«حذف» من الشريط السفلي — التعديل بيتحفظ في الملف نفسه.
                  </p>
                  <div className="row" style={{ marginTop: 8 }}>
                    <label className="btn ghost small" style={{ cursor: 'pointer' }}>
                      + صفحة من PDF
                      <input type="file" accept=".pdf,application/pdf" hidden onChange={async (e) => {
                        const f = e.target.files?.[0]; if (!f) return;
                        const src = await readFile(f);
                        e.target.value = '';
                        const added = await itemsFromPdf(src);
                        commit([...itemsRef.current, ...added], `تمت إضافة ${ar(added.length)} صفحة من الملف.`);
                      }} />
                    </label>
                    <label className="btn ghost small" style={{ cursor: 'pointer' }}>
                      + صفحة من صورة
                      <input type="file" accept="image/*" hidden onChange={async (e) => {
                        const f = e.target.files?.[0]; if (!f) return;
                        const imgBytes = await readFile(f);
                        e.target.value = '';
                        commit([...itemsRef.current, { id: newId('i'), kind: 'img', bytes: imgBytes, type: f.type }], 'تمت إضافة صفحة من الصورة.');
                      }} />
                    </label>
                    <button className="btn ghost small" onClick={() => { void addBlank(itemsRef.current.length); }}>+ صفحة بيضاء</button>
                  </div>
                </>
              )}
            </>
          )}
        </Card>
      )}

      {bytes && tool === 'split' && (
        <Card title="استخراج صفحات أو تقسيم الملف" hint="اكتب أرقام الصفحات مثل: 1-3, 5, 8-10">
          <Field label="الصفحات المطلوبة"><input type="text" value={range} onChange={(e) => setRange(e.target.value)} placeholder="1-3, 5" /></Field>
          <p className="muted">المحدد: {ar(selected.length)} صفحة من {ar(total)}</p>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn" disabled={busy || !selected.length} onClick={() => run(async () => {
              const out = await extractPages(bytes, selected);
              download(toBlob(out), `مستخرج-${baseName(name)}.pdf`);
              setMsg({ kind: 'ok', text: `تم استخراج ${ar(selected.length)} صفحة في ملف جديد.` });
            })}>استخراج في ملف واحد</button>
            <button className="btn ghost" disabled={busy || !selected.length} onClick={() => run(async () => {
              const zip = new JSZip();
              for (const p of selected) {
                const one = await extractPages(bytes, [p]);
                zip.file(`صفحة-${p}.pdf`, one);
              }
              const blob = await zip.generateAsync({ type: 'blob' });
              download(blob, `صفحات-${baseName(name)}.zip`);
              setMsg({ kind: 'ok', text: `تم إنشاء ${ar(selected.length)} ملف PDF منفصل داخل ZIP.` });
            })}>كل صفحة في ملف (ZIP)</button>
          </div>
        </Card>
      )}

      {bytes && tool === 'delete' && (
        <Card title="حذف صفحات" hint="اكتب أرقام الصفحات التي تريد حذفها.">
          <Field label="الصفحات المحذوفة"><input type="text" value={range} onChange={(e) => setRange(e.target.value)} placeholder="2, 4-6" /></Field>
          <p className="muted">سيتبقى {ar(Math.max(total - selected.length, 0))} صفحة.</p>
          <button className="btn" style={{ marginTop: 10 }} disabled={busy || !selected.length || selected.length >= total} onClick={() => run(async () => {
            const out = await deletePages(bytes, selected);
            download(toBlob(out), `بدون-محذوف-${baseName(name)}.pdf`);
            setMsg({ kind: 'ok', text: `تم حذف ${ar(selected.length)} صفحة.` });
          })}>حذف الصفحات وتنزيل</button>
        </Card>
      )}

      {bytes && tool === 'rotate' && (
        <Card title="تدوير الصفحات" hint="اختر اتجاه التدوير والصفحات (اتركها فارغة لتدوير الكل).">
          <div className="row" style={{ marginBottom: 10 }}>
            {[90, 180, 270].map((a) => (
              <button key={a} className={'chip' + (angle === a ? ' on' : '')} onClick={() => setAngle(a as 90 | 180 | 270)}>{a}°</button>
            ))}
          </div>
          <Field label="الصفحات (فارغ = الكل)"><input type="text" value={range} onChange={(e) => setRange(e.target.value)} placeholder="1-3 أو اترك فارغًا" /></Field>
          <button className="btn" style={{ marginTop: 10 }} disabled={busy} onClick={() => run(async () => {
            const out = await rotatePages(bytes, selected.length ? selected : [], angle);
            download(toBlob(out), `مدور-${baseName(name)}.pdf`);
            setMsg({ kind: 'ok', text: 'تم التدوير.' });
          })}>تدوير وتنزيل</button>
        </Card>
      )}

      {bytes && tool === 'reorder' && (
        <Card title="ترتيب الصفحات" hint="حرّك الصفحات بالأسهم حتى يصبح الترتيب المطلوب، ثم صدّر الملف.">
          <ul className="filelist">
            {order.map((p, i) => (
              <li key={p}>
                <span className="n">{i + 1}</span>
                <span className="nm">صفحة {p}</span>
                <button title="أعلى" onClick={() => setOrder((o) => { if (i === 0) return o; const c = [...o]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; return c; })}>↑</button>
                <button title="أسفل" onClick={() => setOrder((o) => { if (i === o.length - 1) return o; const c = [...o]; [c[i + 1], c[i]] = [c[i], c[i + 1]]; return c; })}>↓</button>
              </li>
            ))}
          </ul>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn" disabled={busy} onClick={() => run(async () => {
              const out = await reorderPages(bytes, order);
              download(toBlob(out), `مرتب-${baseName(name)}.pdf`);
              setMsg({ kind: 'ok', text: 'تم حفظ الترتيب الجديد.' });
            })}>حفظ الترتيب وتنزيل</button>
            <button className="btn ghost small" onClick={() => setOrder((o) => [...o].reverse())}>عكس الترتيب</button>
          </div>
        </Card>
      )}

      {bytes && tool === 'watermark' && (
        <Card title="علامة مائية" hint="نص شفاف فوق الصفحات. مناسب لعلامة الجمعية على التقارير.">
          <Field label="النص"><input type="text" value={wmText} onChange={(e) => setWmText(e.target.value)} /></Field>
          <div className="row">
            <div style={{ flex: '1 1 140px' }}><Field label={`الحجم: ${ar(wmSize)}`}><input type="range" min={10} max={110} value={wmSize} onChange={(e) => setWmSize(+e.target.value)} /></Field></div>
            <div style={{ flex: '1 1 140px' }}><Field label={`الشفافية: ${ar(Math.round(wmOpacity * 100))}٪`}><input type="range" min={5} max={80} value={Math.round(wmOpacity * 100)} onChange={(e) => setWmOpacity(+e.target.value / 100)} /></Field></div>
          </div>
          <div className="row">
            <div style={{ flex: '1 1 120px' }}><Field label="الميل"><select value={wmRotate} onChange={(e) => setWmRotate(+e.target.value)}><option value={0}>بدون</option><option value={45}>45°</option><option value={-45}>-45°</option></select></Field></div>
            <div><Field label="اللون"><input type="color" value={wmColor} onChange={(e) => setWmColor(e.target.value)} style={{ width: 48, height: 40, border: 0, background: 'none' }} /></Field></div>
          </div>
          <Field label="الصفحات (فارغ = الكل)"><input type="text" value={range} onChange={(e) => setRange(e.target.value)} placeholder="فارغ = كل الصفحات" /></Field>
          <button className="btn" style={{ marginTop: 6 }} disabled={busy || !wmText.trim()} onClick={() => run(async () => {
            const out = await addWatermark(bytes, { text: wmText, opacity: wmOpacity, size: wmSize, rotate: wmRotate, color: wmColor, pages: selected });
            download(toBlob(out), `علامة-مائية-${baseName(name)}.pdf`);
            setMsg({ kind: 'ok', text: 'تمت إضافة العلامة المائية.' });
          })}>إضافة العلامة وتنزيل</button>
        </Card>
      )}

      {bytes && tool === 'numbers' && (
        <Card title="ترقيم الصفحات" hint="{n} = رقم الصفحة، {total} = عدد الصفحات.">
          <Field label="شكل الترقيم"><input type="text" value={numText} onChange={(e) => setNumText(e.target.value)} /></Field>
          <div className="row">
            <div style={{ flex: '1 1 120px' }}><Field label="الحجم"><input type="number" min={6} max={30} value={numSize} onChange={(e) => setNumSize(+e.target.value)} /></Field></div>
            <div style={{ flex: '1 1 120px' }}><Field label="يبدأ من"><input type="number" min={1} value={numStart} onChange={(e) => setNumStart(+e.target.value)} /></Field></div>
            <div><Field label="اللون"><input type="color" value={numColor} onChange={(e) => setNumColor(e.target.value)} style={{ width: 48, height: 40, border: 0, background: 'none' }} /></Field></div>
          </div>
          <button className="btn" disabled={busy} onClick={() => run(async () => {
            const out = await addPageNumbers(bytes, { text: numText, size: numSize, color: numColor, start: numStart });
            download(toBlob(out), `مرقم-${baseName(name)}.pdf`);
            setMsg({ kind: 'ok', text: 'تمت إضافة الترقيم أسفل كل صفحة.' });
          })}>ترقيم وتنزيل</button>
        </Card>
      )}

      {bytes && tool === 'text' && (
        <Card title="إضافة نص على صفحة" hint="اكتب النص عربيًا أو إنجليزيًا — يُرسم كصورة داخل الملف فيظهر بنفس الشكل في كل الأجهزة.">
          <Field label="النص"><input type="text" value={txtBody} onChange={(e) => setTxtBody(e.target.value)} placeholder="Text here" /></Field>
          <div className="row">
            <div style={{ flex: '1 1 100px' }}><Field label="الصفحة"><input type="number" min={1} max={total} value={txtPage} onChange={(e) => setTxtPage(+e.target.value)} /></Field></div>
            <div style={{ flex: '1 1 100px' }}><Field label="من اليمين (pt)"><input type="number" value={txtX} onChange={(e) => setTxtX(+e.target.value)} /></Field></div>
            <div style={{ flex: '1 1 100px' }}><Field label="من أعلى (pt)"><input type="number" value={txtY} onChange={(e) => setTxtY(+e.target.value)} /></Field></div>
            <div style={{ flex: '1 1 100px' }}><Field label="الحجم"><input type="number" min={6} max={72} value={txtSize} onChange={(e) => setTxtSize(+e.target.value)} /></Field></div>
            <div><Field label="اللون"><input type="color" value={txtColor} onChange={(e) => setTxtColor(e.target.value)} style={{ width: 48, height: 40, border: 0, background: 'none' }} /></Field></div>
          </div>
          <button className="btn" disabled={busy || !txtBody.trim()} onClick={() => run(async () => {
            const out = await addTextLayer(bytes, { text: txtBody, page: txtPage, x: txtX, y: txtY, size: txtSize, color: txtColor, opacity: 1 });
            download(toBlob(out), `نص-${baseName(name)}.pdf`);
            setMsg({ kind: 'ok', text: 'تمت إضافة النص.' });
          })}>إضافة وتنزيل</button>
        </Card>
      )}

      {bytes && tool === 'stamp' && (
        <Card title="إضافة صورة أو توقيع" hint="ارفع صورة التوقيع أو الختم (PNG بخلفية شفافة أفضل) وضعها على الصفحة.">
          <Dropzone accept="image/*" title="اختر صورة التوقيع أو الختم" onFiles={async (fs) => {
            const f = fs[0]; if (!f) return; setStamp({ bytes: await readFile(f), type: f.type, file: f });
          }} />
          {stamp && (
            <div style={{ marginTop: 10 }}>
              <Thumb file={stamp.file} className="preview-img" />
              <p className="muted" style={{ marginTop: 6 }}>الصورة جاهزة — اضغطها لعرضها كاملة.</p>
            </div>
          )}
          <div className="row" style={{ marginTop: 8 }}>
            <div style={{ flex: '1 1 100px' }}><Field label="الصفحة"><input type="number" min={1} max={total} value={stampPage} onChange={(e) => setStampPage(+e.target.value)} /></Field></div>
            <div style={{ flex: '1 1 100px' }}><Field label="العرض (pt)"><input type="number" min={30} max={400} value={stampWidth} onChange={(e) => setStampWidth(+e.target.value)} /></Field></div>
            <div style={{ flex: '1 1 100px' }}><Field label="من اليمين"><input type="number" value={stampX} onChange={(e) => setStampX(+e.target.value)} /></Field></div>
            <div style={{ flex: '1 1 100px' }}><Field label="من أعلى"><input type="number" value={stampY} onChange={(e) => setStampY(+e.target.value)} /></Field></div>
          </div>
          <button className="btn" disabled={busy || !stamp} onClick={() => run(async () => {
            const out = await stampImage(bytes, stamp!, { page: stampPage, x: stampX, y: stampY, width: stampWidth, opacity: 1 });
            download(toBlob(out), `موقّع-${baseName(name)}.pdf`);
            setMsg({ kind: 'ok', text: 'تمت إضافة الصورة على الصفحة.' });
          })}>إضافة وتنزيل</button>
        </Card>
      )}

      {bytes && tool === 'meta' && (
        <Card title="تعديل بيانات الملف" hint="العنوان والكاتب والكلمات المفتاحية — تظهر في خصائص الملف.">
          <Field label="العنوان"><input type="text" value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} /></Field>
          <Field label="الكاتب / الجهة"><input type="text" value={meta.author} onChange={(e) => setMeta({ ...meta, author: e.target.value })} placeholder="جمعية بصمة خير" /></Field>
          <Field label="الموضوع"><input type="text" value={meta.subject} onChange={(e) => setMeta({ ...meta, subject: e.target.value })} /></Field>
          <Field label="كلمات مفتاحية (بفاصلة)"><input type="text" value={meta.keywords} onChange={(e) => setMeta({ ...meta, keywords: e.target.value })} /></Field>
          <button className="btn" disabled={busy} onClick={() => run(async () => {
            const out = await setMetadata(bytes, meta);
            download(toBlob(out), `بيانات-${baseName(name)}.pdf`);
            setMsg({ kind: 'ok', text: 'تم تحديث بيانات الملف.' });
          })}>حفظ وتنزيل</button>
        </Card>
      )}

      {bytes && tool === 'pdf2img' && (
        <Card title="تحويل PDF إلى صور" hint="كل صفحة تتحول لصورة بدقة تختارها، وتنزّل كلها في ملف ZIP.">
          <div className="row">
            <div style={{ flex: '1 1 140px' }}><Field label={`الدقة: ×${imgScale}`}><input type="range" min={1} max={4} step={0.5} value={imgScale} onChange={(e) => setImgScale(+e.target.value)} /></Field></div>
            <div style={{ flex: '1 1 120px' }}><Field label="الصيغة"><select value={imgFormat} onChange={(e) => setImgFormat(e.target.value as 'png' | 'jpeg')}><option value="png">PNG</option><option value="jpeg">JPG</option></select></Field></div>
          </div>
          <button className="btn" disabled={busy} onClick={() => run(async () => {
            const pages = await pdfToImages(bytes, imgScale, imgFormat);
            const zip = new JSZip();
            pages.forEach((p) => zip.file(p.name, p.blob));
            const blob = await zip.generateAsync({ type: 'blob' });
            download(blob, `صور-${baseName(name)}.zip`);
            setMsg({ kind: 'ok', text: `تم تحويل ${ar(pages.length)} صفحة إلى صور داخل ZIP.` });
          })}>تحويل وتنزيل ZIP</button>
        </Card>
      )}

      {tool === 'img2pdf' && (
        <Card title="صور إلى PDF" hint="حوّل صور JPG/PNG/WebP إلى ملف PDF واحد بترتيب اختيارك.">
          <Dropzone accept="image/*" multiple title="اختر الصور" onFiles={async (fs) => {
            const list: { name: string; bytes: Bytes; type: string; file: File }[] = [];
            for (const f of fs) list.push({ name: f.name, bytes: await readFile(f), type: f.type, file: f });
            setImgs((p) => [...p, ...list]);
          }} />
          {imgs.length > 0 && (
            <ul className="filelist">
              {imgs.map((im, i) => (
                <li key={i}>
                  <span className="n">{i + 1}</span>
                  <Thumb file={im.file} className="mini" />
                  <span className="nm">{im.name}</span>
                  <button title="أعلى" onClick={() => setImgs((p) => { if (i === 0) return p; const c = [...p]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; return c; })}>↑</button>
                  <button title="أزالة" onClick={() => setImgs((p) => p.filter((_, k) => k !== i))}>×</button>
                </li>
              ))}
            </ul>
          )}
          <div className="row" style={{ marginTop: 10 }}>
            <div style={{ flex: '1 1 160px' }}><Field label="مقاس الصفحة"><select value={pageSize} onChange={(e) => setPageSize(e.target.value as 'fit' | 'a4')}><option value="fit">بمقاس الصورة</option><option value="a4">A4</option></select></Field></div>
            <div style={{ flex: '1 1 160px' }}><Field label={`الهامش: ${margin}pt`}><input type="range" min={0} max={60} value={margin} onChange={(e) => setMargin(+e.target.value)} /></Field></div>
          </div>
          <button className="btn" disabled={busy || !imgs.length} onClick={() => run(async () => {
            const out = await imagesToPdf(imgs, { pageSize, margin });
            download(toBlob(out), `صور-${imgs.length}.pdf`);
            setMsg({ kind: 'ok', text: `تم إنشاء PDF من ${ar(imgs.length)} صورة.` });
          })}>إنشاء PDF وتنزيل</button>
        </Card>
      )}
      <canvas ref={previewRef} style={{ display: 'none' }} />
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Card, Dropzone, Field, Note, Steps, Thumb } from './ui';
import DocViewer from './DocViewer';
import { PRESETS, adjustCanvas, compressToTarget, cropCanvas, loadImage, resizeCanvas, toBlob, watermarkCanvas, type Img } from '../lib/images';
import { ar, download, fmtSize } from '../lib/pdf';

type Tool = 'resize' | 'crop' | 'compress' | 'convert' | 'watermark' | 'adjust';

const TOOLS: { id: Tool; label: string }[] = [
  { id: 'resize', label: 'تغيير المقاس' },
  { id: 'crop', label: 'قص' },
  { id: 'compress', label: 'ضغط' },
  { id: 'convert', label: 'تحويل الصيغة' },
  { id: 'watermark', label: 'علامة مائية' },
  { id: 'adjust', label: 'سطوع وتباين' },
];

export default function ImageTools({ initialTool, onToolChange }: { initialTool?: string; onToolChange?: (id: string) => void }) {
  const [tool, setTool] = useState<Tool>((initialTool as Tool) || 'resize');
  const [items, setItems] = useState<Img[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(null);

  const [w, setW] = useState(1080);
  const [h, setH] = useState(1080);
  const [lockRatio, setLockRatio] = useState(true);
  const [fit, setFit] = useState<'contain' | 'cover' | 'stretch'>('cover');

  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [cropW, setCropW] = useState(0);
  const [cropH, setCropH] = useState(0);

  const [quality, setQuality] = useState(0.75);
  const [targetKB, setTargetKB] = useState(0);
  const [format, setFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');

  const [wmText, setWmText] = useState('بصمة خير');
  const [wmSize, setWmSize] = useState(8);
  const [wmColor, setWmColor] = useState('#ffffff');
  const [wmOpacity, setWmOpacity] = useState(0.55);
  const [wmPos, setWmPos] = useState<'center' | 'bottom' | 'top' | 'tile'>('bottom');

  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [grayscale, setGrayscale] = useState(false);

  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const u = items.map((it) => URL.createObjectURL(it.file));
    setUrls(u);
    return () => u.forEach((x) => URL.revokeObjectURL(x));
  }, [items]);

  const first = items[0];
  const ext = (f: string) => (f === 'image/png' ? 'png' : f === 'image/webp' ? 'webp' : 'jpg');

  async function addFiles(files: File[]) {
    setBusy(true);
    try {
      const loaded: Img[] = [];
      for (const f of files) {
        try { loaded.push(await loadImage(f)); } catch { /* skip unreadable */ }
      }
      setItems((p) => [...p, ...loaded]);
      if (loaded[0]) {
        setCropX(0); setCropY(0); setCropW(loaded[0].w); setCropH(loaded[0].h);
        if (!items.length) { setW(loaded[0].w); setH(loaded[0].h); }
        setMsg({ kind: 'ok', text: `تم تحميل ${loaded.length} صورة.` });
      }
    } finally { setBusy(false); }
  }

  const preview = useMemo(() => {
    if (!first) return null;
    try {
      if (tool === 'crop') return cropCanvas(first, cropX, cropY, cropW, cropH).toDataURL('image/jpeg', 0.8);
      if (tool === 'resize') return resizeCanvas(first, w, h, fit).toDataURL('image/jpeg', 0.8);
      if (tool === 'adjust') return adjustCanvas(resizeCanvas(first, first.w, first.h, 'stretch'), { brightness, contrast, saturation, grayscale }).toDataURL('image/jpeg', 0.8);
      if (tool === 'watermark') return watermarkCanvas(resizeCanvas(first, first.w, first.h, 'stretch'), { text: wmText, size: wmSize, color: wmColor, opacity: wmOpacity, position: wmPos }).toDataURL('image/jpeg', 0.8);
      return first.bitmap ? null : null;
    } catch { return null; }
  }, [first, tool, cropX, cropY, cropW, cropH, w, h, fit, brightness, contrast, saturation, grayscale, wmText, wmSize, wmColor, wmOpacity, wmPos]);

  async function processAll(): Promise<{ name: string; blob: Blob }[]> {
    const out: { name: string; blob: Blob }[] = [];
    for (const img of items) {
      const base = img.file.name.replace(/\.[^.]+$/, '');
      if (tool === 'resize') {
        const c = resizeCanvas(img, w, h, fit);
        out.push({ name: `${base}-${c.width}x${c.height}.${ext(format)}`, blob: await toBlob(c, format, quality) });
      } else if (tool === 'crop') {
        const c = cropCanvas(img, cropX, cropY, cropW, cropH);
        out.push({ name: `${base}-مقصوص.${ext(format)}`, blob: await toBlob(c, format, quality) });
      } else if (tool === 'compress') {
        const c = resizeCanvas(img, img.w, img.h, 'stretch');
        if (targetKB > 0) {
          const r = await compressToTarget(c, targetKB, format);
          out.push({ name: `${base}-مضغوط.${ext(format)}`, blob: r.blob });
        } else {
          out.push({ name: `${base}-مضغوط.${ext(format)}`, blob: await toBlob(c, format, quality) });
        }
      } else if (tool === 'convert') {
        const c = resizeCanvas(img, img.w, img.h, 'stretch');
        out.push({ name: `${base}.${ext(format)}`, blob: await toBlob(c, format, quality) });
      } else if (tool === 'watermark') {
        const c = watermarkCanvas(resizeCanvas(img, img.w, img.h, 'stretch'), { text: wmText, size: wmSize, color: wmColor, opacity: wmOpacity, position: wmPos });
        out.push({ name: `${base}-علامة.${ext(format)}`, blob: await toBlob(c, format, quality) });
      } else {
        const c = adjustCanvas(resizeCanvas(img, img.w, img.h, 'stretch'), { brightness, contrast, saturation, grayscale });
        out.push({ name: `${base}-معدل.${ext(format)}`, blob: await toBlob(c, format, quality) });
      }
    }
    return out;
  }

  async function runAll() {
    setBusy(true); setMsg(null);
    try {
      const results = await processAll();
      if (results.length === 1) {
        download(results[0].blob, results[0].name);
        setMsg({ kind: 'ok', text: `تم — ${results[0].name} (${fmtSize(results[0].blob.size)})` });
      } else {
        const zip = new JSZip();
        results.forEach((r) => zip.file(r.name, r.blob));
        const blob = await zip.generateAsync({ type: 'blob' });
        download(blob, `صور-معالجة-${results.length}.zip`);
        setMsg({ kind: 'ok', text: `تمت معالجة ${ar(results.length)} صورة وتنزيلها في ZIP (${fmtSize(blob.size)}).` });
      }
    } catch (e) {
      setMsg({ kind: 'err', text: 'تعذّرت المعالجة: ' + (e instanceof Error ? e.message : String(e)) });
    } finally { setBusy(false); }
  }

  const groups = [...new Set(PRESETS.map((p) => p.group))];

  return (
    <div className="grid">
      <div className="card" style={{ paddingBottom: 12 }}>
        <div className="row" style={{ gap: 6 }}>
          {TOOLS.map((t) => <button key={t.id} className={'chip' + (tool === t.id ? ' on' : '')} onClick={() => { setTool(t.id); onToolChange?.(t.id); }}>{t.label}</button>)}
        </div>
      </div>

      <Steps current={items.length ? 2 : 1} />
      {msg && <Note kind={msg.kind}>{msg.text}</Note>}

      <Card title="الصور" hint="يمكنك اختيار عدة صور مرة واحدة — كل الأدوات تعمل على الدفعة كاملة.">
        <Dropzone accept="image/*" multiple title="اختر الصور" onFiles={addFiles} />
        {items.length > 0 && (
          <>
            <ul className="filelist">
              {items.map((im, i) => (
                <li key={im.id}>
                  <span className="n">{i + 1}</span>
                  <Thumb file={im.file} className="mini" />
                  <span className="nm">{im.file.name}</span>
                  <span className="muted">{ar(im.w)}×{ar(im.h)} · {fmtSize(im.file.size)}</span>
                  <button title="إزالة" onClick={() => setItems((p) => p.filter((x) => x.id !== im.id))}>×</button>
                </li>
              ))}
            </ul>
            <button className="btn ghost small" style={{ marginTop: 8 }} onClick={() => setItems([])}>تفريغ الكل</button>
          </>
        )}
      </Card>

      {items.length > 0 && (
        <div className="grid two">
          <Card title="الإعدادات" hint="تُطبق على كل الصور المختارة.">
            {tool === 'resize' && (
              <>
                <Field label="مقاسات جاهزة">
                  <select onChange={(e) => {
                    const p = PRESETS[+e.target.value];
                    if (!p) return;
                    setW(p.w); setH(p.h);
                  }} defaultValue="">
                    <option value="" disabled>اختر مقاسًا شائعًا…</option>
                    {groups.map((g) => (
                      <optgroup key={g} label={g}>
                        {PRESETS.map((p, i) => p.group === g ? <option key={p.label} value={i}>{p.label} — {p.w}×{p.h}</option> : null)}
                      </optgroup>
                    ))}
                  </select>
                </Field>
                <div className="row">
                  <div style={{ flex: '1 1 100px' }}><Field label="العرض"><input type="number" min={1} value={w} onChange={(e) => { const v = +e.target.value; setW(v); if (lockRatio && first) setH(Math.round(v * first.h / first.w)); }} /></Field></div>
                  <div style={{ flex: '1 1 100px' }}><Field label="الارتفاع"><input type="number" min={1} value={h} onChange={(e) => { const v = +e.target.value; setH(v); if (lockRatio && first) setW(Math.round(v * first.w / first.h)); }} /></Field></div>
                </div>
                <label className="muted" style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 8 }}>
                  <input type="checkbox" checked={lockRatio} onChange={(e) => setLockRatio(e.target.checked)} /> الحفاظ على النسبة
                </label>
                <Field label="طريقة الملاءمة">
                  <select value={fit} onChange={(e) => setFit(e.target.value as 'contain' | 'cover' | 'stretch')}>
                    <option value="cover">تغطية (بدون فراغات)</option>
                    <option value="contain">احتواء (بدون قص)</option>
                    <option value="stretch">تمديد</option>
                  </select>
                </Field>
              </>
            )}

            {tool === 'crop' && (
              <>
                <p className="muted">القص على الصورة الأولى ({first?.w}×{first?.h}) — تُطبَّق نفس الإحداثيات على الباقي.</p>
                <div className="row">
                  <div style={{ flex: '1 1 90px' }}><Field label="من اليسار"><input type="number" min={0} value={cropX} onChange={(e) => setCropX(+e.target.value)} /></Field></div>
                  <div style={{ flex: '1 1 90px' }}><Field label="من أعلى"><input type="number" min={0} value={cropY} onChange={(e) => setCropY(+e.target.value)} /></Field></div>
                  <div style={{ flex: '1 1 90px' }}><Field label="العرض"><input type="number" min={1} value={cropW} onChange={(e) => setCropW(+e.target.value)} /></Field></div>
                  <div style={{ flex: '1 1 90px' }}><Field label="الارتفاع"><input type="number" min={1} value={cropH} onChange={(e) => setCropH(+e.target.value)} /></Field></div>
                </div>
                <div className="row">
                  {[1, 4 / 5, 1 / 1, 16 / 9].map((r, i) => (
                    <button key={i} className="chip" onClick={() => { if (!first) return; const cw = first.w; setCropX(0); setCropY(0); setCropW(cw); setCropH(Math.round(cw / r)); }}>{['4:5', '4:5', '1:1', '16:9'][i]}</button>
                  ))}
                </div>
              </>
            )}

            {tool === 'compress' && (
              <>
                <Field label={`الجودة: ${ar(Math.round(quality * 100))}٪`}><input type="range" min={0.2} max={0.95} step={0.05} value={quality} onChange={(e) => setQuality(+e.target.value)} /></Field>
                <Field label="أو حدد حجمًا أقصى (ك.ب) — 0 = بدون حد">
                  <input type="number" min={0} value={targetKB} onChange={(e) => setTargetKB(+e.target.value)} />
                </Field>
                {first && <p className="muted">الحجم الأصلي: {fmtSize(first.file.size)}</p>}
              </>
            )}

            {(tool === 'convert' || tool === 'compress' || tool === 'resize' || tool === 'crop' || tool === 'watermark' || tool === 'adjust') && (
              <Field label="صيغة الإخراج">
                <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
                  <option value="image/jpeg">JPG</option>
                  <option value="image/png">PNG</option>
                  <option value="image/webp">WebP</option>
                </select>
              </Field>
            )}

            {tool === 'watermark' && (
              <>
                <Field label="النص"><input type="text" value={wmText} onChange={(e) => setWmText(e.target.value)} /></Field>
                <div className="row">
                  <div style={{ flex: '1 1 130px' }}><Field label={`الحجم: ${ar(wmSize)}٪`}><input type="range" min={2} max={30} value={wmSize} onChange={(e) => setWmSize(+e.target.value)} /></Field></div>
                  <div style={{ flex: '1 1 130px' }}><Field label={`الشفافية: ${ar(Math.round(wmOpacity * 100))}٪`}><input type="range" min={10} max={100} value={Math.round(wmOpacity * 100)} onChange={(e) => setWmOpacity(+e.target.value / 100)} /></Field></div>
                  <div><Field label="اللون"><input type="color" value={wmColor} onChange={(e) => setWmColor(e.target.value)} style={{ width: 48, height: 40, border: 0, background: 'none' }} /></Field></div>
                </div>
                <Field label="الموضع">
                  <select value={wmPos} onChange={(e) => setWmPos(e.target.value as typeof wmPos)}>
                    <option value="bottom">أسفل</option><option value="center">المنتصف</option><option value="top">أعلى</option><option value="tile">متكررة</option>
                  </select>
                </Field>
              </>
            )}

            {tool === 'adjust' && (
              <>
                <Field label={`السطوع: ${ar(brightness)}٪`}><input type="range" min={40} max={160} value={brightness} onChange={(e) => setBrightness(+e.target.value)} /></Field>
                <Field label={`التباين: ${ar(contrast)}٪`}><input type="range" min={40} max={180} value={contrast} onChange={(e) => setContrast(+e.target.value)} /></Field>
                <Field label={`التشبع: ${ar(saturation)}٪`}><input type="range" min={0} max={200} value={saturation} onChange={(e) => setSaturation(+e.target.value)} /></Field>
                <label className="muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input type="checkbox" checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} /> أبيض وأسود
                </label>
              </>
            )}

            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn" disabled={busy} onClick={runAll}>
                {busy ? <span className="spin" /> : '⬇'} معالجة {items.length > 1 ? `الـ${ar(items.length)} صور` : ''} وتنزيل
              </button>
            </div>
          </Card>

          <Card title="معاينة" hint="الصور المرفوعة تظهر كلها في العارض، ثم معاينة النتيجة قبل التنزيل.">
            {urls.length > 0 && <DocViewer pages={urls} />}
            {preview ? <img src={preview} alt="معاينة" style={{ maxWidth: '100%', maxHeight: 420, objectFit: 'contain', borderRadius: 12, border: '1px solid var(--line)' }} />
              : <p className="muted">لا توجد معاينة لهذه الأداة — النتيجة تظهر بعد التنزيل.</p>}
          </Card>
        </div>
      )}
    </div>
  );
}

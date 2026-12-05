import { useEffect, useRef, useState } from 'react';
import { Card, Field, Note, Steps, Thumb } from './ui';
import { buildPayload, contrastRatio, decodeQr, overlayLogo, qrToSvg, renderQr, svgToBlob, type QrData, type QrKind } from '../lib/qr';
import { ar, download } from '../lib/pdf';

const KINDS: { id: QrKind; label: string }[] = [
  { id: 'url', label: 'رابط' },
  { id: 'text', label: 'نص' },
  { id: 'phone', label: 'هاتف' },
  { id: 'wifi', label: 'شبكة Wi-Fi' },
  { id: 'vcard', label: 'بطاقة تواصل' },
  { id: 'email', label: 'بريد' },
  { id: 'whatsapp', label: 'واتساب' },
];

export default function QrTools({ initialKind, onKindChange }: { initialKind?: string; onKindChange?: (id: string) => void }) {
  const [d, setD] = useState<QrData>({
    kind: (initialKind as QrKind) || 'url', url: 'https://basma-khair-admin.vercel.app', text: '', phone: '', email: '', subject: '', body: '',
    ssid: '', password: '', encryption: 'WPA', hidden: false,
    name: '', org: 'جمعية بصمة خير', title: '', mobile: '', address: '', website: '',
  });
  const [size, setSize] = useState(600);
  const [fg, setFg] = useState('#0b5132');
  const [bg, setBg] = useState('#ffffff');
  const [margin, setMargin] = useState(2);
  const [logo, setLogo] = useState<ImageBitmap | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoRatio, setLogoRatio] = useState(0.18);
  const [decoded, setDecoded] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const payload = buildPayload(d);
  const ec = logo ? 'H' : 'Q';
  const ratio = contrastRatio(fg, bg);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!canvasRef.current) return;
      try {
        await renderQr(canvasRef.current, payload, { size, fg, bg, margin, ec });
        if (logo && alive) overlayLogo(canvasRef.current, logo, logoRatio);
        if (alive) setDecoded(null);
      } catch {
        if (alive) setDecoded('');
      }
    })();
    return () => { alive = false; };
  }, [payload, size, fg, bg, margin, logo, logoRatio, ec]);

  function verify() {
    if (!canvasRef.current) return;
    setChecking(true);
    const res = decodeQr(canvasRef.current);
    setDecoded(res === null ? '' : res);
    setChecking(false);
  }

  async function downloadPng() {
    if (!canvasRef.current) return;
    const blob: Blob = await new Promise((res) => canvasRef.current!.toBlob((b) => res(b!), 'image/png'));
    download(blob, `qr-${d.kind}.png`);
  }

  async function downloadSvg() {
    const svg = await qrToSvg(payload, { fg, bg, margin, ec });
    download(svgToBlob(svg), `qr-${d.kind}.svg`);
  }

  const set = <K extends keyof QrData>(k: K, v: QrData[K]) => setD((p) => ({ ...p, [k]: v }));

  return (
    <div className="grid two">
      <Steps current={2} items={['اختر النوع', 'املأ البيانات', 'نزّل الرمز']} />
      <Card title="نوع الرمز والبيانات" hint="اختر النوع واملأ البيانات — الرمز يتحدث تلقائيًا.">
        <div className="row" style={{ gap: 6, marginBottom: 12 }}>
          {KINDS.map((k) => <button key={k.id} className={'chip' + (d.kind === k.id ? ' on' : '')} onClick={() => { set('kind', k.id); onKindChange?.(k.id); }}>{k.label}</button>)}
        </div>

        {d.kind === 'url' && <Field label="الرابط"><input type="text" dir="ltr" value={d.url} onChange={(e) => set('url', e.target.value)} placeholder="https://" /></Field>}
        {d.kind === 'text' && <Field label="النص"><textarea rows={4} value={d.text} onChange={(e) => set('text', e.target.value)} /></Field>}
        {d.kind === 'phone' && <Field label="رقم الهاتف"><input type="text" dir="ltr" value={d.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+20 100 000 0000" /></Field>}
        {d.kind === 'whatsapp' && <Field label="رقم واتساب (بكود الدولة)"><input type="text" dir="ltr" value={d.phone} onChange={(e) => set('phone', e.target.value)} placeholder="201000000000" /></Field>}
        {d.kind === 'email' && (
          <>
            <Field label="البريد"><input type="text" dir="ltr" value={d.email} onChange={(e) => set('email', e.target.value)} /></Field>
            <Field label="الموضوع"><input type="text" value={d.subject} onChange={(e) => set('subject', e.target.value)} /></Field>
            <Field label="نص الرسالة"><textarea rows={2} value={d.body} onChange={(e) => set('body', e.target.value)} /></Field>
          </>
        )}
        {d.kind === 'wifi' && (
          <>
            <Field label="اسم الشبكة (SSID)"><input type="text" value={d.ssid} onChange={(e) => set('ssid', e.target.value)} /></Field>
            <Field label="كلمة المرور"><input type="text" value={d.password} onChange={(e) => set('password', e.target.value)} /></Field>
            <div className="row">
              <div style={{ flex: '1 1 140px' }}><Field label="التشفير"><select value={d.encryption} onChange={(e) => set('encryption', e.target.value as QrData['encryption'])}><option value="WPA">WPA/WPA2</option><option value="WEP">WEP</option><option value="nopass">بدون كلمة مرور</option></select></Field></div>
              <label className="muted" style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 18 }}><input type="checkbox" checked={d.hidden} onChange={(e) => set('hidden', e.target.checked)} /> شبكة مخفية</label>
            </div>
          </>
        )}
        {d.kind === 'vcard' && (
          <>
            <Field label="الاسم"><input type="text" value={d.name} onChange={(e) => set('name', e.target.value)} /></Field>
            <Field label="الجهة"><input type="text" value={d.org} onChange={(e) => set('org', e.target.value)} /></Field>
            <Field label="المسمى الوظيفي"><input type="text" value={d.title} onChange={(e) => set('title', e.target.value)} /></Field>
            <Field label="موبايل"><input type="text" dir="ltr" value={d.mobile} onChange={(e) => set('mobile', e.target.value)} /></Field>
            <Field label="هاتف"><input type="text" dir="ltr" value={d.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
            <Field label="بريد"><input type="text" dir="ltr" value={d.email} onChange={(e) => set('email', e.target.value)} /></Field>
            <Field label="الموقع"><input type="text" dir="ltr" value={d.website} onChange={(e) => set('website', e.target.value)} /></Field>
            <Field label="العنوان"><input type="text" value={d.address} onChange={(e) => set('address', e.target.value)} /></Field>
          </>
        )}
      </Card>

      <Card title="التخصيص والتحميل" hint="حجم كبير + ألوان واضحة = قراءة أفضل. عند إضافة شعار نرفع مستوى تصحيح الخطأ تلقائيًا.">
        <div className="qr-preview">
          <canvas ref={canvasRef} style={{ width: '100%', maxWidth: 380 }} />
        </div>

        <div className="row" style={{ marginTop: 12 }}>
          <div style={{ flex: '1 1 150px' }}><Field label={`المقاس: ${ar(size)}px`}><input type="range" min={200} max={1400} step={50} value={size} onChange={(e) => setSize(+e.target.value)} /></Field></div>
          <div style={{ flex: '1 1 120px' }}><Field label={`الهامش: ${ar(margin)}`}><input type="range" min={0} max={8} value={margin} onChange={(e) => setMargin(+e.target.value)} /></Field></div>
        </div>
        <div className="row">
          <div><Field label="لون الرمز"><input type="color" value={fg} onChange={(e) => setFg(e.target.value)} style={{ width: 52, height: 42, border: 0, background: 'none' }} /></Field></div>
          <div><Field label="الخلفية"><input type="color" value={bg} onChange={(e) => setBg(e.target.value)} style={{ width: 52, height: 42, border: 0, background: 'none' }} /></Field></div>
          <div style={{ flex: '1 1 160px' }}>
            <Field label="شعار في المنتصف (اختياري)">
              <input type="file" accept="image/*" onChange={async (e) => {
                const f = e.target.files?.[0];
                setLogoFile(f || null);
                setLogo(f ? await createImageBitmap(f) : null);
              }} />
            </Field>
          </div>
          {logo && <div style={{ flex: '1 1 140px' }}><Field label={`حجم الشعار: ${ar(Math.round(logoRatio * 100))}٪`}><input type="range" min={0.1} max={0.25} step={0.01} value={logoRatio} onChange={(e) => setLogoRatio(+e.target.value)} /></Field></div>}
        </div>
        {logoFile && (
          <div style={{ marginTop: 10 }}>
            <Thumb file={logoFile} className="preview-img" />
            <p className="muted" style={{ marginTop: 6 }}>الشعار المختار — اضغطه لعرضه كاملاً.</p>
          </div>
        )}

        {ratio < 3 && <Note kind="warn">تباين الألوان ضعيف ({ar(ratio.toFixed(1))}:١) — بعض الكاميرات قد تفشل في قراءة الرمز. الأفضل خلفية فاتحة ورمز غامق.</Note>}

        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn" onClick={downloadPng}>تحميل PNG</button>
          <button className="btn ghost" onClick={downloadSvg}>تحميل SVG</button>
          <button className="btn ghost" onClick={verify}>{checking ? <span className="spin" /> : '✓'} فحص القراءة</button>
        </div>

        {decoded === '' && <Note kind="err">لم نتمكن من قراءة الرمز في الفحص. جرّب لونًا أغمق أو شعارًا أصغر.</Note>}
        {decoded && <Note kind="ok">تم فك الرمز بنجاح ✓ — المحتوى: <span dir="ltr" style={{ wordBreak: 'break-all' }}>{decoded.slice(0, 160)}</span></Note>}
      </Card>
    </div>
  );
}

import { useEffect, useState } from 'react';

/** عارض مستندات: شريط مصغرات + صفحة كبيرة + تنقل وتكبير وتدوير. */
export default function DocViewer({ pages }: { pages: string[] }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [rot, setRot] = useState(0);

  useEffect(() => { setI(0); setZoom(100); setRot(0); }, [pages.length]);

  if (!pages.length) return null;
  const clamp = (n: number) => Math.max(0, Math.min(pages.length - 1, n));
  const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);

  return (
    <div className="dv">
      <div className="dv-stage">
        <div className="dv-view">
          <img
            className="dv-page"
            src={pages[Math.min(i, pages.length - 1)]}
            alt={`صفحة ${i + 1}`}
            style={{ width: `${zoom}%`, transform: `rotate(${rot}deg)` }}
          />
        </div>
        <div className="dv-bar">
          <button className="dvb" title="الصفحة السابقة" onClick={() => setI((v) => clamp(v - 1))} disabled={i === 0}>‹</button>
          <span className="dvn">صفحة {ar(i + 1)} من {ar(pages.length)}</span>
          <button className="dvb" title="الصفحة التالية" onClick={() => setI((v) => clamp(v + 1))} disabled={i === pages.length - 1}>›</button>
          <span className="dvsep" />
          <button className="dvb" title="تصغير" onClick={() => setZoom((z) => Math.max(40, z - 10))}>−</button>
          <span className="dvn" dir="ltr" style={{ unicodeBidi: 'isolate' }}>{ar(zoom)}٪</span>
          <button className="dvb" title="تكبير" onClick={() => setZoom((z) => Math.min(220, z + 10))}>+</button>
          <button className="dvb" title="تدوير العرض" onClick={() => setRot((r) => (r + 90) % 360)}>⟳</button>
          <button className="dvb" title="إعادة الضبط" onClick={() => { setZoom(100); setRot(0); }}>↺</button>
        </div>
      </div>
      <div className="dv-rail">
        {pages.map((p, k) => (
          <button key={k} className={'dv-thumb' + (k === i ? ' on' : '')} onClick={() => setI(k)} title={`صفحة ${k + 1}`}>
            <img src={p} alt={`صفحة ${k + 1}`} />
            <span>{ar(k + 1)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

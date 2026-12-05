import { useCallback, useEffect, useRef, useState } from 'react';
import { ar } from '../lib/pdf';

type Doc = {
  count: number;
  version?: number;
  getPage: (index: number, scale: number) => Promise<string>;
  onMove?: (from: number, to: number) => void;
  onDelete?: (index: number) => void;
  onAdd?: (after: number) => void;
};

/** عارض مستندات: شريط مصغرات (سحب للترتيب) + صفحة بدقة عالية + تنقل وتكبير وتدوير. */
export default function DocViewer({ pages, doc }: { pages?: string[]; doc?: Doc }) {
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [rot, setRot] = useState(0);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [main, setMain] = useState('');
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const cache = useRef<Map<string, string>>(new Map());

  const count = doc ? doc.count : (pages?.length || 0);
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

  const getPage = useCallback(async (index: number, scale: number) => {
    if (!doc) return pages?.[index] || '';
    const key = `${index}@${scale.toFixed(2)}`;
    const hit = cache.current.get(key);
    if (hit) return hit;
    const url = await doc.getPage(index, scale);
    cache.current.set(key, url);
    return url;
  }, [doc, pages]);

  useEffect(() => { setI(0); setZoom(100); setRot(0); cache.current.clear(); }, [count, doc?.version]);

  // مصغرات
  useEffect(() => {
    let alive = true;
    (async () => {
      const out: string[] = [];
      for (let k = 0; k < count; k++) {
        try { out.push(await getPage(k, 0.45 * dpr)); } catch { out.push(''); }
        if (!alive) return;
        setThumbs([...out]);
      }
    })();
    return () => { alive = false; };
  }, [count, doc?.version, getPage, dpr]);

  // الصفحة الكبيرة بدقة تناسب التكبير
  useEffect(() => {
    if (!count) return;
    let alive = true;
    const scale = Math.min(4, Math.max(0.6, 1.3 * dpr * (zoom / 100)));
    const t = setTimeout(async () => {
      try {
        const url = await getPage(Math.min(i, count - 1), scale);
        if (alive) setMain(url);
      } catch { /* ignore */ }
    }, 180);
    return () => { alive = false; clearTimeout(t); };
  }, [i, zoom, count, getPage, dpr, doc?.version]);

  if (!count) return null;
  const clamp = (n: number) => Math.max(0, Math.min(count - 1, n));
  const go = (n: number) => setI(clamp(n));

  const canEdit = !!doc && (!!doc.onMove || !!doc.onDelete || !!doc.onAdd);

  return (
    <div className="dv">
      <div className="dv-stage">
        <div className="dv-view">
          {main
            ? <img className="dv-page" src={main} alt={`صفحة ${i + 1}`} style={{ width: `${zoom}%`, transform: `rotate(${rot}deg)` }} />
            : <span className="muted" style={{ padding: 24 }}>جارٍ تحضير الصفحة…</span>}
        </div>
        <div className="dv-bar">
          <button className="dvb" title="الصفحة السابقة" onClick={() => go(i - 1)} disabled={i === 0}>‹</button>
          <span className="dvn">صفحة {ar(i + 1)} من {ar(count)}</span>
          <button className="dvb" title="الصفحة التالية" onClick={() => go(i + 1)} disabled={i === count - 1}>›</button>
          <span className="dvsep" />
          <button className="dvb" title="تصغير" onClick={() => setZoom((z) => Math.max(40, z - 10))}>−</button>
          <span className="dvn" dir="ltr" style={{ unicodeBidi: 'isolate' }}>{ar(zoom)}٪</span>
          <button className="dvb" title="تكبير" onClick={() => setZoom((z) => Math.min(300, z + 10))}>+</button>
          <button className="dvb" title="تدوير العرض" onClick={() => setRot((r) => (r + 90) % 360)}>⟳</button>
          <button className="dvb" title="إعادة الضبط" onClick={() => { setZoom(100); setRot(0); }}>↺</button>
          {canEdit && doc?.onAdd && <>
            <span className="dvsep" />
            <button className="dvb" title="إضافة صفحة بيضاء بعد الحالية" onClick={() => { doc.onAdd!(i + 1); }}>+ صفحة</button>
          </>}
          {canEdit && doc?.onDelete && count > 1 && <>
            <button className="dvb" title="حذف الصفحة الحالية" style={{ color: '#b3261e' }} onClick={() => { doc.onDelete!(i); go(i - 1); }}>🗑 حذف</button>
          </>}
        </div>
      </div>

      <div className="dv-rail">
        {thumbs.map((p, k) => (
          <button
            key={k}
            className={'dv-thumb' + (k === i ? ' on' : '') + (dragOver === k && dragFrom !== null && dragFrom !== k ? ' drop' : '')}
            onClick={() => setI(k)}
            title={`صفحة ${k + 1}`}
            draggable={!!doc?.onMove}
            onDragStart={() => setDragFrom(k)}
            onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
            onDragOver={(e) => { if (dragFrom !== null) { e.preventDefault(); setDragOver(k); } }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragFrom !== null && dragFrom !== k && doc?.onMove) doc.onMove(dragFrom, k);
              setDragFrom(null); setDragOver(null);
            }}
          >
            {p ? <img src={p} alt={`صفحة ${k + 1}`} draggable={false} /> : <span className="dv-ph" />}
            <span>{ar(k + 1)}</span>
          </button>
        ))}
        {doc?.onAdd && (
          <button className="dv-add" title="إضافة صفحة بيضاء في النهاية" onClick={() => doc.onAdd!(count)}>+</button>
        )}
      </div>
    </div>
  );
}

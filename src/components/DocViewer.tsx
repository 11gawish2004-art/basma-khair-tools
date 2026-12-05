import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ar } from '../lib/pdf';

type Doc = {
  ids: string[];
  getPage: (id: string, scale: number) => Promise<string>;
  onMove?: (from: number, to: number) => void;
  onDelete?: (index: number) => void;
  onAdd?: (after: number) => void;
};

const THUMB_CONCURRENCY = 3;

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

  const ids = useMemo(() => (doc ? doc.ids : (pages || []).map((_, k) => `p${k}`)), [doc, pages]);
  const idsKey = ids.join('|');
  const idsRef = useRef(ids);
  idsRef.current = ids;
  const count = ids.length;
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

  const pageMap = useMemo(() => {
    if (doc) return null;
    const m = new Map<string, string>();
    (pages || []).forEach((u, k) => m.set(`p${k}`, u));
    return m;
  }, [doc, pages]);

  const getPage = useCallback(async (id: string, scale: number) => {
    const key = `${id}@${scale.toFixed(2)}`;
    const hit = cache.current.get(key);
    if (hit) return hit;
    const url = doc ? await doc.getPage(id, scale) : pageMap?.get(id) || '';
    cache.current.set(key, url);
    return url;
  }, [doc, pageMap]);

  const thumbScale = 0.5 * dpr;

  // حافظ على الصفحة الحالية داخل الحدود بعد الحذف/الإضافة
  useEffect(() => {
    setI((v) => Math.min(v, Math.max(0, count - 1)));
  }, [count]);

  // مصغرات: تُرسم بالتوازي وتُحدَّث الواجهة مرة واحدة لكل إطار، والمصغرة المحفوظة لا تُعاد
  useEffect(() => {
    let alive = true;
    const list = idsRef.current;
    const out = list.map((id) => cache.current.get(`${id}@${thumbScale.toFixed(2)}`) || '');
    setThumbs(out.slice());
    let next = 0;
    let queued = false;
    const flush = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (alive) setThumbs(out.slice());
      });
    };
    const worker = async () => {
      while (alive) {
        const k = next++;
        if (k >= list.length) return;
        if (out[k]) continue;
        try { out[k] = await getPage(list[k], thumbScale); } catch { out[k] = ''; }
        if (!alive) return;
        flush();
      }
    };
    for (let w = 0; w < Math.min(THUMB_CONCURRENCY, list.length); w++) void worker();
    return () => { alive = false; };
  }, [idsKey, thumbScale, getPage]);

  // الصفحة الكبيرة بدقة تناسب التكبير + تحضير الصفحتين المجاورتين مسبقًا
  useEffect(() => {
    if (!count) return;
    let alive = true;
    const idx = Math.min(i, count - 1);
    const scale = Math.min(4, Math.max(0.6, 1.3 * dpr * (zoom / 100)));
    const id = idsRef.current[idx];
    if (!id) return;
    const cached = cache.current.get(`${id}@${scale.toFixed(2)}`);
    if (cached) {
      setMain(cached);
      void prefetch(idx, scale);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const url = await getPage(id, scale);
        if (alive) setMain(url);
      } catch { /* ignore */ }
      if (alive) void prefetch(idx, scale);
    }, 30);
    const prefetch = async (at: number, s: number) => {
      for (const n of [at + 1, at - 1]) {
        const pid = idsRef.current[n];
        if (!pid) continue;
        if (cache.current.get(`${pid}@${s.toFixed(2)}`)) continue;
        try { await getPage(pid, s); } catch { /* ignore */ }
        if (!alive) return;
      }
    };
    return () => { alive = false; clearTimeout(t); };
  }, [i, zoom, idsKey, dpr, count, getPage]);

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
            key={ids[k]}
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

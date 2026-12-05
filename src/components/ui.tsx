import { useEffect, useRef, useState, type ReactNode } from 'react';

export function Dropzone({ accept, multiple, onFiles, title, sub }: {
  accept: string; multiple?: boolean; onFiles: (files: File[]) => void; title: string; sub?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [hot, setHot] = useState(false);
  return (
    <div
      className={'drop' + (hot ? ' hot' : '')}
      onClick={() => input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setHot(true); }}
      onDragLeave={() => setHot(false)}
      onDrop={(e) => {
        e.preventDefault(); setHot(false);
        onFiles(Array.from(e.dataTransfer.files).filter((f) => matches(f, accept)));
      }}
    >
      <b>{title}</b>
      <span>{sub || 'اضغط للاختيار أو اسحب الملفات هنا'}</span>
      <input
        ref={input} type="file" accept={accept} multiple={multiple} hidden
        onChange={(e) => { onFiles(Array.from(e.target.files || []).filter((f) => matches(f, accept))); e.target.value = ''; }}
      />
    </div>
  );
}

function matches(f: File, accept: string): boolean {
  if (!accept || accept === '*') return true;
  return accept.split(',').some((rule) => {
    const r = rule.trim();
    if (r.startsWith('.')) return f.name.toLowerCase().endsWith(r.toLowerCase());
    if (r.endsWith('/*')) return f.type.startsWith(r.slice(0, -1));
    return f.type === r;
  });
}

export function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card">
      <h3>{title}</h3>
      {hint && <p className="hint">{hint}</p>}
      {children}
    </section>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <label className="f">{label}</label>
      {children}
    </div>
  );
}

export function Note({ kind, children }: { kind: 'ok' | 'warn' | 'err'; children: ReactNode }) {
  return <div className={'note ' + kind}>{children}</div>;
}

export function Zoom({ src, alt, className }: { src: string; alt?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <img src={src} alt={alt || ''} className={className} style={{ cursor: 'zoom-in' }} onClick={() => setOpen(true)} />
      {open && (
        <div className="lb" onClick={() => setOpen(false)}>
          <img src={src} alt={alt || ''} />
        </div>
      )}
    </>
  );
}

export function Thumb({ file, className }: { file: File; className?: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setSrc(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return src ? <Zoom src={src} alt={file.name} className={className} /> : null;
}

export function Steps({ current, items = ['ارفع الملف', 'عدّل الإعدادات', 'نزّل النتيجة'] }: { current: number; items?: string[] }) {
  return (
    <ol className="steps">
      {items.map((t, i) => (
        <li key={t} className={i + 1 === current ? 'on' : i + 1 < current ? 'done' : ''}>
          <span>{i + 1}</span>{t}
        </li>
      ))}
    </ol>
  );
}

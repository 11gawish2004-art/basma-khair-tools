import { useState } from 'react';
import Home from './components/Home';
import PdfTools from './components/PdfTools';
import ImageTools from './components/ImageTools';
import QrTools from './components/QrTools';
import { GROUPS, itemOf, type Tab } from './catalog';

type View = { kind: 'home' } | { kind: 'tool'; tab: Tab; id: string };

export default function App() {
  const [view, setView] = useState<View>({ kind: 'home' });
  const [toolId, setToolId] = useState('merge');

  const open = (tab: Tab, id: string) => {
    setToolId(id);
    setView({ kind: 'tool', tab, id });
    window.scrollTo({ top: 0 });
  };
  const current = view.kind === 'tool' ? itemOf(view.tab, toolId) : undefined;

  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="brand">
            <img src={`${import.meta.env.BASE_URL}logo.jpg`} alt="شعار جمعية بصمة خير" onClick={() => setView({ kind: 'home' })} style={{ cursor: 'pointer' }} />
            <div>
              <h1 onClick={() => setView({ kind: 'home' })} style={{ cursor: 'pointer' }}>مكتبة بصمة خير</h1>
              <p>أدوات PDF والصور ورموز QR — مجانية وبلا حدود</p>
            </div>
          </div>
          <div className="privacy">
            <span>🔒</span>
            <span>
              كل المعالجة تتم داخل متصفحك. ملفاتك <b>لا تُرفع ولا تُرسل</b> لأي سيرفر، ولا يتم تخزين أي شيء.
              يمكنك قطع الإنترنت بعد فتح الصفحة واستخدام كل الأدوات.
            </span>
          </div>
          <div className="tabs">
            <button className={'tab' + (view.kind === 'home' ? ' on' : '')} onClick={() => setView({ kind: 'home' })}>🏠 كل الأدوات</button>
            {GROUPS.map((g) => (
              <button
                key={g.tab}
                className={'tab' + (view.kind === 'tool' && view.tab === g.tab ? ' on' : '')}
                onClick={() => open(g.tab, g.first)}
              >
                {g.icon} {g.title}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main>
        <div className="wrap">
          {view.kind === 'home' && <Home onPick={open} />}
          {view.kind === 'tool' && (
            <>
              <div className="toolbar">
                <button className="btn ghost small" onClick={() => setView({ kind: 'home' })}>→ كل الأدوات</button>
                <div className="ttl">
                  <h2>{current?.label}</h2>
                  <p>{current?.desc}</p>
                </div>
              </div>
              {view.tab === 'pdf' && <PdfTools key={'pdf-' + view.id} initialTool={view.id} onToolChange={setToolId} />}
              {view.tab === 'img' && <ImageTools key={'img-' + view.id} initialTool={view.id} onToolChange={setToolId} />}
              {view.tab === 'qr' && <QrTools key={'qr-' + view.id} initialKind={view.id} onKindChange={setToolId} />}
            </>
          )}
        </div>
      </main>

      <footer>
        <div className="wrap">
          مكتبة بصمة خير — جمعية بصمة خير
          <br />
          تعمل بمكتبات مفتوحة المصدر: pdf-lib · pdf.js · JSZip · qrcode · jsQR
          <br />
          لا تتبّع، لا إعلانات، ولا حسابات.
        </div>
      </footer>
    </>
  );
}

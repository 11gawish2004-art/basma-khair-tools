import { useState } from 'react';
import PdfTools from './components/PdfTools';
import ImageTools from './components/ImageTools';
import QrTools from './components/QrTools';

type Tab = 'pdf' | 'img' | 'qr';

export default function App() {
  const [tab, setTab] = useState<Tab>('pdf');
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="brand">
            <img src={`${import.meta.env.BASE_URL}logo.jpg`} alt="شعار جمعية بصمة خير" />
            <div>
              <h1>مكتبة بصمة خير</h1>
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
            <button className={'tab' + (tab === 'pdf' ? ' on' : '')} onClick={() => setTab('pdf')}>📄 أدوات PDF</button>
            <button className={'tab' + (tab === 'img' ? ' on' : '')} onClick={() => setTab('img')}>🖼️ أدوات الصور</button>
            <button className={'tab' + (tab === 'qr' ? ' on' : '')} onClick={() => setTab('qr')}>🔗 رموز QR</button>
          </div>
        </div>
      </header>
      <main>
        <div className="wrap">
          {tab === 'pdf' && <PdfTools />}
          {tab === 'img' && <ImageTools />}
          {tab === 'qr' && <QrTools />}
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

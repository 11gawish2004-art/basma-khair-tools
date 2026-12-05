import QRCode from 'qrcode';
import jsQR from 'jsqr';

export type QrKind = 'url' | 'text' | 'phone' | 'wifi' | 'vcard' | 'email' | 'whatsapp';

export type QrData = {
  kind: QrKind;
  url: string; text: string; phone: string; email: string; subject: string; body: string;
  ssid: string; password: string; encryption: 'WPA' | 'WEP' | 'nopass'; hidden: boolean;
  name: string; org: string; title: string; mobile: string; address: string; website: string;
};

export function escapeWifi(s: string): string {
  return s.replace(/([\\;,:"])/g, '\\$1');
}

export function buildPayload(d: QrData): string {
  switch (d.kind) {
    case 'url': return d.url.trim() || 'https://';
    case 'text': return d.text;
    case 'phone': return 'tel:' + d.phone.replace(/\s+/g, '');
    case 'whatsapp': return 'https://wa.me/' + d.phone.replace(/\D/g, '');
    case 'email': {
      const q = new URLSearchParams();
      if (d.subject) q.set('subject', d.subject);
      if (d.body) q.set('body', d.body);
      const qs = q.toString();
      return 'mailto:' + d.email + (qs ? '?' + qs : '');
    }
    case 'wifi':
      return `WIFI:T:${d.encryption};S:${escapeWifi(d.ssid)};${d.encryption !== 'nopass' ? `P:${escapeWifi(d.password)};` : ''}${d.hidden ? 'H:true;' : ''};`;
    case 'vcard': {
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${d.name}`];
      if (d.org) lines.push(`ORG:${d.org}`);
      if (d.title) lines.push(`TITLE:${d.title}`);
      if (d.phone) lines.push(`TEL;TYPE=WORK,VOICE:${d.phone}`);
      if (d.mobile) lines.push(`TEL;TYPE=CELL:${d.mobile}`);
      if (d.email) lines.push(`EMAIL:${d.email}`);
      if (d.website) lines.push(`URL:${d.website}`);
      if (d.address) lines.push(`ADR:;;${d.address.replace(/\n/g, ' ')};;;;`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }
    default: return d.text;
  }
}

export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const h = hex.replace('#', '');
    const v = [0, 2, 4].map((i) => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const l1 = lum(a);
  const l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export async function renderQr(canvas: HTMLCanvasElement, payload: string, opts: { size: number; fg: string; bg: string; margin: number; ec: 'L' | 'M' | 'Q' | 'H' }) {
  await QRCode.toCanvas(canvas, payload, {
    width: opts.size,
    margin: opts.margin,
    errorCorrectionLevel: opts.ec,
    color: { dark: opts.fg, light: opts.bg },
  });
}

export async function qrToSvg(payload: string, opts: { fg: string; bg: string; margin: number; ec: 'L' | 'M' | 'Q' | 'H' }): Promise<string> {
  return QRCode.toString(payload, {
    type: 'svg',
    margin: opts.margin,
    errorCorrectionLevel: opts.ec,
    color: { dark: opts.fg, light: opts.bg },
  });
}

export function overlayLogo(canvas: HTMLCanvasElement, logo: ImageBitmap, ratio: number) {
  const ctx = canvas.getContext('2d')!;
  const s = Math.round(canvas.width * ratio);
  const x = (canvas.width - s) / 2;
  const y = (canvas.height - s) / 2;
  const pad = Math.round(s * 0.08);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - pad, y - pad, s + pad * 2, s + pad * 2);
  ctx.drawImage(logo, x, y, s, s);
}

export function decodeQr(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext('2d')!;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const res = jsQR(data.data, data.width, data.height);
  return res ? res.data : null;
}

export function svgToBlob(svg: string): Blob {
  return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
}

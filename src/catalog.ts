export type Tab = 'pdf' | 'img' | 'qr';

export type Item = { id: string; tab: Tab; label: string; desc: string; icon: string; tone: number };

export const GROUPS: { tab: Tab; title: string; sub: string; icon: string; first: string }[] = [
  { tab: 'pdf', title: 'أدوات PDF', sub: 'دمج، تقسيم، ترتيب، علامة مائية، ترقيم، تحويل — وكل شيء داخل المتصفح.', icon: '📄', first: 'merge' },
  { tab: 'img', title: 'أدوات الصور', sub: 'قص، ضغط، تغيير مقاس، تحويل صيغة، علامة مائية وسطوع وتباين.', icon: '🖼️', first: 'resize' },
  { tab: 'qr', title: 'رموز QR', sub: 'روابط، نصوص، واتساب، شبكة Wi-Fi، بطاقة تواصل — مع شعار الجمعية.', icon: '🔗', first: 'url' },
];

export const ITEMS: Item[] = [
  { id: 'merge', tab: 'pdf', label: 'دمج ملفات PDF', desc: 'ضم عدة ملفات في ملف واحد بترتيب تختاره.', icon: '🔗', tone: 0 },
  { id: 'split', tab: 'pdf', label: 'استخراج / تقسيم', desc: 'اسحب صفحات محددة أو قسّم الملف لملفات منفصلة.', icon: '✂️', tone: 1 },
  { id: 'delete', tab: 'pdf', label: 'حذف صفحات', desc: 'احذف الصفحات غير المطلوبة من الملف.', icon: '🗑️', tone: 2 },
  { id: 'rotate', tab: 'pdf', label: 'تدوير الصفحات', desc: 'أدر الصفحات المقلوبة أو الأفقية.', icon: '🔄', tone: 3 },
  { id: 'reorder', tab: 'pdf', label: 'ترتيب الصفحات', desc: 'غيّر ترتيب الصفحات بالسحب أو بالأسهم.', icon: '🔀', tone: 4 },
  { id: 'img2pdf', tab: 'pdf', label: 'صور إلى PDF', desc: 'حوّل صور JPG وPNG إلى ملف PDF واحد.', icon: '🖼️', tone: 5 },
  { id: 'watermark', tab: 'pdf', label: 'علامة مائية', desc: 'ضع اسم الجمعية أو أي نص شفاف على الصفحات.', icon: '💧', tone: 0 },
  { id: 'numbers', tab: 'pdf', label: 'ترقيم الصفحات', desc: 'أضف أرقام الصفحات أسفل الملف.', icon: '🔢', tone: 1 },
  { id: 'text', tab: 'pdf', label: 'إضافة نص', desc: 'اكتب نصًا عربيًا أو إنجليزيًا على صفحة.', icon: '✍️', tone: 2 },
  { id: 'stamp', tab: 'pdf', label: 'صورة أو توقيع', desc: 'ضع صورة التوقيع أو الختم على الصفحة.', icon: '🖊️', tone: 3 },
  { id: 'meta', tab: 'pdf', label: 'بيانات الملف', desc: 'عنوان الملف واسم الجهة والكلمات المفتاحية.', icon: '🏷️', tone: 4 },
  { id: 'pdf2img', tab: 'pdf', label: 'PDF إلى صور', desc: 'حوّل كل صفحة إلى صورة PNG أو JPG.', icon: '📷', tone: 5 },

  { id: 'resize', tab: 'img', label: 'تغيير المقاس', desc: 'مقاسات جاهزة أو عرض وارتفاع تختارهما.', icon: '📐', tone: 0 },
  { id: 'crop', tab: 'img', label: 'قص الصور', desc: 'حدد الجزء المطلوب من الصورة.', icon: '🎯', tone: 1 },
  { id: 'compress', tab: 'img', label: 'ضغط الصور', desc: 'قلل حجم الصورة مع الحفاظ على الوضوح.', icon: '🗜️', tone: 2 },
  { id: 'convert', tab: 'img', label: 'تحويل الصيغة', desc: 'JPG وPNG وWebP من وإلى.', icon: '🔁', tone: 3 },
  { id: 'watermark', tab: 'img', label: 'علامة مائية على صورة', desc: 'اسم أو نص على الصورة بموضع تختاره.', icon: '💧', tone: 4 },
  { id: 'adjust', tab: 'img', label: 'سطوع وتباين', desc: 'تعديل الإضاءة والألوان والتشبع.', icon: '🌗', tone: 5 },

  { id: 'url', tab: 'qr', label: 'رابط', desc: 'رابط موقع أو نموذج أو صفحة.', icon: '🔗', tone: 0 },
  { id: 'text', tab: 'qr', label: 'نص', desc: 'أي نص أو رسالة قصيرة.', icon: '📝', tone: 1 },
  { id: 'phone', tab: 'qr', label: 'هاتف', desc: 'رقم يُفتح للاتصال بضغطة.', icon: '📞', tone: 2 },
  { id: 'wifi', tab: 'qr', label: 'شبكة Wi-Fi', desc: 'اسم الشبكة وكلمة المرور.', icon: '📶', tone: 3 },
  { id: 'vcard', tab: 'qr', label: 'بطاقة تواصل', desc: 'بياناتك تُحفظ في جهة الاتصال.', icon: '👤', tone: 4 },
  { id: 'email', tab: 'qr', label: 'بريد', desc: 'رسالة جاهزة للبريد الإلكتروني.', icon: '✉️', tone: 5 },
  { id: 'whatsapp', tab: 'qr', label: 'واتساب', desc: 'فتح محادثة واتساب مباشرة.', icon: '💬', tone: 0 },
];

export const itemOf = (tab: Tab, id: string) => ITEMS.find((i) => i.tab === tab && i.id === id);

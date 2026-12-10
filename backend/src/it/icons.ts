/**
 * Icon & Menu Quiz-ийн дүрс. Дүрсийг lucide-react (ISC лиценз)-ийн ерөнхий дүрслэлээр зурна —
 * Microsoft-ын жинхэнэ дүрс биш, түгээмэл утгыг таниулах сургалтын дүрслэл.
 */
export type IconGroup = 'edit' | 'format' | 'insert' | 'file' | 'system' | 'net';

export interface IconItem {
  icon: string;
  mn: string;
  en: string;
  group: IconGroup;
  chapter: string;
}

export const ICONS: IconItem[] = [
  { icon: 'Save', mn: 'Хадгалах', en: 'Save', group: 'file', chapter: 'word' },
  { icon: 'Printer', mn: 'Хэвлэх', en: 'Print', group: 'file', chapter: 'pdf-print-scan' },
  { icon: 'FolderOpen', mn: 'Файл нээх', en: 'Open', group: 'file', chapter: 'files-folders' },
  { icon: 'Undo2', mn: 'Буцаах', en: 'Undo', group: 'edit', chapter: 'word' },
  { icon: 'Redo2', mn: 'Дахин хийх', en: 'Redo', group: 'edit', chapter: 'word' },
  { icon: 'Scissors', mn: 'Таслах', en: 'Cut', group: 'edit', chapter: 'word' },
  { icon: 'Copy', mn: 'Хуулах', en: 'Copy', group: 'edit', chapter: 'word' },
  { icon: 'ClipboardPaste', mn: 'Буулгах', en: 'Paste', group: 'edit', chapter: 'word' },
  { icon: 'Search', mn: 'Хайх', en: 'Find', group: 'edit', chapter: 'word' },
  { icon: 'Paintbrush', mn: 'Формат хуулагч (Format Painter)', en: 'Format Painter', group: 'edit', chapter: 'word' },
  { icon: 'Bold', mn: 'Тод болгох', en: 'Bold', group: 'format', chapter: 'word' },
  { icon: 'Italic', mn: 'Налуу болгох', en: 'Italic', group: 'format', chapter: 'word' },
  { icon: 'Underline', mn: 'Доогуур зураас', en: 'Underline', group: 'format', chapter: 'word' },
  { icon: 'Strikethrough', mn: 'Дундуур зураас', en: 'Strikethrough', group: 'format', chapter: 'word' },
  { icon: 'Subscript', mn: 'Доод индекс', en: 'Subscript', group: 'format', chapter: 'word' },
  { icon: 'Superscript', mn: 'Дээд индекс', en: 'Superscript', group: 'format', chapter: 'word' },
  { icon: 'Highlighter', mn: 'Тодруулах өнгө', en: 'Text Highlight Color', group: 'format', chapter: 'word' },
  { icon: 'AlignLeft', mn: 'Зүүн тийш тэгшлэх', en: 'Align Left', group: 'format', chapter: 'word' },
  { icon: 'AlignCenter', mn: 'Голлуулах', en: 'Center', group: 'format', chapter: 'word' },
  { icon: 'AlignRight', mn: 'Баруун тийш тэгшлэх', en: 'Align Right', group: 'format', chapter: 'word' },
  { icon: 'AlignJustify', mn: 'Хоёр талд тэгшлэх', en: 'Justify', group: 'format', chapter: 'word' },
  { icon: 'List', mn: 'Тэмдэгт жагсаалт', en: 'Bullets', group: 'format', chapter: 'word' },
  { icon: 'ListOrdered', mn: 'Дугаарласан жагсаалт', en: 'Numbering', group: 'format', chapter: 'word' },
  { icon: 'Pilcrow', mn: 'Догол мөрийн тэмдэг харуулах', en: 'Show/Hide ¶', group: 'format', chapter: 'word' },
  { icon: 'WrapText', mn: 'Текст ороох (Wrap Text)', en: 'Wrap Text', group: 'format', chapter: 'excel' },
  { icon: 'Merge', mn: 'Нүд нэгтгэх', en: 'Merge & Center', group: 'format', chapter: 'excel' },
  { icon: 'Percent', mn: 'Хувийн формат', en: 'Percent Style', group: 'format', chapter: 'excel' },
  { icon: 'Sigma', mn: 'Автомат нийлбэр (AutoSum)', en: 'AutoSum', group: 'insert', chapter: 'excel' },
  { icon: 'Filter', mn: 'Шүүлтүүр', en: 'Filter', group: 'edit', chapter: 'excel' },
  { icon: 'ArrowUpDown', mn: 'Эрэмбэлэх', en: 'Sort', group: 'edit', chapter: 'excel' },
  { icon: 'ChartColumn', mn: 'Баганан график', en: 'Column Chart', group: 'insert', chapter: 'excel' },
  { icon: 'ChartPie', mn: 'Дугуй график', en: 'Pie Chart', group: 'insert', chapter: 'excel' },
  { icon: 'Table', mn: 'Хүснэгт оруулах', en: 'Table', group: 'insert', chapter: 'word' },
  { icon: 'Image', mn: 'Зураг оруулах', en: 'Pictures', group: 'insert', chapter: 'word' },
  { icon: 'Link', mn: 'Холбоос оруулах', en: 'Link', group: 'insert', chapter: 'word' },
  { icon: 'Paperclip', mn: 'Файл хавсаргах', en: 'Attach File', group: 'net', chapter: 'email' },
  { icon: 'Reply', mn: 'Хариулах', en: 'Reply', group: 'net', chapter: 'email' },
  { icon: 'ReplyAll', mn: 'Бүгдэд хариулах', en: 'Reply All', group: 'net', chapter: 'email' },
  { icon: 'Forward', mn: 'Дамжуулах', en: 'Forward', group: 'net', chapter: 'email' },
  { icon: 'Send', mn: 'Илгээх', en: 'Send', group: 'net', chapter: 'email' },
  { icon: 'Inbox', mn: 'Ирсэн захидал', en: 'Inbox', group: 'net', chapter: 'email' },
  { icon: 'Trash2', mn: 'Устгах', en: 'Delete', group: 'system', chapter: 'files-folders' },
  { icon: 'Settings', mn: 'Тохиргоо', en: 'Settings', group: 'system', chapter: 'windows' },
  { icon: 'Lock', mn: 'Түгжих', en: 'Lock', group: 'system', chapter: 'security' },
  { icon: 'Wifi', mn: 'Утасгүй сүлжээ (Wi-Fi)', en: 'Wi-Fi', group: 'system', chapter: 'networks' },
  { icon: 'Bluetooth', mn: 'Bluetooth', en: 'Bluetooth', group: 'system', chapter: 'networks' },
  { icon: 'Usb', mn: 'USB', en: 'USB', group: 'system', chapter: 'hardware' },
  { icon: 'Download', mn: 'Татаж авах', en: 'Download', group: 'net', chapter: 'internet' },
  { icon: 'Upload', mn: 'Байршуулах', en: 'Upload', group: 'net', chapter: 'internet' },
  { icon: 'RefreshCw', mn: 'Дахин ачаалах', en: 'Refresh', group: 'net', chapter: 'internet' },
  { icon: 'Star', mn: 'Дуртай / Bookmark-д нэмэх', en: 'Favorite', group: 'net', chapter: 'internet' },
  { icon: 'Power', mn: 'Асаах / унтраах', en: 'Power', group: 'system', chapter: 'windows' },
  { icon: 'Volume2', mn: 'Дууны түвшин', en: 'Volume', group: 'system', chapter: 'windows' },
  { icon: 'ZoomIn', mn: 'Томруулах', en: 'Zoom In', group: 'system', chapter: 'windows' },
  { icon: 'Archive', mn: 'Архивлах', en: 'Archive', group: 'file', chapter: 'e-records' },
  { icon: 'Projector', mn: 'Проектор / слайд шоу', en: 'Slide Show', group: 'insert', chapter: 'powerpoint' }
];

/** Тоног төхөөрөмжийн ангилал (2-р бүлгийн асуултад). */
export const DEVICES: { name: string; kind: 'input' | 'output' | 'io' | 'storage' }[] = [
  { name: 'Гар (keyboard)', kind: 'input' },
  { name: 'Хулгана', kind: 'input' },
  { name: 'Сканнер', kind: 'input' },
  { name: 'Микрофон', kind: 'input' },
  { name: 'Вэбкамер', kind: 'input' },
  { name: 'Тачпад', kind: 'input' },
  { name: 'Баркод уншигч', kind: 'input' },
  { name: 'Хурууны хээ уншигч', kind: 'input' },
  { name: 'Дэлгэц (монитор)', kind: 'output' },
  { name: 'Хэвлэгч', kind: 'output' },
  { name: 'Чанга яригч', kind: 'output' },
  { name: 'Проектор', kind: 'output' },
  { name: 'Чихэвч (микрофонгүй)', kind: 'output' },
  { name: 'Плоттер', kind: 'output' },
  { name: 'Мэдрэгчтэй дэлгэц', kind: 'io' },
  { name: 'Олон үйлдэлт хэвлэгч (хэвлэх + скан)', kind: 'io' },
  { name: 'Микрофонтой чихэвч (headset)', kind: 'io' },
  { name: 'Хатуу диск (HDD)', kind: 'storage' },
  { name: 'SSD', kind: 'storage' },
  { name: 'Флаш диск', kind: 'storage' },
  { name: 'Санах ойн карт (SD)', kind: 'storage' },
  { name: 'DVD диск', kind: 'storage' }
];

export const DEVICE_KIND_LABEL = { input: 'Оролтын төхөөрөмж', output: 'Гаралтын төхөөрөмж', io: 'Оролт-гаралтын төхөөрөмж', storage: 'Хадгалах төхөөрөмж' } as const;

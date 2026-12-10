/**
 * Гарын товчлолын сан. Microsoft Support-ын "Keyboard shortcuts in Windows / Word / Excel / PowerPoint"
 * болон Google Chrome, Microsoft Edge-ийн албан ёсны товчлолын жагсаалттай тулгав.
 * Монгол/англи keyboard layout-тай Windows 10, 11 болон Microsoft 365 хувилбарт тохирно.
 */
export type ShortcutApp = 'windows' | 'word' | 'excel' | 'powerpoint' | 'browser';

export interface Shortcut {
  id: string;
  app: ShortcutApp;
  keys: string;
  action: string;
  mn: string;
  example?: string;
  note?: string;
}

export const SHORTCUT_APPS: Record<ShortcutApp, { label: string; source: { title: string; url: string } }> = {
  windows: {
    label: 'Windows',
    source: { title: 'Microsoft Support — Keyboard shortcuts in Windows', url: 'https://support.microsoft.com/en-us/windows/keyboard-shortcuts-in-windows-dcc61a57-8ff0-cffe-9796-cb9706c75eec' }
  },
  word: {
    label: 'Word',
    source: { title: 'Microsoft Support — Keyboard shortcuts in Word', url: 'https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2' }
  },
  excel: {
    label: 'Excel',
    source: { title: 'Microsoft Support — Keyboard shortcuts in Excel', url: 'https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-excel-1798d9d5-842a-42b8-9c99-9b7213f0040f' }
  },
  powerpoint: {
    label: 'PowerPoint',
    source: {
      title: 'Microsoft Support — Use keyboard shortcuts to create PowerPoint presentations',
      url: 'https://support.microsoft.com/en-us/office/use-keyboard-shortcuts-to-create-powerpoint-presentations-ebb3d20e-dcd4-444f-a38e-bb5c5ed180f4'
    }
  },
  browser: {
    label: 'Веб хөтөч',
    source: { title: 'Google Chrome Help — Chrome keyboard shortcuts', url: 'https://support.google.com/chrome/answer/157179' }
  }
};

const S = (app: ShortcutApp, keys: string, action: string, mn: string, extra: Partial<Shortcut> = {}): Shortcut => ({
  id: `${app}:${keys.toLowerCase().replace(/\s+/g, '')}`,
  app,
  keys,
  action,
  mn,
  ...extra
});

export const SHORTCUTS: Shortcut[] = [
  // ---------------------------------------------------------------- Windows
  S('windows', 'Ctrl+C', 'Copy', 'Сонгосон зүйлийг хуулах', { example: 'Файл сонгоод Ctrl+C → өөр хавтсанд Ctrl+V' }),
  S('windows', 'Ctrl+X', 'Cut', 'Сонгосон зүйлийг таслах (зөөхөөр бэлтгэх)'),
  S('windows', 'Ctrl+V', 'Paste', 'Хуулсан/тасалсан зүйлийг буулгах'),
  S('windows', 'Ctrl+Z', 'Undo', 'Сүүлийн үйлдлийг буцаах'),
  S('windows', 'Ctrl+Y', 'Redo', 'Буцаасан үйлдлийг дахин хийх'),
  S('windows', 'Ctrl+A', 'Select all', 'Бүгдийг сонгох'),
  S('windows', 'Alt+Tab', 'Switch between open apps', 'Нээлттэй программ, цонх хооронд шилжих'),
  S('windows', 'Alt+F4', 'Close the active item or app', 'Идэвхтэй цонх/программыг хаах', { note: 'Desktop дээр дарвал Windows унтраах цонх гарна.' }),
  S('windows', 'Win+E', 'Open File Explorer', 'File Explorer нээх'),
  S('windows', 'Win+D', 'Display and hide the desktop', 'Desktop харуулах / буцааж нуух'),
  S('windows', 'Win+L', 'Lock your PC', 'Компьютерыг түгжих', { note: 'Ширээнээсээ холдохдоо заавал түгжинэ.' }),
  S('windows', 'Win+R', 'Open the Run dialog box', 'Run цонх нээх'),
  S('windows', 'Win+I', 'Open Settings', 'Settings (Тохиргоо) нээх'),
  S('windows', 'Win+Shift+S', 'Take a screenshot of part of the screen', 'Дэлгэцийн хэсгээс зураг авах (Snipping Tool)'),
  S('windows', 'Ctrl+Shift+Esc', 'Open Task Manager', 'Task Manager нээх', { note: 'Программ гацсан үед ашиглана.' }),
  S('windows', 'F2', 'Rename the selected item', 'Сонгосон файл/хавтасны нэрийг өөрчлөх'),
  S('windows', 'Ctrl+Shift+N', 'Create a new folder (File Explorer)', 'File Explorer-т шинэ хавтас үүсгэх'),
  S('windows', 'Win+V', 'Open the clipboard history', 'Clipboard-ын түүх нээх', { note: 'Эхний удаа Settings-ээс Clipboard history-г асаана.' }),
  S('windows', 'Win+Tab', 'Open Task view', 'Task view (бүх цонх, desktop) нээх'),
  S('windows', 'Win+Space', 'Switch input language and keyboard layout', 'Оруулах хэл / keyboard layout солих'),
  S('windows', 'Win+M', 'Minimize all windows', 'Бүх цонхыг жижигрүүлэх'),
  S('windows', 'Win+Up', 'Maximize the window', 'Цонхыг томруулах (Maximize)'),
  S('windows', 'Win+Left', 'Snap the window to the left', 'Цонхыг дэлгэцийн зүүн хагаст байрлуулах'),
  S('windows', 'Win+PrtScn', 'Save a screenshot to the Screenshots folder', 'Дэлгэцийн зургийг Pictures\\Screenshots хавтсанд хадгалах'),
  S('windows', 'Win+X', 'Open the Quick Link menu', 'Quick Link цэс (Device Manager, Disk Management ...) нээх'),
  S('windows', 'Shift+Delete', 'Delete permanently', 'Recycle Bin-д оруулалгүй бүрмөсөн устгах', { note: 'Сэргээх боломжгүй тул болгоомжтой ашиглана.' }),
  S('windows', 'Alt+Enter', 'Open Properties (File Explorer)', 'Сонгосон файлын Properties нээх'),
  S('windows', 'F5', 'Refresh the active window', 'Идэвхтэй цонхыг шинэчлэх'),

  // ---------------------------------------------------------------- Word
  S('word', 'Ctrl+B', 'Bold', 'Тод (Bold) болгох'),
  S('word', 'Ctrl+I', 'Italic', 'Налуу (Italic) болгох'),
  S('word', 'Ctrl+U', 'Underline', 'Доогуур зураас (Underline) татах'),
  S('word', 'Ctrl+L', 'Align left', 'Зүүн тийш тэгшлэх'),
  S('word', 'Ctrl+E', 'Center', 'Голлуулах (Center)'),
  S('word', 'Ctrl+R', 'Align right', 'Баруун тийш тэгшлэх'),
  S('word', 'Ctrl+J', 'Justify', 'Хоёр талд нь тэгшлэх (Justify)'),
  S('word', 'Ctrl+S', 'Save', 'Хадгалах'),
  S('word', 'F12', 'Save As', 'Өөр нэр/байршилд хадгалах (Save As)'),
  S('word', 'Ctrl+P', 'Print', 'Хэвлэх'),
  S('word', 'Ctrl+N', 'New document', 'Шинэ баримт үүсгэх'),
  S('word', 'Ctrl+O', 'Open', 'Баримт нээх'),
  S('word', 'Ctrl+W', 'Close the document', 'Баримтыг хаах'),
  S('word', 'Ctrl+F', 'Find (Navigation pane)', 'Хайх (Navigation pane)'),
  S('word', 'Ctrl+H', 'Replace', 'Хайж солих (Replace)'),
  S('word', 'Ctrl+K', 'Insert a hyperlink', 'Hyperlink оруулах'),
  S('word', 'Ctrl+Enter', 'Insert a page break', 'Хуудас таслах (Page Break)'),
  S('word', 'Ctrl+Home', 'Move to the beginning of the document', 'Баримтын эхэнд очих'),
  S('word', 'Ctrl+End', 'Move to the end of the document', 'Баримтын төгсгөлд очих'),
  S('word', 'Ctrl+1', 'Single line spacing', 'Мөр хоорондын зайг 1 болгох'),
  S('word', 'Ctrl+2', 'Double line spacing', 'Мөр хоорондын зайг 2 болгох'),
  S('word', 'Ctrl+5', '1.5 line spacing', 'Мөр хоорондын зайг 1.5 болгох'),
  S('word', 'Shift+F3', 'Change case', 'Үсгийн том/жижиг (Change Case) сэлгэх'),
  S('word', 'Ctrl+Shift+=', 'Superscript', 'Дээд индекс (Superscript)'),
  S('word', 'Ctrl+=', 'Subscript', 'Доод индекс (Subscript)'),
  S('word', 'Ctrl+Space', 'Remove character formatting', 'Тэмдэгтийн гар форматыг арилгах'),
  S('word', 'Ctrl+]', 'Increase font size by 1 point', 'Фонтын хэмжээг 1 пунктээр томсгох'),
  S('word', 'Ctrl+[', 'Decrease font size by 1 point', 'Фонтын хэмжээг 1 пунктээр багасгах'),
  S('word', 'Ctrl+D', 'Open the Font dialog box', 'Font харилцах цонх нээх'),
  S('word', 'Ctrl+Shift+C', 'Copy formatting', 'Форматыг хуулах'),
  S('word', 'Ctrl+Shift+V', 'Paste formatting', 'Хуулсан форматыг буулгах'),
  S('word', 'Ctrl+Alt+1', 'Apply Heading 1 style', 'Heading 1 загвар оноох'),
  S('word', 'Ctrl+Alt+2', 'Apply Heading 2 style', 'Heading 2 загвар оноох'),
  S('word', 'Ctrl+Shift+L', 'Apply List Bullet style', 'Bullet жагсаалтын загвар оноох'),
  S('word', 'Ctrl+M', 'Indent a paragraph', 'Догол мөрийг догол руу шилжүүлэх'),
  S('word', 'Ctrl+Shift+E', 'Turn Track Changes on or off', 'Track Changes асаах/унтраах'),
  S('word', 'Ctrl+Alt+M', 'Insert a comment', 'Comment (тайлбар) оруулах'),
  S('word', 'F7', 'Check spelling and grammar (Editor)', 'Зөв бичгийн шалгалт (Editor)'),
  S('word', 'Ctrl+Z', 'Undo', 'Буцаах'),
  S('word', 'Ctrl+Y', 'Redo or repeat', 'Дахин хийх / давтах'),

  // ---------------------------------------------------------------- Excel
  S('excel', 'F2', 'Edit the active cell', 'Идэвхтэй нүдийг засах горимд оруулах'),
  S('excel', 'F4', 'Cycle reference types (while editing a formula)', 'Томьёо засах үед A1 → $A$1 → A$1 → $A1 сэлгэх', {
    note: 'Томьёо засаагүй үед сүүлийн үйлдлийг давтана.'
  }),
  S('excel', 'Ctrl+1', 'Open the Format Cells dialog', 'Format Cells цонх нээх'),
  S('excel', 'Ctrl+;', 'Enter the current date', 'Өнөөдрийн огноог оруулах', { note: 'Тогтмол утга; TODAY() шиг өөрчлөгдөхгүй.' }),
  S('excel', 'Ctrl+Shift+;', 'Enter the current time', 'Одоогийн цагийг оруулах'),
  S('excel', 'Alt+=', 'AutoSum', 'AutoSum (SUM томьёо автоматаар оруулах)'),
  S('excel', 'Ctrl+D', 'Fill down', 'Дээрх нүдний утга/томьёог доош хуулах (Fill Down)'),
  S('excel', 'Ctrl+R', 'Fill right', 'Зүүн нүдний утга/томьёог баруун тийш хуулах (Fill Right)'),
  S('excel', 'Ctrl+Arrow', 'Move to the edge of the data region', 'Өгөгдлийн мужийн захад шилжих'),
  S('excel', 'Ctrl+Shift+Arrow', 'Extend the selection to the last nonblank cell', 'Сүүлийн хоосон биш нүд хүртэл сонголтыг сунгах'),
  S('excel', 'Ctrl+Page Up', 'Move to the previous sheet', 'Өмнөх worksheet руу шилжих'),
  S('excel', 'Ctrl+Page Down', 'Move to the next sheet', 'Дараагийн worksheet руу шилжих'),
  S('excel', 'Ctrl+Shift+L', 'Turn filters on or off', 'Filter асаах/унтраах'),
  S('excel', 'Ctrl+T', 'Create a table', 'Excel Table үүсгэх'),
  S('excel', 'Ctrl+Home', 'Move to cell A1', 'A1 нүд рүү очих'),
  S('excel', 'Ctrl+End', 'Move to the last used cell', 'Ашиглагдсан сүүлийн нүд рүү очих'),
  S('excel', 'Ctrl+Space', 'Select the entire column', 'Баганыг бүтнээр сонгох'),
  S('excel', 'Shift+Space', 'Select the entire row', 'Мөрийг бүтнээр сонгох'),
  S('excel', 'Alt+Enter', 'Start a new line in the same cell', 'Нэг нүдэн дотор шинэ мөр эхлүүлэх'),
  S('excel', 'Ctrl+E', 'Flash Fill', 'Flash Fill (жишээгээр бөглөх)'),
  S('excel', 'Ctrl+`', 'Show formulas', 'Томьёог үр дүнгийн оронд харуулах/нуух'),
  S('excel', 'F9', 'Calculate all worksheets', 'Бүх worksheet-ийг дахин тооцоолох'),
  S('excel', 'Ctrl+Shift+%', 'Apply the Percentage format', 'Хувийн формат (%) оноох'),
  S('excel', 'Ctrl+Shift+$', 'Apply the Currency format', 'Мөнгөн тэмдэгтийн формат оноох'),
  S('excel', 'Alt+F1', 'Create an embedded chart', 'Сонгосон өгөгдлөөс график (embedded) үүсгэх'),
  S('excel', 'F11', 'Create a chart in a separate sheet', 'Тусдаа chart sheet-д график үүсгэх'),
  S('excel', 'Shift+F11', 'Insert a new worksheet', 'Шинэ worksheet нэмэх'),
  S('excel', 'Ctrl+9', 'Hide the selected rows', 'Сонгосон мөрийг нуух'),

  // ---------------------------------------------------------------- PowerPoint
  S('powerpoint', 'Ctrl+M', 'Insert a new slide', 'Шинэ слайд нэмэх'),
  S('powerpoint', 'Ctrl+D', 'Duplicate the selected object or slide', 'Сонгосон объект/слайдыг хувилах'),
  S('powerpoint', 'F5', 'Start the presentation from the beginning', 'Слайд шоуг эхнээс нь эхлүүлэх'),
  S('powerpoint', 'Shift+F5', 'Start the presentation from the current slide', 'Слайд шоуг одоогийн слайдаас эхлүүлэх'),
  S('powerpoint', 'Alt+F5', 'Start the presentation in Presenter View', 'Presenter View-тэй эхлүүлэх', { note: 'Microsoft 365-ийн PowerPoint-д.' }),
  S('powerpoint', 'Esc', 'End the slide show', 'Слайд шоуг дуусгах'),
  S('powerpoint', 'Ctrl+G', 'Group the selected objects', 'Сонгосон объектуудыг бүлэглэх (Group)'),
  S('powerpoint', 'Ctrl+Shift+G', 'Ungroup', 'Бүлэглэлийг задлах (Ungroup)'),
  S('powerpoint', 'B', 'Black screen during a slide show', 'Слайд шоуны үед дэлгэцийг хар болгох / буцаах'),
  S('powerpoint', 'W', 'White screen during a slide show', 'Слайд шоуны үед дэлгэцийг цагаан болгох / буцаах'),
  S('powerpoint', 'Ctrl+K', 'Insert a hyperlink', 'Hyperlink оруулах'),
  S('powerpoint', 'Ctrl+P', 'Print (or pen pointer during a slide show)', 'Хэвлэх; слайд шоуны үед заагчийг үзэг болгох'),

  // ---------------------------------------------------------------- Browser
  S('browser', 'Ctrl+T', 'Open a new tab', 'Шинэ таб нээх'),
  S('browser', 'Ctrl+W', 'Close the current tab', 'Одоогийн табыг хаах'),
  S('browser', 'Ctrl+Shift+T', 'Reopen the last closed tab', 'Сүүлд хаасан табыг дахин нээх'),
  S('browser', 'Ctrl+Tab', 'Move to the next open tab', 'Дараагийн таб руу шилжих'),
  S('browser', 'Ctrl+Shift+Tab', 'Move to the previous open tab', 'Өмнөх таб руу шилжих'),
  S('browser', 'Ctrl+L', 'Jump to the address bar', 'Хаягийн мөр рүү шилжих'),
  S('browser', 'Ctrl+D', 'Bookmark the current page', 'Одоогийн хуудсыг bookmark-д хадгалах'),
  S('browser', 'Ctrl+H', 'Open the History page', 'Browsing History нээх'),
  S('browser', 'Ctrl+J', 'Open the Downloads page', 'Downloads (татсан файлууд) нээх'),
  S('browser', 'Ctrl+R', 'Reload the current page', 'Хуудсыг дахин ачаалах'),
  S('browser', 'Ctrl+Shift+Delete', 'Open the Clear browsing data options', 'Browsing data (түүх, cache, cookie) цэвэрлэх цонх нээх'),
  S('browser', 'Ctrl+Shift+N', 'Open a new window in Incognito/InPrivate mode', 'Private (Incognito/InPrivate) цонх нээх', {
    note: 'Firefox-д Ctrl+Shift+P.'
  }),
  S('browser', 'Ctrl+F', 'Find on the page', 'Хуудсан дотроос хайх'),
  S('browser', 'Ctrl+N', 'Open a new window', 'Шинэ цонх нээх'),
  S('browser', 'Ctrl+0', 'Reset page zoom', 'Хуудасны томруулалтыг 100% болгох'),
  S('browser', 'Alt+Left', 'Go back', 'Өмнөх хуудас руу буцах')
];

/** Ижил товчлол өөр программд өөр үйлдэлтэй жишээнүүд (хичээл, асуултад). */
export const CONFLICTING_SHORTCUTS = ['Ctrl+D', 'Ctrl+R', 'Ctrl+E', 'Ctrl+K', 'F2', 'Ctrl+Shift+L', 'Ctrl+P'];

const MODIFIER_ORDER = ['ctrl', 'alt', 'shift', 'win'];
const KEY_ALIASES: Record<string, string> = {
  control: 'ctrl',
  windows: 'win',
  winkey: 'win',
  meta: 'win',
  escape: 'esc',
  '←': 'left',
  '→': 'right',
  '↑': 'up',
  '↓': 'down',
  arrowleft: 'left',
  arrowright: 'right',
  arrowup: 'up',
  arrowdown: 'down',
  return: 'enter',
  del: 'delete',
  plus: '=',
  printscreen: 'prtscn',
  ' ': 'space'
};

/** "Shift + ctrl + n" → "ctrl+shift+n". Туслах товчны дараалал ялгаагүй. */
export const normalizeKeys = (s: string) => {
  const parts = s
    .toLowerCase()
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => KEY_ALIASES[p] ?? p);
  const mods = MODIFIER_ORDER.filter((m) => parts.includes(m));
  const rest = parts.filter((p) => !MODIFIER_ORDER.includes(p));
  return [...mods, ...rest].join('+');
};

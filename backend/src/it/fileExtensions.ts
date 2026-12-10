export type ExtCategory = 'document' | 'spreadsheet' | 'presentation' | 'image' | 'audio' | 'video' | 'archive' | 'executable' | 'web' | 'data' | 'system';

export const EXT_CATEGORY_LABEL: Record<ExtCategory, string> = {
  document: 'Баримт бичиг',
  spreadsheet: 'Хүснэгт',
  presentation: 'Үзүүлэн',
  image: 'Зураг',
  audio: 'Дуу',
  video: 'Видео',
  archive: 'Шахсан файл',
  executable: 'Гүйцэтгэх файл',
  web: 'Вэб',
  data: 'Өгөгдөл',
  system: 'Систем'
};

export interface FileExtension {
  ext: string;
  category: ExtCategory;
  name: string;
  mn: string;
  apps: string;
  /** Зөвхөн хамгаалалтын анхааруулга */
  risk?: string;
}

export const FILE_EXTENSIONS: FileExtension[] = [
  { ext: '.docx', category: 'document', name: 'Word Document', mn: 'Word 2007 ба түүнээс хойшхи баримт бичиг (Office Open XML)', apps: 'Microsoft Word, LibreOffice Writer' },
  { ext: '.doc', category: 'document', name: 'Word 97–2003 Document', mn: 'Word-ийн хуучин хоёртын формат', apps: 'Microsoft Word' },
  { ext: '.docm', category: 'document', name: 'Word Macro-Enabled Document', mn: 'Макро агуулж болох Word баримт', apps: 'Microsoft Word', risk: 'Үл мэдэх эх сурвалжаас ирсэн бол макро идэвхжүүлэхгүй.' },
  { ext: '.dotx', category: 'document', name: 'Word Template', mn: 'Word-ийн загвар (template)', apps: 'Microsoft Word' },
  { ext: '.pdf', category: 'document', name: 'Portable Document Format', mn: 'Төхөөрөмжөөс үл хамааран ижил харагдах баримт; ISO 32000 стандарт', apps: 'Adobe Acrobat Reader, вэб хөтөч' },
  { ext: '.txt', category: 'document', name: 'Plain Text', mn: 'Форматгүй энгийн текст', apps: 'Notepad, ямар ч текст засварлагч' },
  { ext: '.rtf', category: 'document', name: 'Rich Text Format', mn: 'Энгийн форматтай текст, олон программд нээгдэнэ', apps: 'WordPad, Word' },
  { ext: '.odt', category: 'document', name: 'OpenDocument Text', mn: 'Нээлттэй стандартын (ODF) текст баримт', apps: 'LibreOffice Writer, Word' },
  { ext: '.xlsx', category: 'spreadsheet', name: 'Excel Workbook', mn: 'Excel 2007 ба түүнээс хойшхи ажлын ном', apps: 'Microsoft Excel, LibreOffice Calc' },
  { ext: '.xls', category: 'spreadsheet', name: 'Excel 97–2003 Workbook', mn: 'Excel-ийн хуучин формат (65,536 мөр)', apps: 'Microsoft Excel' },
  { ext: '.xlsm', category: 'spreadsheet', name: 'Excel Macro-Enabled Workbook', mn: 'Макро агуулж болох Excel ажлын ном', apps: 'Microsoft Excel', risk: 'Итгэмжгүй файлын макрог идэвхжүүлэхгүй.' },
  { ext: '.csv', category: 'spreadsheet', name: 'Comma-Separated Values', mn: 'Таслалаар тусгаарласан энгийн текст хүснэгт; формат, томьёо хадгалахгүй', apps: 'Excel, Notepad' },
  { ext: '.ods', category: 'spreadsheet', name: 'OpenDocument Spreadsheet', mn: 'ODF хүснэгт', apps: 'LibreOffice Calc' },
  { ext: '.pptx', category: 'presentation', name: 'PowerPoint Presentation', mn: 'PowerPoint 2007 ба түүнээс хойшхи үзүүлэн', apps: 'Microsoft PowerPoint' },
  { ext: '.ppt', category: 'presentation', name: 'PowerPoint 97–2003', mn: 'PowerPoint-ийн хуучин формат', apps: 'Microsoft PowerPoint' },
  { ext: '.ppsx', category: 'presentation', name: 'PowerPoint Show', mn: 'Нээхэд шууд слайд шоу горимд эхэлдэг үзүүлэн', apps: 'Microsoft PowerPoint' },
  { ext: '.potx', category: 'presentation', name: 'PowerPoint Template', mn: 'PowerPoint-ийн загвар', apps: 'Microsoft PowerPoint' },
  { ext: '.jpg', category: 'image', name: 'JPEG', mn: 'Алдагдалтай шахалттай зураг; гэрэл зурагт тохиромжтой', apps: 'Photos, хөтөч' },
  { ext: '.png', category: 'image', name: 'Portable Network Graphics', mn: 'Алдагдалгүй шахалттай, тунгалаг дэвсгэр дэмждэг зураг', apps: 'Photos, хөтөч' },
  { ext: '.gif', category: 'image', name: 'Graphics Interchange Format', mn: '256 өнгөтэй, хөдөлгөөнт зураг дэмждэг', apps: 'Хөтөч' },
  { ext: '.bmp', category: 'image', name: 'Bitmap', mn: 'Шахалтгүй растер зураг; хэмжээ том', apps: 'Paint' },
  { ext: '.svg', category: 'image', name: 'Scalable Vector Graphics', mn: 'Вектор зураг; томруулахад чанар алдагдахгүй', apps: 'Хөтөч, Inkscape' },
  { ext: '.tif', category: 'image', name: 'TIFF', mn: 'Өндөр чанартай, сканнер болон архивт хэрэглэдэг зураг', apps: 'Photos, Photoshop' },
  { ext: '.webp', category: 'image', name: 'WebP', mn: 'Вэбэд зориулсан, жижиг хэмжээтэй зураг', apps: 'Хөтөч' },
  { ext: '.mp3', category: 'audio', name: 'MPEG Audio Layer III', mn: 'Алдагдалтай шахалттай дуу', apps: 'Media Player' },
  { ext: '.wav', category: 'audio', name: 'Waveform Audio', mn: 'Ихэвчлэн шахалтгүй дуу', apps: 'Media Player' },
  { ext: '.m4a', category: 'audio', name: 'MPEG-4 Audio', mn: 'AAC шахалттай дуу', apps: 'Media Player' },
  { ext: '.mp4', category: 'video', name: 'MPEG-4 Video', mn: 'Хамгийн өргөн хэрэглэгддэг видео формат', apps: 'Media Player, хөтөч' },
  { ext: '.avi', category: 'video', name: 'Audio Video Interleave', mn: 'Microsoft-ын хуучин видео формат', apps: 'Media Player' },
  { ext: '.mkv', category: 'video', name: 'Matroska Video', mn: 'Олон дуу, хадмал агуулж болох видео', apps: 'VLC' },
  { ext: '.mov', category: 'video', name: 'QuickTime Movie', mn: 'Apple-ийн видео формат', apps: 'QuickTime, VLC' },
  { ext: '.zip', category: 'archive', name: 'ZIP Archive', mn: 'Шахсан архив; Windows шууд нээнэ', apps: 'File Explorer, 7-Zip' },
  { ext: '.rar', category: 'archive', name: 'RAR Archive', mn: 'WinRAR-ын шахсан архив', apps: 'WinRAR, 7-Zip' },
  { ext: '.7z', category: 'archive', name: '7-Zip Archive', mn: 'Өндөр шахалттай нээлттэй формат', apps: '7-Zip' },
  { ext: '.exe', category: 'executable', name: 'Executable', mn: 'Windows-ийн гүйцэтгэх программ', apps: 'Windows', risk: 'Имэйлээр ирсэн .exe файлыг нээхгүй; зөвхөн албан ёсны эх сурвалжаас суулгана.' },
  { ext: '.msi', category: 'executable', name: 'Windows Installer Package', mn: 'Программ суулгах багц', apps: 'Windows Installer', risk: 'Байгууллагын IT-ийн зөвшөөрөлгүй суулгахгүй.' },
  { ext: '.bat', category: 'executable', name: 'Batch File', mn: 'Командын мөрийн скрипт', apps: 'Command Prompt', risk: 'Агуулгыг нь мэдэхгүй бол ажиллуулахгүй.' },
  { ext: '.ps1', category: 'executable', name: 'PowerShell Script', mn: 'PowerShell скрипт', apps: 'PowerShell', risk: 'Итгэмжгүй скрипт ажиллуулахгүй.' },
  { ext: '.lnk', category: 'system', name: 'Shortcut', mn: 'Файл, хавтас руу заасан товчлол (shortcut)', apps: 'Windows', risk: 'Имэйлийн хавсралтаар ирсэн .lnk сэжигтэй.' },
  { ext: '.dll', category: 'system', name: 'Dynamic Link Library', mn: 'Программуудын хуваалцдаг сан', apps: 'Windows' },
  { ext: '.sys', category: 'system', name: 'System File', mn: 'Төхөөрөмжийн драйвер, системийн файл', apps: 'Windows' },
  { ext: '.iso', category: 'system', name: 'Disc Image', mn: 'Диск (CD/DVD)-ийн бүрэн хуулбар дүрс', apps: 'File Explorer (Mount)' },
  { ext: '.html', category: 'web', name: 'HyperText Markup Language', mn: 'Вэб хуудас', apps: 'Хөтөч' },
  { ext: '.css', category: 'web', name: 'Cascading Style Sheets', mn: 'Вэб хуудасны загвар', apps: 'Текст засварлагч' },
  { ext: '.js', category: 'web', name: 'JavaScript', mn: 'Вэбийн скрипт', apps: 'Хөтөч', risk: 'Имэйлээр ирсэн .js файлыг ажиллуулахгүй.' },
  { ext: '.json', category: 'data', name: 'JavaScript Object Notation', mn: 'Бүтэцтэй өгөгдөл солилцох текст формат', apps: 'Текст засварлагч' },
  { ext: '.xml', category: 'data', name: 'Extensible Markup Language', mn: 'Тэмдэглэгээт бүтэцтэй өгөгдөл', apps: 'Хөтөч, засварлагч' },
  { ext: '.accdb', category: 'data', name: 'Access Database', mn: 'Microsoft Access 2007+ өгөгдлийн сан', apps: 'Microsoft Access' },
  { ext: '.sql', category: 'data', name: 'SQL Script', mn: 'Өгөгдлийн сангийн хүсэлтийн скрипт', apps: 'Өгөгдлийн сангийн хэрэгсэл' }
];

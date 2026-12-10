import type { ItSource } from './types.js';

const ms = (title: string, url: string): ItSource => ({ title, url, publisher: 'Microsoft' });
const gcf = (title: string, url: string): ItSource => ({ title, url, publisher: 'GCFGlobal' });

export const SRC = {
  csc: { title: 'Төрийн албаны зөвлөл', url: 'https://www.csc.gov.mn', publisher: 'Төрийн албаны зөвлөл' },
  cscExam: { title: 'Төрийн албаны шалгалтын систем', url: 'https://exam.csc.gov.mn', publisher: 'Төрийн албаны зөвлөл' },
  legalinfo: { title: 'Эрх зүйн мэдээллийн нэгдсэн систем', url: 'https://legalinfo.mn', publisher: 'Хууль зүй, дотоод хэргийн яам' },
  eMongolia: { title: 'E-Mongolia төрийн цахим үйлчилгээ', url: 'https://e-mongolia.mn', publisher: 'Цахим хөгжил, инновац, харилцаа холбооны яам' },
  gcfComputer: gcf('Computer Basics', 'https://edu.gcfglobal.org/en/computerbasics/'),
  gcfWindows: gcf('Windows Basics', 'https://edu.gcfglobal.org/en/windowsbasics/'),
  gcfInternet: gcf('Internet Basics', 'https://edu.gcfglobal.org/en/internetbasics/'),
  gcfEmail: gcf('Email Basics', 'https://edu.gcfglobal.org/en/email101/'),
  gcfSafety: gcf('Internet Safety', 'https://edu.gcfglobal.org/en/internetsafety/'),
  gcfWord: gcf('Word Tutorial', 'https://edu.gcfglobal.org/en/word/'),
  gcfExcel: gcf('Excel Tutorial', 'https://edu.gcfglobal.org/en/excel/'),
  gcfPpt: gcf('PowerPoint Tutorial', 'https://edu.gcfglobal.org/en/powerpoint/'),
  msWindows: ms('Windows help & learning', 'https://support.microsoft.com/en-us/windows'),
  msWinShortcuts: ms('Keyboard shortcuts in Windows', 'https://support.microsoft.com/en-us/windows/keyboard-shortcuts-in-windows-dcc61a57-8ff0-cffe-9796-cb9706c75eec'),
  msWord: ms('Word help & learning', 'https://support.microsoft.com/en-us/word'),
  msWordShortcuts: ms('Keyboard shortcuts in Word', 'https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-word-95ef89dd-7142-4b50-afb2-f762f663ceb2'),
  msExcel: ms('Excel help & learning', 'https://support.microsoft.com/en-us/excel'),
  msExcelFunctions: ms('Excel functions (alphabetical)', 'https://support.microsoft.com/en-us/office/excel-functions-alphabetical-b3944572-255d-4efb-bb96-c6d90033e188'),
  msExcelShortcuts: ms('Keyboard shortcuts in Excel', 'https://support.microsoft.com/en-us/office/keyboard-shortcuts-in-excel-1798d9d5-842a-42b8-9c99-9b7213f0040f'),
  msExcelLimits: ms('Excel specifications and limits', 'https://support.microsoft.com/en-us/office/excel-specifications-and-limits-1672b34d-7043-467e-8e27-269d656771c3'),
  msPpt: ms('PowerPoint help & learning', 'https://support.microsoft.com/en-us/powerpoint'),
  msOutlook: ms('Outlook help & learning', 'https://support.microsoft.com/en-us/outlook'),
  msSecurity: ms('Protect yourself from phishing', 'https://support.microsoft.com/en-us/windows/protect-yourself-from-phishing-0c7ea947-ba98-3bd9-7184-430e1f860a44'),
  msAi: ms('Introduction to AI concepts', 'https://learn.microsoft.com/en-us/training/modules/get-started-ai-fundamentals/'),
  msCloud: ms('Describe cloud computing', 'https://learn.microsoft.com/en-us/training/modules/describe-cloud-compute/'),
  cisa: { title: 'Secure Our World', url: 'https://www.cisa.gov/secure-our-world', publisher: 'CISA' },
  cisaPhishing: { title: 'Recognize and Report Phishing', url: 'https://www.cisa.gov/secure-our-world/recognize-and-report-phishing', publisher: 'CISA' },
  nistCloud: { title: 'NIST SP 800-145: The NIST Definition of Cloud Computing', url: 'https://csrc.nist.gov/pubs/sp/800/145/final', publisher: 'NIST' },
  nistBinary: { title: 'Prefixes for binary multiples', url: 'https://physics.nist.gov/cuu/Units/binary.html', publisher: 'NIST' },
  isoPdf: { title: 'ISO 32000-2: Document management — Portable document format', url: 'https://www.iso.org/standard/75839.html', publisher: 'ISO' },
  icdl: { title: 'ICDL Digital Skills', url: 'https://icdl.org', publisher: 'ICDL Foundation' }
} satisfies Record<string, ItSource>;

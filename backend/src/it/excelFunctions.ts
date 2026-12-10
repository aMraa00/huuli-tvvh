/**
 * Excel функцийн лавлах. Синтакс, хувилбарын мэдээллийг Microsoft Support-ын
 * "Excel functions (alphabetical)" болон функц тус бүрийн хуудсаар тулгав.
 * example.table нь A1-ээс эхлэх нүднүүд; example.result нь тухайн томьёоны бодит үр дүн
 * (тест: frontend/tests/formula.test.ts нь симуляторын томьёоны хөдөлгүүрээр дахин тооцож шалгана).
 */
export type FnGroup = 'basic' | 'logical' | 'text' | 'date' | 'lookup';
export type ExcelVersion = 'all' | '2007' | '2010' | '2013' | '2019' | '365';

export const VERSION_LABEL: Record<ExcelVersion, string> = {
  all: 'Бүх хувилбар',
  '2007': 'Excel 2007 ба түүнээс хойш',
  '2010': 'Excel 2010 ба түүнээс хойш',
  '2013': 'Excel 2013 ба түүнээс хойш',
  '2019': 'Excel 2019, 2021, Microsoft 365',
  '365': 'Зөвхөн Microsoft 365, Excel 2021 ба түүнээс хойш'
};

export const FN_GROUP_LABEL: Record<FnGroup, string> = {
  basic: 'Үндсэн функц',
  logical: 'Нөхцөлт функц',
  text: 'Текст боловсруулах',
  date: 'Огноо, хугацаа',
  lookup: 'Хайлт, лавлагаа'
};

export interface ExcelFunction {
  name: string;
  group: FnGroup;
  syntax: string;
  purpose: string;
  args: { name: string; mn: string }[];
  example: { table: (string | number)[][]; formula: string; result: string; explain?: string };
  errors: string[];
  version: ExcelVersion;
  /** Формула хөдөлгүүр тооцоолж чадахгүй (огноо одоогийн цагаас хамаарах гэх мэт) */
  volatile?: boolean;
}

const SCORES: (string | number)[][] = [
  ['Нэр', 'Оноо'],
  ['Бат', 72],
  ['Сараа', 85],
  ['Тулга', 64],
  ['Номин', 91]
];

export const EXCEL_FUNCTIONS: ExcelFunction[] = [
  // ----------------------------------------------------------------- basic
  {
    name: 'SUM',
    group: 'basic',
    syntax: 'SUM(number1, [number2], ...)',
    purpose: 'Тоонуудыг нэмж нийлбэрийг гаргана.',
    args: [{ name: 'number1', mn: 'Нэмэх тоо, нүд эсвэл муж' }],
    example: { table: SCORES, formula: '=SUM(B2:B5)', result: '312' },
    errors: ['Тоо текст хэлбэрээр хадгалагдсан бол нэмэгдэхгүй (зүүн тийш тэгшилсэн тоо).', 'Мужийг буруу сонгож гарчгийн мөрийг оруулах.'],
    version: 'all'
  },
  {
    name: 'AVERAGE',
    group: 'basic',
    syntax: 'AVERAGE(number1, [number2], ...)',
    purpose: 'Арифметик дунджийг тооцно. Хоосон нүд, текстийг тооцохгүй.',
    args: [{ name: 'number1', mn: 'Дундаж олох тоо эсвэл муж' }],
    example: { table: SCORES, formula: '=AVERAGE(B2:B5)', result: '78' },
    errors: ['Хоосон нүдийг 0 гэж бодно гэж андуурах — AVERAGE хоосон нүдийг алгасна.', 'Бүх нүд хоосон бол #DIV/0! гарна.'],
    version: 'all'
  },
  {
    name: 'MIN',
    group: 'basic',
    syntax: 'MIN(number1, [number2], ...)',
    purpose: 'Хамгийн бага утгыг буцаана.',
    args: [{ name: 'number1', mn: 'Тоо эсвэл муж' }],
    example: { table: SCORES, formula: '=MIN(B2:B5)', result: '64' },
    errors: ['Текст хэлбэртэй тоог алгасдаг тул хүлээгдээгүй үр дүн гарч болно.'],
    version: 'all'
  },
  {
    name: 'MAX',
    group: 'basic',
    syntax: 'MAX(number1, [number2], ...)',
    purpose: 'Хамгийн их утгыг буцаана.',
    args: [{ name: 'number1', mn: 'Тоо эсвэл муж' }],
    example: { table: SCORES, formula: '=MAX(B2:B5)', result: '91' },
    errors: ['MAX-ыг хамгийн сүүлийн утга гэж андуурах.'],
    version: 'all'
  },
  {
    name: 'COUNT',
    group: 'basic',
    syntax: 'COUNT(value1, [value2], ...)',
    purpose: 'Тоо агуулсан нүдний тоог тоолно.',
    args: [{ name: 'value1', mn: 'Тоолох муж' }],
    example: { table: [['Утга'], [10], ['тийм'], [''], [5]], formula: '=COUNT(A2:A5)', result: '2' },
    errors: ['Текст агуулсан нүдийг тоолно гэж андуурах — үүнд COUNTA хэрэглэнэ.'],
    version: 'all'
  },
  {
    name: 'COUNTA',
    group: 'basic',
    syntax: 'COUNTA(value1, [value2], ...)',
    purpose: 'Хоосон биш бүх нүдийг (тоо, текст) тоолно.',
    args: [{ name: 'value1', mn: 'Тоолох муж' }],
    example: { table: [['Утга'], [10], ['тийм'], [''], [5]], formula: '=COUNTA(A2:A5)', result: '3' },
    errors: ['Зай (space) агуулсан нүд хоосон харагдавч тоологдоно.'],
    version: 'all'
  },
  {
    name: 'COUNTBLANK',
    group: 'basic',
    syntax: 'COUNTBLANK(range)',
    purpose: 'Хоосон нүдний тоог тоолно.',
    args: [{ name: 'range', mn: 'Хоосон нүдийг тоолох муж' }],
    example: { table: [['Утга'], [10], ['тийм'], [''], [5]], formula: '=COUNTBLANK(A2:A5)', result: '1' },
    errors: ['0 утгатай нүдийг хоосон гэж андуурах — 0 нь хоосон биш.'],
    version: 'all'
  },
  {
    name: 'PRODUCT',
    group: 'basic',
    syntax: 'PRODUCT(number1, [number2], ...)',
    purpose: 'Тоонуудыг үржүүлнэ.',
    args: [{ name: 'number1', mn: 'Үржүүлэх тоо эсвэл муж' }],
    example: { table: [['Тоо', 'Үнэ'], [4, 2500]], formula: '=PRODUCT(A2:B2)', result: '10000' },
    errors: ['Хоосон нүдийг 0 гэж бодно гэж андуурах — PRODUCT хоосон нүдийг алгасна.'],
    version: 'all'
  },
  {
    name: 'ROUND',
    group: 'basic',
    syntax: 'ROUND(number, num_digits)',
    purpose: 'Тоог заасан оронгийн нарийвчлалтай тоймлоно.',
    args: [
      { name: 'number', mn: 'Тоймлох тоо' },
      { name: 'num_digits', mn: 'Аравтын бутархайн орон (сөрөг бол аравт, зуут руу)' }
    ],
    example: { table: [['Тоо'], [3.14159]], formula: '=ROUND(A2,2)', result: '3.14' },
    errors: ['Нүдний форматаар харагдах оронг багасгах нь утгыг өөрчлөхгүй; ROUND утгыг өөрчилнө.'],
    version: 'all'
  },
  {
    name: 'ROUNDUP',
    group: 'basic',
    syntax: 'ROUNDUP(number, num_digits)',
    purpose: 'Тоог үргэлж дээш (тэгээс холдуулж) тоймлоно.',
    args: [
      { name: 'number', mn: 'Тоймлох тоо' },
      { name: 'num_digits', mn: 'Орон' }
    ],
    example: { table: [['Тоо'], [3.141]], formula: '=ROUNDUP(A2,1)', result: '3.2' },
    errors: ['ROUND-той андуурах.'],
    version: 'all'
  },
  {
    name: 'ROUNDDOWN',
    group: 'basic',
    syntax: 'ROUNDDOWN(number, num_digits)',
    purpose: 'Тоог үргэлж доош (тэг рүү) тоймлоно.',
    args: [
      { name: 'number', mn: 'Тоймлох тоо' },
      { name: 'num_digits', mn: 'Орон' }
    ],
    example: { table: [['Тоо'], [3.189]], formula: '=ROUNDDOWN(A2,1)', result: '3.1' },
    errors: ['INT-тэй андуурах: сөрөг тоонд INT доош, ROUNDDOWN тэг рүү тоймлоно.'],
    version: 'all'
  },
  {
    name: 'ABS',
    group: 'basic',
    syntax: 'ABS(number)',
    purpose: 'Тооны абсолют утгыг (тэмдэггүй) буцаана.',
    args: [{ name: 'number', mn: 'Тоо' }],
    example: { table: [['Зөрүү'], [-250]], formula: '=ABS(A2)', result: '250' },
    errors: ['Текст оруулбал #VALUE! гарна.'],
    version: 'all'
  },
  {
    name: 'MOD',
    group: 'basic',
    syntax: 'MOD(number, divisor)',
    purpose: 'Хуваалтын үлдэгдлийг буцаана.',
    args: [
      { name: 'number', mn: 'Хуваагдагч' },
      { name: 'divisor', mn: 'Хуваагч' }
    ],
    example: { table: [['Тоо'], [17]], formula: '=MOD(A2,5)', result: '2' },
    errors: ['Хуваагч 0 бол #DIV/0! гарна.'],
    version: 'all'
  },
  {
    name: 'INT',
    group: 'basic',
    syntax: 'INT(number)',
    purpose: 'Тоог доош нь хамгийн ойрын бүхэл тоо хүртэл тоймлоно.',
    args: [{ name: 'number', mn: 'Тоо' }],
    example: { table: [['Тоо'], [8.9]], formula: '=INT(A2)', result: '8' },
    errors: ['INT(-8.9) = -9 болохыг санах.'],
    version: 'all'
  },
  {
    name: 'SQRT',
    group: 'basic',
    syntax: 'SQRT(number)',
    purpose: 'Квадрат язгуур гаргана.',
    args: [{ name: 'number', mn: 'Сөрөг биш тоо' }],
    example: { table: [['Тоо'], [144]], formula: '=SQRT(A2)', result: '12' },
    errors: ['Сөрөг тоонд #NUM! гарна.'],
    version: 'all'
  },
  {
    name: 'POWER',
    group: 'basic',
    syntax: 'POWER(number, power)',
    purpose: 'Тоог зэрэг дэвшүүлнэ (^ үйлдэлтэй адил).',
    args: [
      { name: 'number', mn: 'Суурь' },
      { name: 'power', mn: 'Зэрэг' }
    ],
    example: { table: [['Тоо'], [2]], formula: '=POWER(A2,10)', result: '1024' },
    errors: ['=2^10 бичлэгтэй ижил үр дүнтэй.'],
    version: 'all'
  },
  // ----------------------------------------------------------------- logical
  {
    name: 'IF',
    group: 'logical',
    syntax: 'IF(logical_test, value_if_true, [value_if_false])',
    purpose: 'Нөхцөл үнэн бол нэг утга, худал бол өөр утга буцаана.',
    args: [
      { name: 'logical_test', mn: 'Шалгах нөхцөл (жишээ B2>=70)' },
      { name: 'value_if_true', mn: 'Нөхцөл үнэн үеийн утга' },
      { name: 'value_if_false', mn: 'Нөхцөл худал үеийн утга' }
    ],
    example: { table: SCORES, formula: '=IF(B4>=70,"Тэнцсэн","Тэнцээгүй")', result: 'Тэнцээгүй', explain: 'B4 = 64 тул нөхцөл худал.' },
    errors: ['Текстийг хашилтгүй бичвэл #NAME? гарна.', 'Хаалт дутуу хаах.'],
    version: 'all'
  },
  {
    name: 'IFS',
    group: 'logical',
    syntax: 'IFS(test1, value1, [test2, value2], ...)',
    purpose: 'Олон нөхцөлийг дарааллаар шалгаж, эхний үнэн нөхцөлийн утгыг буцаана.',
    args: [
      { name: 'test1', mn: 'Эхний нөхцөл' },
      { name: 'value1', mn: 'Эхний нөхцөл үнэн үеийн утга' }
    ],
    example: { table: SCORES, formula: '=IFS(B3>=90,"A",B3>=80,"B",B3>=70,"C",TRUE,"F")', result: 'B', explain: 'B3 = 85.' },
    errors: ['Аль ч нөхцөл үнэн биш бол #N/A гарна — төгсгөлд TRUE нөхцөл нэмнэ.', 'Excel 2016 болон түүнээс өмнөх хувилбарт байхгүй.'],
    version: '2019'
  },
  {
    name: 'AND',
    group: 'logical',
    syntax: 'AND(logical1, [logical2], ...)',
    purpose: 'Бүх нөхцөл үнэн бол TRUE буцаана.',
    args: [{ name: 'logical1', mn: 'Нөхцөл' }],
    example: { table: SCORES, formula: '=AND(B2>70,B3>70)', result: 'TRUE' },
    errors: ['AND-ийг дангаар нь бус IF дотор ашиглах нь түгээмэл.'],
    version: 'all'
  },
  {
    name: 'OR',
    group: 'logical',
    syntax: 'OR(logical1, [logical2], ...)',
    purpose: 'Аль нэг нөхцөл үнэн бол TRUE буцаана.',
    args: [{ name: 'logical1', mn: 'Нөхцөл' }],
    example: { table: SCORES, formula: '=OR(B4>70,B5>90)', result: 'TRUE' },
    errors: ['AND-тай андуурах.'],
    version: 'all'
  },
  {
    name: 'NOT',
    group: 'logical',
    syntax: 'NOT(logical)',
    purpose: 'Логик утгыг эсрэгээр нь сольно.',
    args: [{ name: 'logical', mn: 'Нөхцөл' }],
    example: { table: SCORES, formula: '=NOT(B2>80)', result: 'TRUE' },
    errors: ['Давхар үгүйсгэл нь томьёог ойлгоход хэцүү болгоно.'],
    version: 'all'
  },
  {
    name: 'IFERROR',
    group: 'logical',
    syntax: 'IFERROR(value, value_if_error)',
    purpose: 'Томьёо алдаа өгвөл өөр утга харуулна.',
    args: [
      { name: 'value', mn: 'Шалгах томьёо' },
      { name: 'value_if_error', mn: 'Алдаа гарсан үед харуулах утга' }
    ],
    example: { table: [['Дүн', 'Тоо'], [500, 0]], formula: '=IFERROR(A2/B2,"Тооцох боломжгүй")', result: 'Тооцох боломжгүй' },
    errors: ['Бүх алдааг нууж, жинхэнэ асуудлыг харагдахгүй болгох.'],
    version: '2007'
  },
  {
    name: 'COUNTIF',
    group: 'logical',
    syntax: 'COUNTIF(range, criteria)',
    purpose: 'Нөхцөлд тохирох нүдийг тоолно.',
    args: [
      { name: 'range', mn: 'Шалгах муж' },
      { name: 'criteria', mn: 'Нөхцөл (жишээ ">=70", "Улаанбаатар")' }
    ],
    example: { table: SCORES, formula: '=COUNTIF(B2:B5,">=70")', result: '3' },
    errors: ['Харьцуулах тэмдэгтэй нөхцөлийг хашилтгүй бичих.'],
    version: 'all'
  },
  {
    name: 'COUNTIFS',
    group: 'logical',
    syntax: 'COUNTIFS(range1, criteria1, [range2, criteria2], ...)',
    purpose: 'Олон нөхцөлийг зэрэг хангасан мөрийг тоолно.',
    args: [
      { name: 'range1', mn: 'Эхний муж' },
      { name: 'criteria1', mn: 'Эхний нөхцөл' }
    ],
    example: {
      table: [
        ['Хэлтэс', 'Цалин'],
        ['Санхүү', 1800000],
        ['Хууль', 2100000],
        ['Санхүү', 2300000],
        ['Хууль', 1600000]
      ],
      formula: '=COUNTIFS(A2:A5,"Санхүү",B2:B5,">2000000")',
      result: '1'
    },
    errors: ['Мужууд ижил хэмжээтэй биш бол #VALUE! гарна.'],
    version: '2007'
  },
  {
    name: 'SUMIF',
    group: 'logical',
    syntax: 'SUMIF(range, criteria, [sum_range])',
    purpose: 'Нөхцөлд тохирох мөрийн утгыг нэмнэ.',
    args: [
      { name: 'range', mn: 'Нөхцөл шалгах муж' },
      { name: 'criteria', mn: 'Нөхцөл' },
      { name: 'sum_range', mn: 'Нэмэх муж' }
    ],
    example: {
      table: [
        ['Хэлтэс', 'Зардал'],
        ['Санхүү', 120],
        ['Хууль', 80],
        ['Санхүү', 50]
      ],
      formula: '=SUMIF(A2:A4,"Санхүү",B2:B4)',
      result: '170'
    },
    errors: ['SUMIF-д нөхцөлийн муж эхэлдэг, SUMIFS-д нэмэх муж эхэлдгийг андуурах.'],
    version: 'all'
  },
  {
    name: 'SUMIFS',
    group: 'logical',
    syntax: 'SUMIFS(sum_range, criteria_range1, criteria1, ...)',
    purpose: 'Олон нөхцөл хангасан мөрийн утгыг нэмнэ.',
    args: [
      { name: 'sum_range', mn: 'Нэмэх муж' },
      { name: 'criteria_range1', mn: 'Эхний нөхцөлийн муж' },
      { name: 'criteria1', mn: 'Эхний нөхцөл' }
    ],
    example: {
      table: [
        ['Хэлтэс', 'Сар', 'Зардал'],
        ['Санхүү', 1, 120],
        ['Санхүү', 2, 90],
        ['Хууль', 1, 80]
      ],
      formula: '=SUMIFS(C2:C4,A2:A4,"Санхүү",B2:B4,1)',
      result: '120'
    },
    errors: ['Аргументын дараалал SUMIF-ээс өөр.'],
    version: '2007'
  },
  {
    name: 'AVERAGEIF',
    group: 'logical',
    syntax: 'AVERAGEIF(range, criteria, [average_range])',
    purpose: 'Нөхцөлд тохирох утгын дунджийг олно.',
    args: [
      { name: 'range', mn: 'Нөхцөл шалгах муж' },
      { name: 'criteria', mn: 'Нөхцөл' },
      { name: 'average_range', mn: 'Дундаж олох муж' }
    ],
    example: { table: SCORES, formula: '=AVERAGEIF(B2:B5,">=70")', result: '82.66666667' },
    errors: ['Тохирох мөр олдохгүй бол #DIV/0! гарна.'],
    version: '2007'
  },
  {
    name: 'AVERAGEIFS',
    group: 'logical',
    syntax: 'AVERAGEIFS(average_range, criteria_range1, criteria1, ...)',
    purpose: 'Олон нөхцөл хангасан утгын дунджийг олно.',
    args: [
      { name: 'average_range', mn: 'Дундаж олох муж' },
      { name: 'criteria_range1', mn: 'Нөхцөлийн муж' },
      { name: 'criteria1', mn: 'Нөхцөл' }
    ],
    example: {
      table: [
        ['Хэлтэс', 'Цалин'],
        ['Санхүү', 1800000],
        ['Хууль', 2100000],
        ['Санхүү', 2300000]
      ],
      formula: '=AVERAGEIFS(B2:B4,A2:A4,"Санхүү")',
      result: '2050000'
    },
    errors: ['Аргументын дараалал AVERAGEIF-ээс өөр.'],
    version: '2007'
  },
  // ----------------------------------------------------------------- text
  {
    name: 'LEFT',
    group: 'text',
    syntax: 'LEFT(text, [num_chars])',
    purpose: 'Текстийн зүүн талаас заасан тооны тэмдэгт авна.',
    args: [
      { name: 'text', mn: 'Текст' },
      { name: 'num_chars', mn: 'Авах тэмдэгтийн тоо (анхдагч 1)' }
    ],
    example: { table: [['Код'], ['УБ-2024-015']], formula: '=LEFT(A2,2)', result: 'УБ' },
    errors: ['Тоон утгаас авсан үр дүн текст болдог.'],
    version: 'all'
  },
  {
    name: 'RIGHT',
    group: 'text',
    syntax: 'RIGHT(text, [num_chars])',
    purpose: 'Текстийн баруун талаас тэмдэгт авна.',
    args: [
      { name: 'text', mn: 'Текст' },
      { name: 'num_chars', mn: 'Авах тэмдэгтийн тоо' }
    ],
    example: { table: [['Код'], ['УБ-2024-015']], formula: '=RIGHT(A2,3)', result: '015' },
    errors: ['Төгсгөлийн зайг тоолдгийг мартах — TRIM ашиглана.'],
    version: 'all'
  },
  {
    name: 'MID',
    group: 'text',
    syntax: 'MID(text, start_num, num_chars)',
    purpose: 'Текстийн дундаас заасан байрлалаас тэмдэгт авна.',
    args: [
      { name: 'text', mn: 'Текст' },
      { name: 'start_num', mn: 'Эхлэх байрлал (1-ээс)' },
      { name: 'num_chars', mn: 'Авах тэмдэгтийн тоо' }
    ],
    example: { table: [['Код'], ['УБ-2024-015']], formula: '=MID(A2,4,4)', result: '2024' },
    errors: ['Байрлалыг 0-ээс эхэлж тоолох — Excel-д 1-ээс эхэлнэ.'],
    version: 'all'
  },
  {
    name: 'LEN',
    group: 'text',
    syntax: 'LEN(text)',
    purpose: 'Текстийн тэмдэгтийн тоог буцаана (зай орно).',
    args: [{ name: 'text', mn: 'Текст' }],
    example: { table: [['Нэр'], ['Төрийн алба']], formula: '=LEN(A2)', result: '11' },
    errors: ['Зайг тоолдгийг мартах.'],
    version: 'all'
  },
  {
    name: 'TRIM',
    group: 'text',
    syntax: 'TRIM(text)',
    purpose: 'Илүүдэл зайг арилгаж, үг хооронд нэг зай үлдээнэ.',
    args: [{ name: 'text', mn: 'Текст' }],
    example: { table: [['Нэр'], ['  Бат   Дорж ']], formula: '=TRIM(A2)', result: 'Бат Дорж' },
    errors: ['Вэбээс хуулсан тасрахгүй зай (CHAR(160))-г арилгадаггүй.'],
    version: 'all'
  },
  {
    name: 'UPPER',
    group: 'text',
    syntax: 'UPPER(text)',
    purpose: 'Бүх үсгийг том болгоно.',
    args: [{ name: 'text', mn: 'Текст' }],
    example: { table: [['Нэр'], ['ulaanbaatar']], formula: '=UPPER(A2)', result: 'ULAANBAATAR' },
    errors: [],
    version: 'all'
  },
  {
    name: 'LOWER',
    group: 'text',
    syntax: 'LOWER(text)',
    purpose: 'Бүх үсгийг жижиг болгоно.',
    args: [{ name: 'text', mn: 'Текст' }],
    example: { table: [['Нэр'], ['МОНГОЛ']], formula: '=LOWER(A2)', result: 'монгол' },
    errors: [],
    version: 'all'
  },
  {
    name: 'PROPER',
    group: 'text',
    syntax: 'PROPER(text)',
    purpose: 'Үг бүрийн эхний үсгийг том болгоно.',
    args: [{ name: 'text', mn: 'Текст' }],
    example: { table: [['Нэр'], ['бат дорж']], formula: '=PROPER(A2)', result: 'Бат Дорж' },
    errors: ['Товчилсон үгсийг (жишээ "ТАЗ") буруу хувиргаж болно.'],
    version: 'all'
  },
  {
    name: 'CONCAT',
    group: 'text',
    syntax: 'CONCAT(text1, [text2], ...)',
    purpose: 'Текстүүдийг (муж оролцуулан) нэгтгэнэ.',
    args: [{ name: 'text1', mn: 'Нэгтгэх текст эсвэл муж' }],
    example: { table: [['Овог', 'Нэр'], ['Бат', 'Сараа']], formula: '=CONCAT(A2," ",B2)', result: 'Бат Сараа' },
    errors: ['Зайг тусад нь " " гэж нэмэхээ мартах.', 'Excel 2016 болон түүнээс өмнөх хувилбарт байхгүй.'],
    version: '2019'
  },
  {
    name: 'CONCATENATE',
    group: 'text',
    syntax: 'CONCATENATE(text1, [text2], ...)',
    purpose: 'Текстүүдийг нэгтгэнэ (хуучин хувилбартай нийцтэй байлгах функц).',
    args: [{ name: 'text1', mn: 'Нэгтгэх текст' }],
    example: { table: [['Овог', 'Нэр'], ['Бат', 'Сараа']], formula: '=CONCATENATE(A2,", ",B2)', result: 'Бат, Сараа' },
    errors: ['Мужийг (A2:B2) шууд нэгтгэдэггүй.'],
    version: 'all'
  },
  {
    name: 'TEXTJOIN',
    group: 'text',
    syntax: 'TEXTJOIN(delimiter, ignore_empty, text1, ...)',
    purpose: 'Тусгаарлагч тэмдэгттэйгээр текстүүдийг нэгтгэнэ.',
    args: [
      { name: 'delimiter', mn: 'Тусгаарлагч (жишээ ", ")' },
      { name: 'ignore_empty', mn: 'TRUE бол хоосон нүдийг алгасна' },
      { name: 'text1', mn: 'Нэгтгэх муж' }
    ],
    example: { table: [['Хот'], ['Дархан'], [''], ['Эрдэнэт']], formula: '=TEXTJOIN(", ",TRUE,A2:A4)', result: 'Дархан, Эрдэнэт' },
    errors: ['Excel 2016 болон түүнээс өмнөх хувилбарт байхгүй.'],
    version: '2019'
  },
  {
    name: 'FIND',
    group: 'text',
    syntax: 'FIND(find_text, within_text, [start_num])',
    purpose: 'Текст доторх хэсгийн байрлалыг олно (том/жижиг үсэг ялгана).',
    args: [
      { name: 'find_text', mn: 'Хайх текст' },
      { name: 'within_text', mn: 'Хайх газар' }
    ],
    example: { table: [['Имэйл'], ['bat@gov.mn']], formula: '=FIND("@",A2)', result: '4' },
    errors: ['Олдохгүй бол #VALUE! гарна.', 'Том/жижиг үсэг ялгадгийг мартах.'],
    version: 'all'
  },
  {
    name: 'SEARCH',
    group: 'text',
    syntax: 'SEARCH(find_text, within_text, [start_num])',
    purpose: 'Текстийн байрлалыг олно (том/жижиг үсэг ялгахгүй, * ? тэмдэг дэмжинэ).',
    args: [
      { name: 'find_text', mn: 'Хайх текст' },
      { name: 'within_text', mn: 'Хайх газар' }
    ],
    example: { table: [['Текст'], ['Microsoft Excel']], formula: '=SEARCH("excel",A2)', result: '11' },
    errors: ['FIND-тай ялгааг андуурах.'],
    version: 'all'
  },
  {
    name: 'SUBSTITUTE',
    group: 'text',
    syntax: 'SUBSTITUTE(text, old_text, new_text, [instance_num])',
    purpose: 'Текст доторх тодорхой хэсгийг өөр текстээр сольно.',
    args: [
      { name: 'text', mn: 'Эх текст' },
      { name: 'old_text', mn: 'Солих хэсэг' },
      { name: 'new_text', mn: 'Шинэ текст' }
    ],
    example: { table: [['Огноо'], ['2024.05.01']], formula: '=SUBSTITUTE(A2,".","-")', result: '2024-05-01' },
    errors: ['REPLACE-тэй андуурах: SUBSTITUTE агуулгаар, REPLACE байрлалаар сольдог.'],
    version: 'all'
  },
  {
    name: 'REPLACE',
    group: 'text',
    syntax: 'REPLACE(old_text, start_num, num_chars, new_text)',
    purpose: 'Заасан байрлалаас эхлэх тэмдэгтүүдийг өөр текстээр сольно.',
    args: [
      { name: 'old_text', mn: 'Эх текст' },
      { name: 'start_num', mn: 'Эхлэх байрлал' },
      { name: 'num_chars', mn: 'Солих тэмдэгтийн тоо' },
      { name: 'new_text', mn: 'Шинэ текст' }
    ],
    example: { table: [['Утас'], ['99112233']], formula: '=REPLACE(A2,3,4,"****")', result: '99****33' },
    errors: ['Тоон утга дээр ашиглахад үр дүн текст болдог.'],
    version: 'all'
  },
  // ----------------------------------------------------------------- date
  {
    name: 'TODAY',
    group: 'date',
    syntax: 'TODAY()',
    purpose: 'Өнөөдрийн огноог буцаана; файл нээх бүрт шинэчлэгдэнэ.',
    args: [],
    example: { table: [], formula: '=TODAY()', result: 'Өнөөдрийн огноо' },
    errors: ['Тогтмол огноо хэрэгтэй бол Ctrl+; ашиглана.'],
    version: 'all',
    volatile: true
  },
  {
    name: 'NOW',
    group: 'date',
    syntax: 'NOW()',
    purpose: 'Одоогийн огноо, цагийг буцаана.',
    args: [],
    example: { table: [], formula: '=NOW()', result: 'Одоогийн огноо, цаг' },
    errors: ['Тооцоолол бүрт өөрчлөгддөг.'],
    version: 'all',
    volatile: true
  },
  {
    name: 'DATE',
    group: 'date',
    syntax: 'DATE(year, month, day)',
    purpose: 'Он, сар, өдрөөс огноо үүсгэнэ.',
    args: [
      { name: 'year', mn: 'Он' },
      { name: 'month', mn: 'Сар' },
      { name: 'day', mn: 'Өдөр' }
    ],
    example: { table: [], formula: '=DATE(2024,7,11)', result: '2024-07-11' },
    errors: ['Үр дүн серийн тоо хэлбэрээр харагдвал нүдийг Date формат болгоно.'],
    version: 'all'
  },
  {
    name: 'DAY',
    group: 'date',
    syntax: 'DAY(serial_number)',
    purpose: 'Огнооны өдрийг (1–31) буцаана.',
    args: [{ name: 'serial_number', mn: 'Огноо' }],
    example: { table: [], formula: '=DAY(DATE(2024,7,11))', result: '11' },
    errors: [],
    version: 'all'
  },
  {
    name: 'MONTH',
    group: 'date',
    syntax: 'MONTH(serial_number)',
    purpose: 'Огнооны сарыг (1–12) буцаана.',
    args: [{ name: 'serial_number', mn: 'Огноо' }],
    example: { table: [], formula: '=MONTH(DATE(2024,7,11))', result: '7' },
    errors: [],
    version: 'all'
  },
  {
    name: 'YEAR',
    group: 'date',
    syntax: 'YEAR(serial_number)',
    purpose: 'Огнооны оныг буцаана.',
    args: [{ name: 'serial_number', mn: 'Огноо' }],
    example: { table: [], formula: '=YEAR(DATE(2024,7,11))', result: '2024' },
    errors: [],
    version: 'all'
  },
  {
    name: 'HOUR',
    group: 'date',
    syntax: 'HOUR(serial_number)',
    purpose: 'Цагийн утгаас цагийг (0–23) буцаана.',
    args: [{ name: 'serial_number', mn: 'Цаг' }],
    example: { table: [], formula: '=HOUR(TIME(14,30,0))', result: '14' },
    errors: [],
    version: 'all'
  },
  {
    name: 'MINUTE',
    group: 'date',
    syntax: 'MINUTE(serial_number)',
    purpose: 'Цагийн утгаас минутыг (0–59) буцаана.',
    args: [{ name: 'serial_number', mn: 'Цаг' }],
    example: { table: [], formula: '=MINUTE(TIME(14,30,0))', result: '30' },
    errors: [],
    version: 'all'
  },
  {
    name: 'DAYS',
    group: 'date',
    syntax: 'DAYS(end_date, start_date)',
    purpose: 'Хоёр огнооны хоорондох хоногийн тоог буцаана.',
    args: [
      { name: 'end_date', mn: 'Дуусах огноо' },
      { name: 'start_date', mn: 'Эхлэх огноо' }
    ],
    example: { table: [], formula: '=DAYS(DATE(2024,3,1),DATE(2024,2,1))', result: '29', explain: '2024 он өндөр жил тул 2-р сар 29 хоногтой.' },
    errors: ['Аргументын дараалал: эхэнд нь дуусах огноо.'],
    version: '2013'
  },
  {
    name: 'NETWORKDAYS',
    group: 'date',
    syntax: 'NETWORKDAYS(start_date, end_date, [holidays])',
    purpose: 'Бямба, ням гарагийг хасч ажлын өдрийн тоог тооцно.',
    args: [
      { name: 'start_date', mn: 'Эхлэх огноо' },
      { name: 'end_date', mn: 'Дуусах огноо' },
      { name: 'holidays', mn: 'Нийтийн амралтын өдрүүдийн муж' }
    ],
    example: { table: [], formula: '=NETWORKDAYS(DATE(2024,7,1),DATE(2024,7,12))', result: '10', explain: 'Нийтийн амралтын өдрийг holidays аргументаар хасна.' },
    errors: ['Үндэсний баяр наадмын амралтыг holidays-д оруулахгүй бол тооцоо буруу гарна.'],
    version: 'all'
  },
  {
    name: 'EDATE',
    group: 'date',
    syntax: 'EDATE(start_date, months)',
    purpose: 'Огнооноос заасан тооны сарын өмнөх/дараах огноог буцаана.',
    args: [
      { name: 'start_date', mn: 'Эхлэх огноо' },
      { name: 'months', mn: 'Сарын тоо (сөрөг бол өмнө)' }
    ],
    example: { table: [], formula: '=EDATE(DATE(2024,1,31),1)', result: '2024-02-29' },
    errors: ['Үр дүнг Date форматаар харуулахаа мартах.'],
    version: 'all'
  },
  // ----------------------------------------------------------------- lookup
  {
    name: 'VLOOKUP',
    group: 'lookup',
    syntax: 'VLOOKUP(lookup_value, table_array, col_index_num, [range_lookup])',
    purpose: 'Хүснэгтийн эхний баганаас утга хайж, тухайн мөрийн заасан баганын утгыг буцаана.',
    args: [
      { name: 'lookup_value', mn: 'Хайх утга' },
      { name: 'table_array', mn: 'Хүснэгт' },
      { name: 'col_index_num', mn: 'Буцаах баганын дугаар (1-ээс)' },
      { name: 'range_lookup', mn: 'FALSE = яг тэнцүү, TRUE = ойролцоо' }
    ],
    example: {
      table: [
        ['Код', 'Хэлтэс'],
        [101, 'Санхүү'],
        [102, 'Хууль'],
        [103, 'Хүний нөөц']
      ],
      formula: '=VLOOKUP(102,A2:B4,2,FALSE)',
      result: 'Хууль'
    },
    errors: ['range_lookup-ийг орхивол ойролцоо хайлт хийж буруу үр дүн өгч болно.', 'Хайх утга эхний баганад байх ёстой.', 'Олдохгүй бол #N/A.'],
    version: 'all'
  },
  {
    name: 'HLOOKUP',
    group: 'lookup',
    syntax: 'HLOOKUP(lookup_value, table_array, row_index_num, [range_lookup])',
    purpose: 'Хүснэгтийн эхний мөрөөс хайж, заасан мөрийн утгыг буцаана.',
    args: [
      { name: 'lookup_value', mn: 'Хайх утга' },
      { name: 'table_array', mn: 'Хүснэгт' },
      { name: 'row_index_num', mn: 'Буцаах мөрийн дугаар' },
      { name: 'range_lookup', mn: 'FALSE = яг тэнцүү' }
    ],
    example: {
      table: [
        ['I улирал', 'II улирал', 'III улирал'],
        [120, 150, 130]
      ],
      formula: '=HLOOKUP("II улирал",A1:C2,2,FALSE)',
      result: '150'
    },
    errors: ['VLOOKUP-тэй андуурах (H = horizontal).'],
    version: 'all'
  },
  {
    name: 'XLOOKUP',
    group: 'lookup',
    syntax: 'XLOOKUP(lookup_value, lookup_array, return_array, [if_not_found], ...)',
    purpose: 'Аль ч чиглэлд хайж, харгалзах утгыг буцаана; анхдагчаар яг тэнцүүгээр хайна.',
    args: [
      { name: 'lookup_value', mn: 'Хайх утга' },
      { name: 'lookup_array', mn: 'Хайх муж' },
      { name: 'return_array', mn: 'Буцаах муж' },
      { name: 'if_not_found', mn: 'Олдохгүй үед харуулах утга' }
    ],
    example: {
      table: [
        ['Хэлтэс', 'Код'],
        ['Санхүү', 101],
        ['Хууль', 102]
      ],
      formula: '=XLOOKUP(102,B2:B3,A2:A3,"Олдсонгүй")',
      result: 'Хууль'
    },
    errors: ['Excel 2019 болон түүнээс өмнөх хувилбарт байхгүй — тэнд #NAME? гарна.'],
    version: '365'
  },
  {
    name: 'INDEX',
    group: 'lookup',
    syntax: 'INDEX(array, row_num, [column_num])',
    purpose: 'Муж доторх заасан мөр, баганын утгыг буцаана.',
    args: [
      { name: 'array', mn: 'Муж' },
      { name: 'row_num', mn: 'Мөрийн дугаар (мужид харьцангуй)' },
      { name: 'column_num', mn: 'Баганын дугаар' }
    ],
    example: { table: SCORES, formula: '=INDEX(A2:B5,3,1)', result: 'Тулга' },
    errors: ['Мөрийн дугаарыг worksheet-ийн дугаараар бус мужийн дотоод дугаараар өгнө.'],
    version: 'all'
  },
  {
    name: 'MATCH',
    group: 'lookup',
    syntax: 'MATCH(lookup_value, lookup_array, [match_type])',
    purpose: 'Утга муж дотор хэддүгээр байрлалд байгааг буцаана.',
    args: [
      { name: 'lookup_value', mn: 'Хайх утга' },
      { name: 'lookup_array', mn: 'Нэг мөр эсвэл баганын муж' },
      { name: 'match_type', mn: '0 = яг тэнцүү' }
    ],
    example: { table: SCORES, formula: '=MATCH("Сараа",A2:A5,0)', result: '2' },
    errors: ['match_type-ыг орхивол 1 (ойролцоо, эрэмбэлсэн) гэж үзнэ.'],
    version: 'all'
  },
  {
    name: 'FILTER',
    group: 'lookup',
    syntax: 'FILTER(array, include, [if_empty])',
    purpose: 'Нөхцөл хангасан мөрүүдийг динамик массив хэлбэрээр буцаана.',
    args: [
      { name: 'array', mn: 'Шүүх муж' },
      { name: 'include', mn: 'Нөхцөл (жишээ B2:B5>=80)' },
      { name: 'if_empty', mn: 'Хоосон үед харуулах утга' }
    ],
    example: { table: SCORES, formula: '=FILTER(A2:A5,B2:B5>=80)', result: 'Сараа; Номин', explain: 'Үр дүн доош хоёр нүдэнд "асгарна" (spill).' },
    errors: ['Үр дүн гарах нүднүүд хоосон биш бол #SPILL! гарна.', 'Хуучин хувилбарт байхгүй.'],
    version: '365'
  },
  {
    name: 'UNIQUE',
    group: 'lookup',
    syntax: 'UNIQUE(array, [by_col], [exactly_once])',
    purpose: 'Давхардалгүй утгуудын жагсаалтыг буцаана.',
    args: [{ name: 'array', mn: 'Муж' }],
    example: { table: [['Аймаг'], ['Төв'], ['Сэлэнгэ'], ['Төв']], formula: '=UNIQUE(A2:A4)', result: 'Төв; Сэлэнгэ' },
    errors: ['#SPILL! — үр дүнгийн нүднүүдийг чөлөөлнө.'],
    version: '365'
  },
  {
    name: 'SORT',
    group: 'lookup',
    syntax: 'SORT(array, [sort_index], [sort_order], [by_col])',
    purpose: 'Мужийг эрэмбэлсэн динамик массив буцаана; эх өгөгдөл өөрчлөгдөхгүй.',
    args: [
      { name: 'array', mn: 'Муж' },
      { name: 'sort_index', mn: 'Эрэмбэлэх баганын дугаар' },
      { name: 'sort_order', mn: '1 = өсөхөөр, -1 = буурахаар' }
    ],
    example: { table: SCORES, formula: '=SORT(B2:B5,1,-1)', result: '91; 85; 72; 64' },
    errors: ['Data → Sort командтай андуурах: SORT функц эх өгөгдлийг өөрчилдөггүй.'],
    version: '365'
  }
];

export const EXCEL_ERRORS: { code: string; cause: string; fix: string; example: string }[] = [
  { code: '#DIV/0!', cause: 'Тоог тэг эсвэл хоосон нүдэнд хуваасан.', fix: 'Хуваагчийг шалгах, эсвэл =IFERROR(A2/B2,0) ашиглах.', example: '=A2/B2 (B2 = 0)' },
  { code: '#VALUE!', cause: 'Тоо хүлээж буй газар текст орсон, эсвэл аргументын төрөл буруу.', fix: 'Нүднүүдийн утгыг тоо болгох, мужуудын хэмжээг тааруулах.', example: '="абв"+5' },
  { code: '#REF!', cause: 'Томьёоны заасан нүд устсан эсвэл хүчингүй хаяг болсон.', fix: 'Устгасан мөр/баганыг сэргээх эсвэл томьёог шинэчлэх.', example: 'B баганыг устгасны дараа =B2*2' },
  { code: '#NAME?', cause: 'Функцийн нэр буруу бичигдсэн, текстийг хашилтгүй бичсэн, эсвэл тухайн хувилбарт функц байхгүй.', fix: 'Нэрийг засах, текстийг "" дотор бичих.', example: '=SUMM(A1:A3)' },
  { code: '#N/A', cause: 'Хайлтын функц утга олсонгүй.', fix: 'Хайх утга байгаа эсэх, илүүдэл зай, төрлийг шалгах; IFNA/IFERROR ашиглах.', example: '=VLOOKUP(999,A2:B4,2,FALSE)' },
  { code: '#NUM!', cause: 'Тооны утга хүчингүй (сөрөг тооны язгуур, хэт том тоо).', fix: 'Оролтын утгыг шалгах.', example: '=SQRT(-4)' },
  { code: '#NULL!', cause: 'Огтлолцохгүй хоёр мужийг зайгаар (intersection) холбосон.', fix: 'Мужийг : эсвэл , тэмдгээр зөв бичих.', example: '=SUM(A1:A3 C1:C3)' },
  { code: '#SPILL!', cause: 'Динамик массивын үр дүн гарах нүднүүд хоосон биш.', fix: 'Үр дүн асгарах нүднүүдийг цэвэрлэх.', example: '=UNIQUE(A2:A10) доор утга байгаа' },
  { code: '#####', cause: 'Баганын өргөн утгыг харуулахад хүрэлцэхгүй, эсвэл сөрөг огноо.', fix: 'Баганыг өргөсгөх (зааг дээр давхар дарах).', example: 'Нарийн баганад урт тоо' }
];

export const EXCEL_LIMITS = [
  { version: 'Excel 2003 ба түүнээс өмнө (.xls)', rows: '65,536', columns: '256 (A – IV)' },
  { version: 'Excel 2007 ба түүнээс хойш (.xlsx)', rows: '1,048,576', columns: '16,384 (A – XFD)' }
];

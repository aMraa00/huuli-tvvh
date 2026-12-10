import { describe, expect, it } from 'vitest';
import { EXCEL_ERRORS, EXCEL_FUNCTIONS } from '../../backend/src/it/excelFunctions';
import { Workbook, evaluateFormula, tableSheet } from '@/lib/formula';

const run = (formula: string, table: (string | number)[][] = []) => evaluateFormula(formula, tableSheet(table)).display;

describe('Excel лавлахын жишээ томьёо', () => {
  for (const f of EXCEL_FUNCTIONS.filter((x) => !x.volatile)) {
    it(`${f.name}: ${f.example.formula} → ${f.example.result}`, () => {
      expect(run(f.example.formula, f.example.table)).toBe(f.example.result);
    });
  }

  it('TODAY/NOW нь бодит огноо буцаана (зохиомол утга биш)', () => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    expect(run('=TODAY()')).toBe(today);
    expect(run('=NOW()').startsWith(today)).toBe(true);
  });
});

describe('Томьёоны хөдөлгүүр', () => {
  it('үйлдлийн дараалал, хаалт, хувь', () => {
    expect(run('=2+3*4')).toBe('14');
    expect(run('=(2+3)*4')).toBe('20');
    expect(run('=2^3^2')).toBe('64');
    expect(run('=-2^2')).toBe('4');
    expect(run('=50%*200')).toBe('100');
    expect(run('="Бат"&" "&"Дорж"')).toBe('Бат Дорж');
    expect(run('=1/3')).toBe('0.3333333333');
  });

  it('харьцуулалт текстийн том жижиг үсэг ялгахгүй', () => {
    expect(run('="abc"="ABC"')).toBe('TRUE');
    expect(run('=5>3')).toBe('TRUE');
  });

  it('алдааны кодууд', () => {
    expect(run('=1/0')).toBe('#DIV/0!');
    expect(run('="абв"+5')).toBe('#VALUE!');
    expect(run('=SUMM(A1:A3)')).toBe('#NAME?');
    expect(run('=VLOOKUP(999,A1:B2,2,FALSE)', [[1, 'a'], [2, 'b']])).toBe('#N/A');
    expect(run('=SQRT(-4)')).toBe('#NUM!');
    expect(run('=VLOOKUP(1,A1:B2,5,FALSE)', [[1, 'a'], [2, 'b']])).toBe('#REF!');
  });

  it('дэмжигдээгүй функцэд зохиомол үр дүн өгөхгүй', () => {
    const r = evaluateFormula('=TEXT(A1,"0.00")', tableSheet([[1]]));
    expect(r.display).toBe('#UNSUPPORTED');
    expect(r.error?.message).toMatch(/дэмжихгүй/);
  });

  it('eval/Function ашиглахгүй — JS код томьёо болж ажиллахгүй', () => {
    expect(run('=alert(1)')).toBe('#NAME?');
    expect(run('=constructor')).toBe('#NAME?');
  });

  it('алдааны жагсаалтын жишээ кодууд хөдөлгүүрийн гаргах кодтой таарна', () => {
    const codes = new Set(EXCEL_ERRORS.map((e) => e.code));
    for (const c of ['#DIV/0!', '#VALUE!', '#NAME?', '#N/A', '#NUM!']) expect(codes.has(c)).toBe(true);
  });

  it('ажлын хуудас: томьёо доторх томьёо, тойрог лавлагаа', () => {
    const wb = new Workbook({ A1: '10', A2: '20', A3: '=A1+A2', A4: '=A3*2', B1: '=B2', B2: '=B1' });
    expect(wb.result('A3').display).toBe('30');
    expect(wb.result('A4').display).toBe('60');
    expect(wb.result('B1').display).toBe('#CIRC!');
  });

  it('; тусгаарлагч болон $ тогтмол хаяг', () => {
    expect(run('=SUM($A$1:A2;5)', [[1], [2]])).toBe('8');
  });
});

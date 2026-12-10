import { ERR, Matrix, XlError, evaluate, formatNumber, isErr, parseFormula, parseRef, refName, type Node, type Scalar, type Sheet, type Value } from './engine';
import { FUNCTIONS, KNOWN_UNSUPPORTED, fromSerial } from './functions';

export { Matrix, XlError, isErr, parseRef, refName };
export type { Scalar, Value };

export const SUPPORTED_FUNCTIONS = Object.keys(FUNCTIONS).sort();

type Hint = 'date' | 'datetime' | 'time' | null;
const DATE_FNS = new Set(['DATE', 'EDATE', 'EOMONTH', 'TODAY']);

function hintOf(node: Node): Hint {
  if (node.k !== 'call') return null;
  if (DATE_FNS.has(node.name)) return 'date';
  if (node.name === 'NOW') return 'datetime';
  if (node.name === 'TIME') return 'time';
  return null;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function formatScalar(v: Scalar | XlError, hint: Hint = null): string {
  if (isErr(v)) return v.code;
  if (v === null) return '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') {
    if (hint === 'date' || hint === 'datetime') {
      const { y, m, d } = fromSerial(v);
      const base = `${y}-${pad(m)}-${pad(d)}`;
      if (hint === 'date') return base;
      const secs = Math.round((v - Math.floor(v)) * 86400);
      return `${base} ${pad(Math.floor(secs / 3600))}:${pad(Math.floor(secs / 60) % 60)}`;
    }
    if (hint === 'time') {
      const secs = Math.round(v * 86400);
      return `${pad(Math.floor(secs / 3600))}:${pad(Math.floor(secs / 60) % 60)}:${pad(secs % 60)}`;
    }
    return formatNumber(v);
  }
  return v;
}

export interface FormulaResult {
  value: Value;
  /** Excel-ийн «General» форматтай ойролцоо текст; массив бол «; »-ээр нийлүүлнэ. */
  display: string;
  error?: XlError;
}

export function formatValue(value: Value, hint: Hint = null): string {
  if (value instanceof Matrix) return value.flat().map((x) => formatScalar(x, hint)).join('; ');
  return formatScalar(value, hint);
}

export function evaluateFormula(formula: string, sheet: Sheet): FormulaResult {
  const node = parseFormula(formula);
  if (isErr(node)) return { value: node, display: node.code, error: node };
  const value = evaluate(node, sheet, FUNCTIONS, KNOWN_UNSUPPORTED);
  const err = isErr(value) ? value : undefined;
  return { value, display: formatValue(value, hintOf(node)), error: err };
}

/** Энгийн хүснэгтээс (эхний мөр = 1-р мөр) хуудас үүсгэнэ. Хоосон текстийг хоосон нүд гэж үзнэ. */
export function tableSheet(table: (string | number | boolean | null)[][]): Sheet {
  return {
    get(r, c) {
      const v = table[r]?.[c];
      if (v === undefined || v === null || v === '') return null;
      return v;
    }
  };
}

/** Нүдэнд бичсэн утгыг төрөлд нь хөрвүүлнэ. */
export function parseLiteral(raw: string): Scalar {
  const s = raw.trim();
  if (s === '') return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (/^-?\d+(\.\d+)?%$/.test(s)) return Number(s.slice(0, -1)) / 100;
  const up = s.toUpperCase();
  if (up === 'TRUE' || up === 'FALSE') return up === 'TRUE';
  return raw;
}

/**
 * Симуляторын ажлын хуудас: нүд бүр нь түүхий оролт (тоо, текст, «=томьёо»).
 * Томьёо доторх томьёог дахин тооцоолж, тойрог лавлагааг илрүүлнэ.
 */
export class Workbook {
  private cache = new Map<string, { value: Value; display: string }>();
  private visiting = new Set<string>();

  constructor(private cells: Record<string, string>) {}

  raw(ref: string) {
    return this.cells[ref] ?? '';
  }

  result(ref: string): { value: Value; display: string } {
    const hit = this.cache.get(ref);
    if (hit) return hit;
    const raw = this.raw(ref);
    let out: { value: Value; display: string };
    if (raw.trim().startsWith('=')) {
      if (this.visiting.has(ref)) return { value: new XlError('#CIRC!', 'Тойрог лавлагаа: томьёо өөрийгөө заасан'), display: '#CIRC!' };
      this.visiting.add(ref);
      const r = evaluateFormula(raw, this.sheet);
      this.visiting.delete(ref);
      out = { value: r.value, display: r.display };
    } else {
      const v = parseLiteral(raw);
      out = { value: v, display: formatScalar(v) };
    }
    this.cache.set(ref, out);
    return out;
  }

  sheet: Sheet = {
    get: (r, c) => {
      if (r < 0 || c < 0) return ERR.ref();
      const v = this.result(refName(r, c)).value;
      if (v instanceof Matrix) return v.data[0]?.[0] ?? null;
      return v;
    }
  };
}

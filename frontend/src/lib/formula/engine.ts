/**
 * Сургалтын Excel симуляторын томьёоны хөдөлгүүр. Томьёог өөрийн задлагчаар (tokenizer + parser)
 * задалж, мод (AST)-оор тооцоолно — JavaScript eval / Function огт ашиглахгүй.
 * Дэмжээгүй функцийг зохиомол үр дүнгээр орлуулахгүй: «#UNSUPPORTED» алдаа буцаана.
 */

export type Scalar = number | string | boolean | null;

export class XlError {
  constructor(
    public code: string,
    public message?: string
  ) {}
}

export class Matrix {
  constructor(public data: (Scalar | XlError)[][]) {}
  get rows() {
    return this.data.length;
  }
  get cols() {
    return this.data[0]?.length ?? 0;
  }
  flat() {
    return this.data.flat();
  }
}

export type Value = Scalar | XlError | Matrix;

export interface Sheet {
  /** 0-ээс эхэлсэн мөр, баганын утга. Хоосон нүд — null. */
  get(row: number, col: number): Scalar | XlError;
}

export const ERR = {
  div0: () => new XlError('#DIV/0!', 'Тэгд хуваасан'),
  value: (m?: string) => new XlError('#VALUE!', m ?? 'Утгын төрөл буруу'),
  ref: (m?: string) => new XlError('#REF!', m ?? 'Хүчингүй нүдний хаяг'),
  name: (m?: string) => new XlError('#NAME?', m ?? 'Танихгүй нэр'),
  na: (m?: string) => new XlError('#N/A', m ?? 'Утга олдсонгүй'),
  num: (m?: string) => new XlError('#NUM!', m ?? 'Тооны утга хүчингүй'),
  calc: (m?: string) => new XlError('#CALC!', m ?? 'Үр дүн хоосон'),
  parse: (m: string) => new XlError('#ERROR!', m),
  unsupported: (name: string) => new XlError('#UNSUPPORTED', `${name} функцийг энэ сургалтын симулятор дэмжихгүй (бодит Excel-д ажиллана)`)
};

export const isErr = (v: unknown): v is XlError => v instanceof XlError;

// ---------------------------------------------------------------- tokenizer
type Tok =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'bool'; v: boolean }
  | { t: 'ref'; r: number; c: number }
  | { t: 'range'; r1: number; c1: number; r2: number; c2: number }
  | { t: 'fn'; v: string }
  | { t: 'name'; v: string }
  | { t: 'op'; v: string }
  | { t: 'sep' }
  | { t: 'lp' }
  | { t: 'rp' };

const colIndex = (letters: string) => [...letters.toUpperCase()].reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0) - 1;

export function parseRef(s: string): { r: number; c: number } | null {
  const m = /^\$?([A-Za-z]{1,3})\$?(\d{1,7})$/.exec(s);
  if (!m) return null;
  const r = Number(m[2]) - 1;
  if (r < 0) return null;
  return { r, c: colIndex(m[1]) };
}

export const refName = (r: number, c: number) => {
  let s = '';
  let n = c + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return `${s}${r + 1}`;
};

function tokenize(src: string): Tok[] | XlError {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      let s = '';
      i++;
      for (;;) {
        if (i >= src.length) return ERR.parse('Хашилт (") хаагдаагүй');
        if (src[i] === '"') {
          if (src[i + 1] === '"') {
            s += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        s += src[i++];
      }
      out.push({ t: 'str', v: s });
      continue;
    }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(src.slice(i));
    if (num) {
      out.push({ t: 'num', v: Number(num[0]) });
      i += num[0].length;
      continue;
    }
    const word = /^\$?[A-Za-z_][A-Za-z0-9_.]*\$?\d*(:\$?[A-Za-z]{1,3}\$?\d+)?/.exec(src.slice(i));
    if (word) {
      const w = word[0];
      i += w.length;
      if (w.includes(':')) {
        const [a, b] = w.split(':');
        const ra = parseRef(a);
        const rb = parseRef(b);
        if (!ra || !rb) return ERR.ref(`Муж буруу: ${w}`);
        out.push({ t: 'range', r1: Math.min(ra.r, rb.r), c1: Math.min(ra.c, rb.c), r2: Math.max(ra.r, rb.r), c2: Math.max(ra.c, rb.c) });
        continue;
      }
      let j = i;
      while (j < src.length && /\s/.test(src[j])) j++;
      if (src[j] === '(') {
        out.push({ t: 'fn', v: w.toUpperCase() });
        continue;
      }
      const ref = parseRef(w);
      if (ref) {
        out.push({ t: 'ref', ...ref });
        continue;
      }
      const up = w.toUpperCase();
      if (up === 'TRUE' || up === 'FALSE') out.push({ t: 'bool', v: up === 'TRUE' });
      else out.push({ t: 'name', v: w });
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>') {
      out.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if ('+-*/^&=<>%'.includes(ch)) {
      out.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    if (ch === ',' || ch === ';') {
      out.push({ t: 'sep' });
      i++;
      continue;
    }
    if (ch === '(') {
      out.push({ t: 'lp' });
      i++;
      continue;
    }
    if (ch === ')') {
      out.push({ t: 'rp' });
      i++;
      continue;
    }
    return ERR.parse(`Танихгүй тэмдэгт: ${ch}`);
  }
  return out;
}

// ---------------------------------------------------------------- parser
export type Node =
  | { k: 'num'; v: number }
  | { k: 'str'; v: string }
  | { k: 'bool'; v: boolean }
  | { k: 'ref'; r: number; c: number }
  | { k: 'range'; r1: number; c1: number; r2: number; c2: number }
  | { k: 'call'; name: string; args: Node[] }
  | { k: 'name'; v: string }
  | { k: 'un'; op: string; e: Node }
  | { k: 'pct'; e: Node }
  | { k: 'bin'; op: string; l: Node; r: Node };

const PREC: Record<string, number> = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };

class Parser {
  i = 0;
  constructor(private toks: Tok[]) {}
  peek() {
    return this.toks[this.i];
  }
  next() {
    return this.toks[this.i++];
  }
  expr(minPrec = 1): Node {
    let left = this.unary();
    for (;;) {
      const t = this.peek();
      if (!t || t.t !== 'op' || !(t.v in PREC) || PREC[t.v] < minPrec) break;
      this.next();
      const p = PREC[t.v];
      // ^ нь Excel-д зүүнээс баруун тийш тооцогдоно
      const right = this.expr(p + 1);
      left = { k: 'bin', op: t.v, l: left, r: right };
    }
    return left;
  }
  unary(): Node {
    const t = this.peek();
    if (t && t.t === 'op' && (t.v === '-' || t.v === '+')) {
      this.next();
      return { k: 'un', op: t.v, e: this.unary() };
    }
    return this.postfix();
  }
  postfix(): Node {
    let e = this.primary();
    while (this.peek()?.t === 'op' && (this.peek() as { v: string }).v === '%') {
      this.next();
      e = { k: 'pct', e };
    }
    return e;
  }
  primary(): Node {
    const t = this.next();
    if (!t) throw new Error('Томьёо дутуу байна');
    switch (t.t) {
      case 'num':
        return { k: 'num', v: t.v };
      case 'str':
        return { k: 'str', v: t.v };
      case 'bool':
        return { k: 'bool', v: t.v };
      case 'ref':
        return { k: 'ref', r: t.r, c: t.c };
      case 'range':
        return { k: 'range', r1: t.r1, c1: t.c1, r2: t.r2, c2: t.c2 };
      case 'name':
        return { k: 'name', v: t.v };
      case 'lp': {
        const e = this.expr();
        if (this.next()?.t !== 'rp') throw new Error('Хаалт ")" дутуу');
        return e;
      }
      case 'fn': {
        if (this.next()?.t !== 'lp') throw new Error('Функцийн "(" дутуу');
        const args: Node[] = [];
        if (this.peek()?.t === 'rp') {
          this.next();
          return { k: 'call', name: t.v, args };
        }
        for (;;) {
          if (this.peek()?.t === 'sep' || this.peek()?.t === 'rp') args.push({ k: 'str', v: '' });
          else args.push(this.expr());
          const n = this.next();
          if (n?.t === 'rp') break;
          if (n?.t !== 'sep') throw new Error(`${t.v} функцийн аргументын хооронд таслал дутуу`);
        }
        return { k: 'call', name: t.v, args };
      }
      default:
        throw new Error('Томьёоны бүтэц буруу');
    }
  }
}

export function parseFormula(formula: string): Node | XlError {
  const src = formula.trim().replace(/^=/, '');
  if (!src) return ERR.parse('Томьёо хоосон');
  const toks = tokenize(src);
  if (isErr(toks)) return toks;
  const p = new Parser(toks);
  try {
    const node = p.expr();
    if (p.i < toks.length) return ERR.parse('Томьёоны төгсгөлд илүү тэмдэгт байна');
    return node;
  } catch (e) {
    return ERR.parse((e as Error).message);
  }
}

// ---------------------------------------------------------------- coercion
export function toNumber(v: Scalar | XlError): number | XlError {
  if (isErr(v)) return v;
  if (v === null) return 0;
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const s = v.trim();
  if (s === '') return ERR.value('Хоосон текстийг тоо болгох боломжгүй');
  const pct = /^(-?\d+(?:\.\d+)?)%$/.exec(s);
  if (pct) return Number(pct[1]) / 100;
  const n = Number(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : ERR.value(`"${v}" нь тоо биш`);
}

export function toText(v: Scalar | XlError): string | XlError {
  if (isErr(v)) return v;
  if (v === null) return '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') return formatNumber(v);
  return v;
}

export function toBool(v: Scalar | XlError): boolean | XlError {
  if (isErr(v)) return v;
  if (v === null) return false;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  const up = v.trim().toUpperCase();
  if (up === 'TRUE') return true;
  if (up === 'FALSE') return false;
  return ERR.value(`"${v}" нь логик утга биш`);
}

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '#NUM!';
  if (Number.isInteger(n)) return String(n);
  return String(parseFloat(n.toPrecision(10)));
}

// ---------------------------------------------------------------- evaluation
export type Fn = (args: Node[], ctx: Ctx) => Value;

export interface Ctx {
  sheet: Sheet;
  eval: (n: Node) => Value;
  /** Тухайн аргументыг скаляр болгоно (муж бол зүүн дээд нүд биш — #VALUE!). */
  scalar: (n: Node) => Scalar | XlError;
}

export function scalarOf(v: Value): Scalar | XlError {
  if (v instanceof Matrix) {
    if (v.rows === 1 && v.cols === 1) return v.data[0][0];
    return ERR.value('Нэг нүд хүлээж байхад муж ирсэн');
  }
  return v;
}

function lift2(a: Value, b: Value, f: (x: Scalar | XlError, y: Scalar | XlError) => Scalar | XlError): Value {
  if (!(a instanceof Matrix) && !(b instanceof Matrix)) return f(a, b);
  const A = a instanceof Matrix ? a : null;
  const B = b instanceof Matrix ? b : null;
  const rows = Math.max(A?.rows ?? 1, B?.rows ?? 1);
  const cols = Math.max(A?.cols ?? 1, B?.cols ?? 1);
  const pick = (m: Matrix | null, s: Value, r: number, c: number): Scalar | XlError => {
    if (!m) return s as Scalar | XlError;
    const rr = m.rows === 1 ? 0 : r;
    const cc = m.cols === 1 ? 0 : c;
    return m.data[rr]?.[cc] ?? ERR.na('Мужийн хэмжээ таарахгүй');
  };
  const data = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => f(pick(A, a, r, c), pick(B, b, r, c))));
  return new Matrix(data);
}

function compare(x: Scalar, y: Scalar): number {
  // Excel: тоо < текст < логик; хоосон нүдийг тухайн төрлийн «хоосон» утгаар
  const rank = (v: Scalar) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : typeof v === 'boolean' ? 2 : -1);
  if (x === null) x = typeof y === 'string' ? '' : typeof y === 'boolean' ? false : 0;
  if (y === null) y = typeof x === 'string' ? '' : typeof x === 'boolean' ? false : 0;
  const rx = rank(x);
  const ry = rank(y);
  if (rx !== ry) return rx - ry;
  if (typeof x === 'string' && typeof y === 'string') return x.toLowerCase().localeCompare(y.toLowerCase());
  return Number(x) - Number(y);
}

function binary(op: string, x: Scalar | XlError, y: Scalar | XlError): Scalar | XlError {
  if (isErr(x)) return x;
  if (isErr(y)) return y;
  switch (op) {
    case '&': {
      const a = toText(x);
      const b = toText(y);
      return isErr(a) ? a : isErr(b) ? b : a + b;
    }
    case '=':
      return compare(x, y) === 0;
    case '<>':
      return compare(x, y) !== 0;
    case '<':
      return compare(x, y) < 0;
    case '>':
      return compare(x, y) > 0;
    case '<=':
      return compare(x, y) <= 0;
    case '>=':
      return compare(x, y) >= 0;
  }
  const a = toNumber(x);
  const b = toNumber(y);
  if (isErr(a)) return a;
  if (isErr(b)) return b;
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '*':
      return a * b;
    case '/':
      return b === 0 ? ERR.div0() : a / b;
    case '^': {
      const r = Math.pow(a, b);
      return Number.isFinite(r) ? r : ERR.num();
    }
  }
  return ERR.value();
}

export function evaluate(node: Node, sheet: Sheet, fns: Record<string, Fn>, knownNames: Set<string>): Value {
  const ctx: Ctx = {
    sheet,
    eval: (n) => ev(n),
    scalar: (n) => scalarOf(ev(n))
  };
  function ev(n: Node): Value {
    switch (n.k) {
      case 'num':
        return n.v;
      case 'str':
        return n.v;
      case 'bool':
        return n.v;
      case 'ref':
        return sheet.get(n.r, n.c);
      case 'range': {
        const data: (Scalar | XlError)[][] = [];
        for (let r = n.r1; r <= n.r2; r++) {
          const row: (Scalar | XlError)[] = [];
          for (let c = n.c1; c <= n.c2; c++) row.push(sheet.get(r, c));
          data.push(row);
        }
        return new Matrix(data);
      }
      case 'name':
        return ERR.name(`"${n.v}" нэр тодорхойлогдоогүй (текстийг "" дотор бичнэ)`);
      case 'un': {
        const v = ev(n.e);
        return lift2(v, 0, (x) => {
          const num = toNumber(x as Scalar | XlError);
          return isErr(num) ? num : n.op === '-' ? -num : num;
        });
      }
      case 'pct':
        return lift2(ev(n.e), 0, (x) => {
          const num = toNumber(x as Scalar | XlError);
          return isErr(num) ? num : num / 100;
        });
      case 'bin':
        return lift2(ev(n.l), ev(n.r), (x, y) => binary(n.op, x, y));
      case 'call': {
        const f = fns[n.name];
        if (f) return f(n.args, ctx);
        if (knownNames.has(n.name)) return ERR.unsupported(n.name);
        return ERR.name(`${n.name} нэртэй функц Excel-д байхгүй — нэрийг шалгана уу`);
      }
    }
  }
  return ev(node);
}

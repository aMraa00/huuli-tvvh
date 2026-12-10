import { ERR, Matrix, isErr, toBool, toNumber, toText, type Ctx, type Fn, type Node, type Scalar, type Value, type XlError } from './engine';

type Cell = Scalar | XlError;

// ---------------------------------------------------------------- helpers
const firstErr = (xs: Cell[]) => xs.find(isErr) as XlError | undefined;

/** Аргументын бүх утга: муж бол нүднүүд (isRange=true), эс бөгөөс скаляр. */
function collect(args: Node[], ctx: Ctx): { v: Cell; fromRange: boolean }[] {
  const out: { v: Cell; fromRange: boolean }[] = [];
  for (const a of args) {
    const v = ctx.eval(a);
    if (v instanceof Matrix) for (const x of v.flat()) out.push({ v: x, fromRange: true });
    else out.push({ v, fromRange: false });
  }
  return out;
}

/** SUM/AVERAGE/MIN/MAX: мужийн доторх текст, логик, хоосныг алгасна; шууд аргументыг тоо болгоно. */
function numbers(args: Node[], ctx: Ctx): number[] | XlError {
  const nums: number[] = [];
  for (const { v, fromRange } of collect(args, ctx)) {
    if (isErr(v)) return v;
    if (fromRange) {
      if (typeof v === 'number') nums.push(v);
      continue;
    }
    const n = toNumber(v);
    if (isErr(n)) return n;
    nums.push(n);
  }
  return nums;
}

const num = (ctx: Ctx, n: Node | undefined, def?: number): number | XlError => {
  if (!n) return def ?? ERR.value('Аргумент дутуу');
  return toNumber(ctx.scalar(n));
};
const text = (ctx: Ctx, n: Node | undefined, def?: string): string | XlError => {
  if (!n) return def ?? ERR.value('Аргумент дутуу');
  return toText(ctx.scalar(n));
};
const matrix = (ctx: Ctx, n: Node | undefined): Matrix | XlError => {
  if (!n) return ERR.value('Муж дутуу');
  const v = ctx.eval(n);
  if (v instanceof Matrix) return v;
  if (isErr(v)) return v;
  return new Matrix([[v]]);
};
const need = (args: Node[], min: number, max: number, name: string): XlError | null =>
  args.length < min || args.length > max ? ERR.value(`${name}: аргументын тоо буруу (${min}${max === Infinity ? '+' : max !== min ? `–${max}` : ''})`) : null;

function round(n: number, digits: number, mode: 'round' | 'up' | 'down') {
  const f = Math.pow(10, digits);
  const x = Math.abs(n) * f;
  const eps = 1e-9;
  const r = mode === 'round' ? Math.floor(x + 0.5 + eps) : mode === 'up' ? Math.ceil(x - eps) : Math.floor(x + eps);
  return (Math.sign(n) * r) / f;
}

// ---------------------------------------------------------------- criteria (COUNTIF гэх мэт)
function criteria(c: Cell): ((v: Cell) => boolean) | XlError {
  if (isErr(c)) return c;
  if (typeof c === 'number' || typeof c === 'boolean') return (v) => v === c || (typeof v === 'string' && v.trim() !== '' && Number(v) === c);
  const s = c ?? '';
  const m = /^(<=|>=|<>|<|>|=)?(.*)$/s.exec(s)!;
  const op = m[1] ?? '=';
  const rhs = m[2];
  const rn = rhs.trim() !== '' && Number.isFinite(Number(rhs)) ? Number(rhs) : null;
  if (rn !== null) {
    return (v) => {
      const x = typeof v === 'number' ? v : null;
      if (x === null) return op === '<>';
      switch (op) {
        case '=':
          return x === rn;
        case '<>':
          return x !== rn;
        case '<':
          return x < rn;
        case '>':
          return x > rn;
        case '<=':
          return x <= rn;
        default:
          return x >= rn;
      }
    };
  }
  const pattern = new RegExp(`^${rhs.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, 'is');
  return (v) => {
    const t = v === null ? '' : typeof v === 'string' ? v : null;
    if (op === '=') return t !== null && pattern.test(t);
    if (op === '<>') return t === null || !pattern.test(t);
    if (t === null) return false;
    const cmp = t.toLowerCase().localeCompare(rhs.toLowerCase());
    return op === '<' ? cmp < 0 : op === '>' ? cmp > 0 : op === '<=' ? cmp <= 0 : cmp >= 0;
  };
}

/** Олон (муж, нөхцөл) хосоор тохирох мөрийн индекс. */
function matchRows(ctx: Ctx, pairs: Node[]): boolean[] | XlError {
  let mask: boolean[] | null = null;
  for (let i = 0; i < pairs.length; i += 2) {
    const range = matrix(ctx, pairs[i]);
    if (isErr(range)) return range;
    const test = criteria(ctx.scalar(pairs[i + 1]));
    if (isErr(test)) return test;
    const cells = range.flat();
    if (mask && mask.length !== cells.length) return ERR.value('Нөхцөлийн мужууд ижил хэмжээтэй байх ёстой');
    const m: boolean[] = cells.map((v) => test(v));
    mask = mask ? mask.map((x, j) => x && m[j]) : m;
  }
  return mask ?? [];
}

// ---------------------------------------------------------------- dates
const DAY_MS = 86_400_000;
const EPOCH = Date.UTC(1899, 11, 30);
export const toSerial = (y: number, m: number, d: number) => (Date.UTC(y, m - 1, d) - EPOCH) / DAY_MS;
export const fromSerial = (s: number) => {
  const d = new Date(EPOCH + Math.floor(s) * DAY_MS);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: d.getUTCDay() };
};
const serialArg = (ctx: Ctx, n: Node | undefined): number | XlError => {
  if (!n) return ERR.value('Огноо дутуу');
  const v = ctx.scalar(n);
  if (typeof v === 'string') {
    const m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(v.trim());
    if (m) return toSerial(Number(m[1]), Number(m[2]), Number(m[3]));
  }
  const x = toNumber(v);
  if (isErr(x)) return x;
  return x < 0 ? ERR.num('Сөрөг огноо') : x;
};
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

// ---------------------------------------------------------------- lookups
function equalsLookup(a: Cell, b: Cell) {
  if (isErr(a) || isErr(b)) return false;
  if (typeof a === 'string' && typeof b === 'string') return a.toLowerCase() === b.toLowerCase();
  if (typeof a === 'number' && typeof b === 'string') return b.trim() !== '' && Number(b) === a;
  if (typeof b === 'number' && typeof a === 'string') return a.trim() !== '' && Number(a) === b;
  return a === b;
}
function lessOrEqual(a: Cell, b: Cell) {
  if (typeof a === 'number' && typeof b === 'number') return a <= b;
  if (typeof a === 'string' && typeof b === 'string') return a.toLowerCase().localeCompare(b.toLowerCase()) <= 0;
  return false;
}
/** Эрэмбэлэгдсэн жагсаалтаас key-ээс хэтрэхгүй хамгийн сүүлийн байрлал. */
function approxIndex(list: Cell[], key: Cell) {
  let idx = -1;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === null) continue;
    if (lessOrEqual(list[i], key)) idx = i;
    else break;
  }
  return idx;
}

const keyOf = (v: Cell) => (isErr(v) ? v.code : typeof v === 'string' ? `s:${v.toLowerCase()}` : `${typeof v}:${String(v)}`);

function sortCompare(a: Cell, b: Cell) {
  const rank = (v: Cell) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : typeof v === 'boolean' ? 2 : 3);
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'string' && typeof b === 'string') return a.toLowerCase().localeCompare(b.toLowerCase());
  return Number(a) - Number(b);
}

// ---------------------------------------------------------------- functions
const agg =
  (name: string, f: (xs: number[]) => number | XlError): Fn =>
  (args, ctx) => {
    if (!args.length) return ERR.value(`${name}: аргумент дутуу`);
    const xs = numbers(args, ctx);
    return isErr(xs) ? xs : f(xs);
  };

const unaryNum =
  (name: string, f: (x: number) => number | XlError): Fn =>
  (args, ctx) => {
    const e = need(args, 1, 1, name);
    if (e) return e;
    const x = num(ctx, args[0]);
    return isErr(x) ? x : f(x);
  };

const textFn =
  (name: string, f: (s: string) => string): Fn =>
  (args, ctx) => {
    const e = need(args, 1, 1, name);
    if (e) return e;
    const s = text(ctx, args[0]);
    return isErr(s) ? s : f(s);
  };

const roundFn =
  (name: string, mode: 'round' | 'up' | 'down'): Fn =>
  (args, ctx) => {
    const e = need(args, 1, 2, name);
    if (e) return e;
    const x = num(ctx, args[0]);
    const d = num(ctx, args[1], 0);
    if (isErr(x)) return x;
    if (isErr(d)) return d;
    return round(x, Math.trunc(d), mode);
  };

const ifsAgg =
  (kind: 'count' | 'sum' | 'avg', multi: boolean): Fn =>
  (args, ctx) => {
    if (!multi) {
      const e = need(args, 2, kind === 'count' ? 2 : 3, kind === 'count' ? 'COUNTIF' : kind === 'sum' ? 'SUMIF' : 'AVERAGEIF');
      if (e) return e;
      const mask = matchRows(ctx, [args[0], args[1]]);
      if (isErr(mask)) return mask;
      if (kind === 'count') return mask.filter(Boolean).length;
      const target = matrix(ctx, args[2] ?? args[0]);
      if (isErr(target)) return target;
      const vals = target.flat().filter((v, i) => mask[i] && typeof v === 'number') as number[];
      if (kind === 'sum') return vals.reduce((s, v) => s + v, 0);
      return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : ERR.div0();
    }
    if (kind === 'count') {
      if (args.length < 2 || args.length % 2) return ERR.value('COUNTIFS: муж, нөхцөлийг хосоор өгнө');
      const mask = matchRows(ctx, args);
      return isErr(mask) ? mask : mask.filter(Boolean).length;
    }
    if (args.length < 3 || (args.length - 1) % 2) return ERR.value('Нэмэх/дундаж муж, дараа нь муж-нөхцөлийн хос өгнө');
    const target = matrix(ctx, args[0]);
    if (isErr(target)) return target;
    const mask = matchRows(ctx, args.slice(1));
    if (isErr(mask)) return mask;
    const cells = target.flat();
    if (cells.length !== mask.length) return ERR.value('Мужууд ижил хэмжээтэй байх ёстой');
    const vals = cells.filter((v, i) => mask[i] && typeof v === 'number') as number[];
    if (kind === 'sum') return vals.reduce((s, v) => s + v, 0);
    return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : ERR.div0();
  };

export const FUNCTIONS: Record<string, Fn> = {
  // ---- basic
  SUM: agg('SUM', (xs) => xs.reduce((s, x) => s + x, 0)),
  AVERAGE: agg('AVERAGE', (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : ERR.div0())),
  MIN: agg('MIN', (xs) => (xs.length ? Math.min(...xs) : 0)),
  MAX: agg('MAX', (xs) => (xs.length ? Math.max(...xs) : 0)),
  PRODUCT: agg('PRODUCT', (xs) => (xs.length ? xs.reduce((s, x) => s * x, 1) : 0)),
  COUNT: (args, ctx) => collect(args, ctx).filter(({ v, fromRange }) => typeof v === 'number' || (!fromRange && !isErr(v) && !isErr(toNumber(v)) && v !== null)).length,
  COUNTA: (args, ctx) => collect(args, ctx).filter(({ v }) => v !== null && v !== '').length,
  COUNTBLANK: (args, ctx) => {
    const m = matrix(ctx, args[0]);
    return isErr(m) ? m : m.flat().filter((v) => v === null || v === '').length;
  },
  ROUND: roundFn('ROUND', 'round'),
  ROUNDUP: roundFn('ROUNDUP', 'up'),
  ROUNDDOWN: roundFn('ROUNDDOWN', 'down'),
  ABS: unaryNum('ABS', Math.abs),
  INT: unaryNum('INT', Math.floor),
  SQRT: unaryNum('SQRT', (x) => (x < 0 ? ERR.num('Сөрөг тооны язгуур') : Math.sqrt(x))),
  MOD: (args, ctx) => {
    const e = need(args, 2, 2, 'MOD');
    if (e) return e;
    const a = num(ctx, args[0]);
    const b = num(ctx, args[1]);
    if (isErr(a)) return a;
    if (isErr(b)) return b;
    if (b === 0) return ERR.div0();
    return a - b * Math.floor(a / b);
  },
  POWER: (args, ctx) => {
    const e = need(args, 2, 2, 'POWER');
    if (e) return e;
    const a = num(ctx, args[0]);
    const b = num(ctx, args[1]);
    if (isErr(a)) return a;
    if (isErr(b)) return b;
    const r = Math.pow(a, b);
    return Number.isFinite(r) ? r : ERR.num();
  },
  SUMPRODUCT: (args, ctx) => {
    const ms = args.map((a) => matrix(ctx, a));
    const bad = ms.find(isErr);
    if (bad) return bad as XlError;
    const mats = ms as Matrix[];
    const len = mats[0]?.flat().length ?? 0;
    if (mats.some((m) => m.flat().length !== len)) return ERR.value('Мужууд ижил хэмжээтэй байх ёстой');
    let s = 0;
    for (let i = 0; i < len; i++) s += mats.reduce((p, m) => p * (typeof m.flat()[i] === 'number' ? (m.flat()[i] as number) : 0), 1);
    return s;
  },

  // ---- logical
  IF: (args, ctx) => {
    const e = need(args, 2, 3, 'IF');
    if (e) return e;
    const c = toBool(ctx.scalar(args[0]));
    if (isErr(c)) return c;
    if (c) return ctx.eval(args[1]);
    return args[2] ? ctx.eval(args[2]) : false;
  },
  IFS: (args, ctx) => {
    if (args.length < 2 || args.length % 2) return ERR.value('IFS: нөхцөл, утгыг хосоор өгнө');
    for (let i = 0; i < args.length; i += 2) {
      const c = toBool(ctx.scalar(args[i]));
      if (isErr(c)) return c;
      if (c) return ctx.eval(args[i + 1]);
    }
    return ERR.na('IFS: аль ч нөхцөл биелсэнгүй');
  },
  AND: (args, ctx) => {
    const vals = collect(args, ctx).filter(({ v, fromRange }) => !(fromRange && (v === null || typeof v === 'string')));
    const err = firstErr(vals.map((x) => x.v));
    if (err) return err;
    const bs = vals.map(({ v }) => toBool(v));
    const be = bs.find(isErr);
    if (be) return be as XlError;
    return bs.length ? bs.every(Boolean) : ERR.value('AND: логик утга алга');
  },
  OR: (args, ctx) => {
    const vals = collect(args, ctx).filter(({ v, fromRange }) => !(fromRange && (v === null || typeof v === 'string')));
    const err = firstErr(vals.map((x) => x.v));
    if (err) return err;
    const bs = vals.map(({ v }) => toBool(v));
    const be = bs.find(isErr);
    if (be) return be as XlError;
    return bs.length ? bs.some(Boolean) : ERR.value('OR: логик утга алга');
  },
  NOT: (args, ctx) => {
    const e = need(args, 1, 1, 'NOT');
    if (e) return e;
    const b = toBool(ctx.scalar(args[0]));
    return isErr(b) ? b : !b;
  },
  IFERROR: (args, ctx) => {
    const e = need(args, 2, 2, 'IFERROR');
    if (e) return e;
    const v = ctx.eval(args[0]);
    if (isErr(v) && v.code !== '#UNSUPPORTED') return ctx.eval(args[1]);
    return v;
  },
  IFNA: (args, ctx) => {
    const e = need(args, 2, 2, 'IFNA');
    if (e) return e;
    const v = ctx.eval(args[0]);
    return isErr(v) && v.code === '#N/A' ? ctx.eval(args[1]) : v;
  },
  CHOOSE: (args, ctx) => {
    if (args.length < 2) return ERR.value('CHOOSE: аргумент дутуу');
    const i = num(ctx, args[0]);
    if (isErr(i)) return i;
    const k = Math.trunc(i);
    return k >= 1 && k < args.length ? ctx.eval(args[k]) : ERR.value('CHOOSE: дугаар хязгаараас гарсан');
  },
  COUNTIF: ifsAgg('count', false),
  COUNTIFS: ifsAgg('count', true),
  SUMIF: ifsAgg('sum', false),
  SUMIFS: ifsAgg('sum', true),
  AVERAGEIF: ifsAgg('avg', false),
  AVERAGEIFS: ifsAgg('avg', true),

  // ---- text
  LEFT: (args, ctx) => {
    const s = text(ctx, args[0]);
    const n = num(ctx, args[1], 1);
    if (isErr(s)) return s;
    if (isErr(n)) return n;
    return n < 0 ? ERR.value() : [...s].slice(0, Math.trunc(n)).join('');
  },
  RIGHT: (args, ctx) => {
    const s = text(ctx, args[0]);
    const n = num(ctx, args[1], 1);
    if (isErr(s)) return s;
    if (isErr(n)) return n;
    if (n < 0) return ERR.value();
    const ch = [...s];
    return ch.slice(Math.max(0, ch.length - Math.trunc(n))).join('');
  },
  MID: (args, ctx) => {
    const e = need(args, 3, 3, 'MID');
    if (e) return e;
    const s = text(ctx, args[0]);
    const st = num(ctx, args[1]);
    const n = num(ctx, args[2]);
    if (isErr(s)) return s;
    if (isErr(st)) return st;
    if (isErr(n)) return n;
    if (st < 1 || n < 0) return ERR.value();
    return [...s].slice(Math.trunc(st) - 1, Math.trunc(st) - 1 + Math.trunc(n)).join('');
  },
  LEN: textFn('LEN', (s) => String([...s].length)),
  TRIM: textFn('TRIM', (s) => s.replace(/ +/g, ' ').trim()),
  UPPER: textFn('UPPER', (s) => s.toUpperCase()),
  LOWER: textFn('LOWER', (s) => s.toLowerCase()),
  PROPER: textFn('PROPER', (s) => s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())),
  CONCAT: (args, ctx) => {
    let out = '';
    for (const { v } of collect(args, ctx)) {
      const t = toText(v);
      if (isErr(t)) return t;
      out += t;
    }
    return out;
  },
  CONCATENATE: (args, ctx) => {
    let out = '';
    for (const a of args) {
      const t = text(ctx, a);
      if (isErr(t)) return t;
      out += t;
    }
    return out;
  },
  TEXTJOIN: (args, ctx) => {
    if (args.length < 3) return ERR.value('TEXTJOIN: аргумент дутуу');
    const d = text(ctx, args[0]);
    const skip = toBool(ctx.scalar(args[1]));
    if (isErr(d)) return d;
    if (isErr(skip)) return skip;
    const parts: string[] = [];
    for (const { v } of collect(args.slice(2), ctx)) {
      const t = toText(v);
      if (isErr(t)) return t;
      if (skip && t === '') continue;
      parts.push(t);
    }
    return parts.join(d);
  },
  FIND: (args, ctx) => {
    const e = need(args, 2, 3, 'FIND');
    if (e) return e;
    const f = text(ctx, args[0]);
    const s = text(ctx, args[1]);
    const st = num(ctx, args[2], 1);
    if (isErr(f)) return f;
    if (isErr(s)) return s;
    if (isErr(st)) return st;
    const i = s.indexOf(f, Math.trunc(st) - 1);
    return i < 0 ? ERR.value('Текст олдсонгүй') : i + 1;
  },
  SEARCH: (args, ctx) => {
    const e = need(args, 2, 3, 'SEARCH');
    if (e) return e;
    const f = text(ctx, args[0]);
    const s = text(ctx, args[1]);
    const st = num(ctx, args[2], 1);
    if (isErr(f)) return f;
    if (isErr(s)) return s;
    if (isErr(st)) return st;
    const i = s.toLowerCase().indexOf(f.toLowerCase(), Math.trunc(st) - 1);
    return i < 0 ? ERR.value('Текст олдсонгүй') : i + 1;
  },
  SUBSTITUTE: (args, ctx) => {
    const e = need(args, 3, 4, 'SUBSTITUTE');
    if (e) return e;
    const s = text(ctx, args[0]);
    const o = text(ctx, args[1]);
    const n = text(ctx, args[2]);
    if (isErr(s)) return s;
    if (isErr(o)) return o;
    if (isErr(n)) return n;
    if (!o) return s;
    if (!args[3]) return s.split(o).join(n);
    const k = num(ctx, args[3]);
    if (isErr(k)) return k;
    let idx = -1;
    for (let c = 0; c < k; c++) {
      idx = s.indexOf(o, idx + 1);
      if (idx < 0) return s;
    }
    return s.slice(0, idx) + n + s.slice(idx + o.length);
  },
  REPLACE: (args, ctx) => {
    const e = need(args, 4, 4, 'REPLACE');
    if (e) return e;
    const s = text(ctx, args[0]);
    const st = num(ctx, args[1]);
    const n = num(ctx, args[2]);
    const r = text(ctx, args[3]);
    if (isErr(s)) return s;
    if (isErr(st)) return st;
    if (isErr(n)) return n;
    if (isErr(r)) return r;
    const ch = [...s];
    return [...ch.slice(0, st - 1), r, ...ch.slice(st - 1 + n)].join('');
  },
  VALUE: (args, ctx) => {
    const e = need(args, 1, 1, 'VALUE');
    return e ?? toNumber(ctx.scalar(args[0]));
  },

  // ---- dates
  TODAY: () => {
    const d = new Date();
    return toSerial(d.getFullYear(), d.getMonth() + 1, d.getDate());
  },
  NOW: () => {
    const d = new Date();
    return toSerial(d.getFullYear(), d.getMonth() + 1, d.getDate()) + (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
  },
  DATE: (args, ctx) => {
    const e = need(args, 3, 3, 'DATE');
    if (e) return e;
    const y = num(ctx, args[0]);
    const m = num(ctx, args[1]);
    const d = num(ctx, args[2]);
    if (isErr(y)) return y;
    if (isErr(m)) return m;
    if (isErr(d)) return d;
    const yy = y < 1900 ? y + 1900 : y;
    const s = toSerial(Math.trunc(yy), Math.trunc(m), Math.trunc(d));
    return s < 1 ? ERR.num('1900 оноос өмнөх огноо') : s;
  },
  TIME: (args, ctx) => {
    const e = need(args, 3, 3, 'TIME');
    if (e) return e;
    const h = num(ctx, args[0]);
    const m = num(ctx, args[1]);
    const s = num(ctx, args[2]);
    if (isErr(h)) return h;
    if (isErr(m)) return m;
    if (isErr(s)) return s;
    const t = (h * 3600 + m * 60 + s) / 86400;
    return t < 0 ? ERR.num() : t - Math.floor(t);
  },
  DAY: (args, ctx) => {
    const s = serialArg(ctx, args[0]);
    return isErr(s) ? s : fromSerial(s).d;
  },
  MONTH: (args, ctx) => {
    const s = serialArg(ctx, args[0]);
    return isErr(s) ? s : fromSerial(s).m;
  },
  YEAR: (args, ctx) => {
    const s = serialArg(ctx, args[0]);
    return isErr(s) ? s : fromSerial(s).y;
  },
  HOUR: (args, ctx) => {
    const s = serialArg(ctx, args[0]);
    return isErr(s) ? s : Math.floor(Math.round((s - Math.floor(s)) * 86400) / 3600) % 24;
  },
  MINUTE: (args, ctx) => {
    const s = serialArg(ctx, args[0]);
    return isErr(s) ? s : Math.floor(Math.round((s - Math.floor(s)) * 86400) / 60) % 60;
  },
  WEEKDAY: (args, ctx) => {
    const s = serialArg(ctx, args[0]);
    const t = num(ctx, args[1], 1);
    if (isErr(s)) return s;
    if (isErr(t)) return t;
    const dow = fromSerial(s).dow;
    if (t === 1) return dow + 1;
    if (t === 2) return ((dow + 6) % 7) + 1;
    if (t === 3) return (dow + 6) % 7;
    return ERR.num('WEEKDAY: return_type 1, 2, 3-ыг дэмжинэ');
  },
  DAYS: (args, ctx) => {
    const e = need(args, 2, 2, 'DAYS');
    if (e) return e;
    const a = serialArg(ctx, args[0]);
    const b = serialArg(ctx, args[1]);
    if (isErr(a)) return a;
    if (isErr(b)) return b;
    return Math.floor(a) - Math.floor(b);
  },
  NETWORKDAYS: (args, ctx) => {
    const e = need(args, 2, 3, 'NETWORKDAYS');
    if (e) return e;
    const a = serialArg(ctx, args[0]);
    const b = serialArg(ctx, args[1]);
    if (isErr(a)) return a;
    if (isErr(b)) return b;
    const hol = new Set<number>();
    if (args[2]) {
      const h = matrix(ctx, args[2]);
      if (isErr(h)) return h;
      for (const v of h.flat()) if (typeof v === 'number') hol.add(Math.floor(v));
    }
    const [lo, hi, sign] = a <= b ? [a, b, 1] : [b, a, -1];
    let n = 0;
    for (let s = Math.floor(lo); s <= Math.floor(hi); s++) {
      const dow = fromSerial(s).dow;
      if (dow !== 0 && dow !== 6 && !hol.has(s)) n++;
    }
    return n * sign;
  },
  EDATE: (args, ctx) => {
    const e = need(args, 2, 2, 'EDATE');
    if (e) return e;
    const s = serialArg(ctx, args[0]);
    const k = num(ctx, args[1]);
    if (isErr(s)) return s;
    if (isErr(k)) return k;
    const { y, m, d } = fromSerial(s);
    const total = y * 12 + (m - 1) + Math.trunc(k);
    const ny = Math.floor(total / 12);
    const nm = (total % 12) + 1;
    return toSerial(ny, nm, Math.min(d, lastDay(ny, nm)));
  },
  EOMONTH: (args, ctx) => {
    const e = need(args, 2, 2, 'EOMONTH');
    if (e) return e;
    const s = serialArg(ctx, args[0]);
    const k = num(ctx, args[1]);
    if (isErr(s)) return s;
    if (isErr(k)) return k;
    const { y, m } = fromSerial(s);
    const total = y * 12 + (m - 1) + Math.trunc(k);
    const ny = Math.floor(total / 12);
    const nm = (total % 12) + 1;
    return toSerial(ny, nm, lastDay(ny, nm));
  },

  // ---- lookup
  VLOOKUP: (args, ctx) => lookupRowCol(args, ctx, 'v'),
  HLOOKUP: (args, ctx) => lookupRowCol(args, ctx, 'h'),
  XLOOKUP: (args, ctx) => {
    const e = need(args, 3, 4, 'XLOOKUP');
    if (e) return e;
    const key = ctx.scalar(args[0]);
    if (isErr(key)) return key;
    const look = matrix(ctx, args[1]);
    const ret = matrix(ctx, args[2]);
    if (isErr(look)) return look;
    if (isErr(ret)) return ret;
    const list = look.flat();
    const i = list.findIndex((v) => equalsLookup(v, key));
    if (i < 0) return args[3] ? ctx.eval(args[3]) : ERR.na();
    if (look.cols === 1 && ret.rows === look.rows) return ret.cols === 1 ? ret.data[i][0] : new Matrix([ret.data[i]]);
    if (look.rows === 1 && ret.cols === look.cols) return ret.rows === 1 ? ret.data[0][i] : new Matrix(ret.data.map((r) => [r[i]]));
    return ERR.value('XLOOKUP: хайх ба буцаах муж ижил урттай байх ёстой');
  },
  INDEX: (args, ctx) => {
    const e = need(args, 2, 3, 'INDEX');
    if (e) return e;
    const m = matrix(ctx, args[0]);
    if (isErr(m)) return m;
    const r = num(ctx, args[1]);
    const c = num(ctx, args[2], m.rows === 1 && !args[2] ? Number.NaN : 1);
    if (isErr(r)) return r;
    if (isErr(c)) return c;
    // Нэг мөртэй мужид INDEX(муж, n) нь n-р баганыг буцаана
    const [ri, ci] = m.rows === 1 && Number.isNaN(c) ? [1, r] : [r, c];
    if (ri < 1 || ci < 1 || ri > m.rows || ci > m.cols) return ERR.ref('INDEX: мөр/багана мужаас гарсан');
    return m.data[ri - 1][ci - 1];
  },
  MATCH: (args, ctx) => {
    const e = need(args, 2, 3, 'MATCH');
    if (e) return e;
    const key = ctx.scalar(args[0]);
    if (isErr(key)) return key;
    const m = matrix(ctx, args[1]);
    if (isErr(m)) return m;
    const t = num(ctx, args[2], 1);
    if (isErr(t)) return t;
    const list = m.flat();
    let i = -1;
    if (t === 0) i = list.findIndex((v) => equalsLookup(v, key));
    else if (t > 0) i = approxIndex(list, key);
    else {
      for (let k = 0; k < list.length; k++) {
        if (list[k] === null) continue;
        if (lessOrEqual(key, list[k])) i = k;
        else break;
      }
    }
    return i < 0 ? ERR.na() : i + 1;
  },
  FILTER: (args, ctx) => {
    const e = need(args, 2, 3, 'FILTER');
    if (e) return e;
    const arr = matrix(ctx, args[0]);
    if (isErr(arr)) return arr;
    const inc = ctx.eval(args[1]);
    if (isErr(inc)) return inc;
    const mask = inc instanceof Matrix ? inc.flat() : [inc];
    if (mask.length !== arr.rows) return ERR.value('FILTER: нөхцөлийн муж мөрийн тоотой таарах ёстой');
    const rows: Cell[][] = [];
    for (let r = 0; r < arr.rows; r++) {
      const b = toBool(mask[r]);
      if (isErr(b)) return b;
      if (b) rows.push(arr.data[r]);
    }
    if (!rows.length) return args[2] ? ctx.eval(args[2]) : ERR.calc('FILTER: тохирох утга алга');
    return new Matrix(rows);
  },
  UNIQUE: (args, ctx) => {
    const e = need(args, 1, 1, 'UNIQUE');
    if (e) return e;
    const arr = matrix(ctx, args[0]);
    if (isErr(arr)) return arr;
    const seen = new Set<string>();
    const rows = arr.data.filter((r) => {
      const k = r.map(keyOf).join('|');
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    return new Matrix(rows);
  },
  SORT: (args, ctx) => {
    const e = need(args, 1, 3, 'SORT');
    if (e) return e;
    const arr = matrix(ctx, args[0]);
    if (isErr(arr)) return arr;
    const idx = num(ctx, args[1], 1);
    const ord = num(ctx, args[2], 1);
    if (isErr(idx)) return idx;
    if (isErr(ord)) return ord;
    if (idx < 1 || idx > arr.cols) return ERR.value('SORT: sort_index хязгаараас гарсан');
    const dir = ord < 0 ? -1 : 1;
    return new Matrix([...arr.data].sort((a, b) => dir * sortCompare(a[idx - 1], b[idx - 1])));
  }
};

function lookupRowCol(args: Node[], ctx: Ctx, dir: 'v' | 'h'): Value {
  const name = dir === 'v' ? 'VLOOKUP' : 'HLOOKUP';
  const e = need(args, 3, 4, name);
  if (e) return e;
  const key = ctx.scalar(args[0]);
  if (isErr(key)) return key;
  const t = matrix(ctx, args[1]);
  if (isErr(t)) return t;
  const n = num(ctx, args[2]);
  if (isErr(n)) return n;
  const approx = args[3] ? toBool(ctx.scalar(args[3])) : true;
  if (isErr(approx)) return approx;
  const span = dir === 'v' ? t.cols : t.rows;
  if (n < 1) return ERR.value(`${name}: дугаар 1-ээс бага`);
  if (n > span) return ERR.ref(`${name}: дугаар хүснэгтийн хэмжээнээс их`);
  const list = dir === 'v' ? t.data.map((r) => r[0]) : t.data[0];
  const i = approx ? approxIndex(list, key) : list.findIndex((v) => equalsLookup(v, key));
  if (i < 0) return ERR.na();
  return dir === 'v' ? t.data[i][n - 1] : t.data[n - 1][i];
}

/** Excel-д бодитоор байдаг боловч энэ симулятор хэрэгжүүлээгүй функцууд — «дэмжигдээгүй» гэж тодорхой мэдэгдэнэ. */
export const KNOWN_UNSUPPORTED = new Set([
  'TEXT', 'LOOKUP', 'OFFSET', 'INDIRECT', 'RAND', 'RANDBETWEEN', 'RANK', 'RANK.EQ', 'PMT', 'FV', 'PV', 'NPV', 'IRR', 'MEDIAN', 'MODE', 'STDEV',
  'STDEV.S', 'VAR', 'LARGE', 'SMALL', 'COUNTUNIQUE', 'TRANSPOSE', 'SEQUENCE', 'XMATCH', 'LET', 'LAMBDA', 'DATEDIF', 'WORKDAY', 'WEEKNUM',
  'DATEVALUE', 'TIMEVALUE', 'SECOND', 'CEILING', 'FLOOR', 'TRUNC', 'LOG', 'LN', 'EXP', 'PI', 'ISBLANK', 'ISNUMBER', 'ISTEXT', 'ISERROR',
  'SWITCH', 'XOR', 'TEXTBEFORE', 'TEXTAFTER', 'TEXTSPLIT', 'CHAR', 'CODE', 'EXACT', 'REPT', 'HYPERLINK', 'SUBTOTAL', 'AGGREGATE', 'GETPIVOTDATA'
]);

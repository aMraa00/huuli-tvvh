/** Монгол Улсын цагийн бүс (UTC+8) дээрх өдрийн түлхүүр. */
const TZ_OFFSET_MIN = 8 * 60;

export function dayKey(date: Date = new Date()): string {
  const local = new Date(date.getTime() + TZ_OFFSET_MIN * 60000);
  return local.toISOString().slice(0, 10);
}

export function addDays(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  return Math.round((new Date(`${a}T00:00:00Z`).getTime() - new Date(`${b}T00:00:00Z`).getTime()) / 86400000);
}

/** Монгол цагаар тухайн өдрийн төгсгөл (UTC Date). */
export function endOfDay(date: Date = new Date()): Date {
  const key = dayKey(date);
  return new Date(new Date(`${key}T23:59:59.999Z`).getTime() - TZ_OFFSET_MIN * 60000);
}

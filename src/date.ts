// Date helpers — toate datele sunt stocate ca 'YYYY-MM-DD' în ora locală.

const pad = (n: number) => String(n).padStart(2, '0');

export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey(): string {
  return toKey(new Date());
}

export function addDays(k: string, n: number): string {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function addMonths(k: string, n: number): string {
  const d = fromKey(k);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toKey(d);
}

export function weekday(k: string): number {
  return fromKey(k).getDay();
}

/** Luni ca prima zi a săptămânii */
export function startOfWeek(k: string): string {
  const wd = weekday(k);
  const diff = wd === 0 ? -6 : 1 - wd;
  return addDays(k, diff);
}

export function startOfMonth(k: string): string {
  const d = fromKey(k);
  return toKey(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function daysInMonth(k: string): number {
  const d = fromKey(k);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function diffDays(a: string, b: string): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000);
}

export function range(from: string, to: string): string[] {
  const out: string[] = [];
  let k = from;
  let guard = 0;
  while (k <= to && guard++ < 4000) {
    out.push(k);
    k = addDays(k, 1);
  }
  return out;
}

/** 6 săptămâni × 7 zile pentru grila lunară */
export function monthGrid(k: string): string[] {
  const first = startOfWeek(startOfMonth(k));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

export const WEEKDAYS_SHORT = ['Du', 'Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ'];
export const WEEKDAYS_MON_FIRST = [1, 2, 3, 4, 5, 6, 0];
export const MONTHS = [
  'ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie',
  'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie',
];
const WEEKDAYS_LONG = ['duminică', 'luni', 'marți', 'miercuri', 'joi', 'vineri', 'sâmbătă'];

export function fmtLong(k: string): string {
  const d = fromKey(k);
  const w = WEEKDAYS_LONG[d.getDay()];
  return `${w[0].toUpperCase()}${w.slice(1)}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmtMonth(k: string): string {
  const d = fromKey(k);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtShort(k: string): string {
  const d = fromKey(k);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

export function weekdayLong(k: string): string {
  return WEEKDAYS_LONG[weekday(k)];
}

export function relativeLabel(k: string | null): string {
  if (!k) return 'Fără dată';
  const t = todayKey();
  const d = diffDays(t, k);
  if (d === 0) return 'Azi';
  if (d === 1) return 'Mâine';
  if (d === -1) return 'Ieri';
  if (d > 1 && d < 7) return WEEKDAYS_LONG[weekday(k)].replace(/^./, (c) => c.toUpperCase());
  return fmtShort(k);
}

export function timeToMin(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function minToTime(m: number): string {
  const h = Math.floor(m / 60) % 24;
  return `${pad(h)}:${pad(m % 60)}`;
}

export function fmtDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Noapte bună';
  if (h < 12) return 'Bună dimineața';
  if (h < 18) return 'Bună ziua';
  return 'Bună seara';
}

/** Plural românesc: 1 task, 2 taskuri, 20 de taskuri */
export function plural(n: number, one: string, many: string) {
  if (n === 1) return `1 ${one}`;
  const r = n % 100;
  return n >= 20 && (r === 0 || r >= 20) ? `${n} de ${many}` : `${n} ${many}`;
}

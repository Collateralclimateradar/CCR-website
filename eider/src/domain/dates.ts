import type { ISODate } from './types';

const DAY = 86_400_000;

/** Whole days since 1970-01-01. Pure calendar arithmetic, so no time zone can shift it. */
export function dayNumber(d: ISODate): number {
  return Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY);
}
export const fromDayNumber = (n: number): ISODate => new Date(n * DAY).toISOString().slice(0, 10);
export const addDays = (d: ISODate, n: number): ISODate => fromDayNumber(dayNumber(d) + n);
export const daysBetween = (a: ISODate, b: ISODate): number => dayNumber(b) - dayNumber(a);
export const weekday = (d: ISODate): number => (((dayNumber(d) + 4) % 7) + 7) % 7;

export function isISODate(s: unknown): s is ISODate {
  return typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && fromDayNumberSafe(s) === s;
}
function fromDayNumberSafe(s: string): string | null {
  const n = dayNumber(s);
  return Number.isFinite(n) ? fromDayNumber(n) : null;
}

export function localToday(now = new Date()): ISODate {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function range(a: ISODate, b: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let n = dayNumber(a), end = dayNumber(b); n <= end; n++) out.push(fromDayNumber(n));
  return out;
}

export const weekStartOf = (d: ISODate, first: number): ISODate => addDays(d, -((weekday(d) - first + 7) % 7));
export const monthStart = (d: ISODate): ISODate => `${d.slice(0, 8)}01`;
export function addMonths(d: ISODate, n: number): ISODate {
  const m = +d.slice(0, 4) * 12 + (+d.slice(5, 7) - 1) + n;
  return `${String(Math.floor(m / 12)).padStart(4, '0')}-${String((m % 12) + 1).padStart(2, '0')}-01`;
}
export const monthEnd = (d: ISODate): ISODate => addDays(addMonths(d, 1), -1);

export const min = (a: ISODate, b: ISODate) => (a < b ? a : b);
export const max = (a: ISODate, b: ISODate) => (a > b ? a : b);

const fmtCache = new Map<string, Intl.DateTimeFormat>();
export function fmtDate(d: ISODate, opts: Intl.DateTimeFormatOptions): string {
  const key = JSON.stringify(opts);
  let f = fmtCache.get(key);
  if (!f) fmtCache.set(key, (f = new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' })));
  return f.format(new Date(dayNumber(d) * DAY));
}
export const shortDate = (d: ISODate) => fmtDate(d, { day: 'numeric', month: 'short' });
export const longDate = (d: ISODate) => fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' });
export const dayName = (wd: number, width: 'long' | 'short' | 'narrow' = 'long') =>
  fmtDate(fromDayNumber(3 + wd), { weekday: width }); // 1970-01-04 was a Sunday

export function spanLabel(a: ISODate, b: ISODate): string {
  if (a.slice(0, 7) === b.slice(0, 7)) return `${+a.slice(8)}–${shortDate(b)}`;
  return `${shortDate(a)} – ${shortDate(b)}`;
}
export function relativeDay(d: ISODate, today: ISODate): string {
  const n = daysBetween(d, today);
  return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : longDate(d);
}

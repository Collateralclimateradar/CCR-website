import { addDays, daysBetween, weekday } from './dates';
import { duration } from './time';
import type { ISODate, SleepRecord } from './types';

/** Minutes that really passed, including across a daylight-saving change. */
export function elapsed(date: ISODate, bed: number, wake: number): number {
  const y = +date.slice(0, 4), m = +date.slice(5, 7) - 1, d = +date.slice(8, 10);
  return Math.round((+new Date(y, m, d, 0, wake) - +new Date(y, m, d, 0, bed)) / 60_000);
}

/** Place a bedtime on the right evening: later on the clock than the wake-up time means the day before. */
export const placeBed = (bedClock: number, wakeClock: number) => (bedClock < wakeClock ? bedClock : bedClock - 1440);

export interface NightCheck {
  bed: number;
  wake: number;
  minutes: number;
  error: string | null;
  /** Unusual, but the user may save it. */
  warning: string | null;
}
export function checkNight(
  date: ISODate, bedClock: number | null, wakeClock: number | null,
  sleep: ReadonlyMap<ISODate, SleepRecord>, now: { today: ISODate; minutes: number },
): NightCheck {
  if (bedClock === null || wakeClock === null)
    return { bed: 0, wake: 0, minutes: 0, error: 'Enter both a bedtime and a wake-up time.', warning: null };
  const wake = wakeClock, bed = placeBed(bedClock, wakeClock);
  const minutes = elapsed(date, bed, wake);
  const out: NightCheck = { bed, wake, minutes, error: null, warning: null };
  const before = sleep.get(addDays(date, -1));
  const after = sleep.get(addDays(date, 1));
  if (bedClock === wakeClock) out.error = 'Bedtime and wake-up time are the same.';
  else if (date > now.today) out.error = 'That day hasn’t happened yet.';
  else if (date === now.today && wake > now.minutes) out.error = 'That wake-up time hasn’t happened yet today.';
  else if (before && bed + 1440 < before.wake) out.error = 'This overlaps with the night before. Check the bedtime.';
  else if (after && after.bed + 1440 < wake) out.error = 'This overlaps with the following night. Check the wake-up time.';
  else if (minutes > 14 * 60) out.warning = `That’s ${duration(minutes)}. Save it if it’s right.`;
  else if (minutes < 120) out.warning = `That’s only ${duration(minutes)}. Save it if it’s right.`;
  return out;
}

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
/** Average distance from the usual (median) time, in minutes. */
export function spread(xs: number[]): number {
  const m = median(xs);
  return mean(xs.map((x) => Math.abs(x - m)));
}

export interface SleepStats {
  nights: number;
  avgMinutes: number;
  bed: number;
  wake: number;
  bedSpread: number;
  wakeSpread: number;
  quality: number | null;
  rated: number;
}
export function sleepStats(rs: SleepRecord[]): SleepStats | null {
  if (!rs.length) return null;
  const q = rs.flatMap((r) => (r.quality === null ? [] : [r.quality]));
  return {
    nights: rs.length,
    avgMinutes: mean(rs.map((r) => r.minutes)),
    bed: median(rs.map((r) => r.bed)),
    wake: median(rs.map((r) => r.wake)),
    bedSpread: spread(rs.map((r) => r.bed)),
    wakeSpread: spread(rs.map((r) => r.wake)),
    quality: q.length ? mean(q) : null,
    rated: q.length,
  };
}

export type NightFilter = 'all' | 'weekdays' | 'weekends';
/** "Weekend" nights are those that end on a weekend day. */
export function nightsBetween(
  sleep: ReadonlyMap<ISODate, SleepRecord>, a: ISODate, b: ISODate,
  filter: NightFilter = 'all', weekend: number[] = [0, 6],
): SleepRecord[] {
  return [...sleep.values()]
    .filter((r) => r.date >= a && r.date <= b)
    .filter((r) => filter === 'all' || weekend.includes(weekday(r.date)) === (filter === 'weekends'))
    .sort((x, y) => (x.date < y.date ? -1 : 1));
}

/** Mean over the nights recorded in the 7 days up to each record; null until there are three. */
export function rolling(rs: SleepRecord[], pick: (r: SleepRecord) => number | null): (number | null)[] {
  return rs.map((r) => {
    const xs = rs.flatMap((x) => {
      const gap = daysBetween(x.date, r.date);
      const v = gap >= 0 && gap < 7 ? pick(x) : null;
      return v === null ? [] : [v];
    });
    return xs.length >= 3 ? mean(xs) : null;
  });
}

/** Times to offer when logging: the user's recent median, or the ones they gave at setup. */
export function usualTimes(
  sleep: ReadonlyMap<ISODate, SleepRecord>, date: ISODate, fallback: { bed: number; wake: number },
): { bed: number; wake: number; recent: boolean } {
  const rs = nightsBetween(sleep, addDays(date, -21), addDays(date, -1));
  if (rs.length < 3) return { ...fallback, recent: false };
  const five = (m: number) => Math.round(m / 5) * 5;
  const day = (m: number) => ((m % 1440) + 1440) % 1440;
  return { bed: day(five(median(rs.map((r) => r.bed)))), wake: day(five(median(rs.map((r) => r.wake)))), recent: true };
}

export const QUALITY = ['Poor', 'Restless', 'Okay', 'Good', 'Great'] as const;
export const qualityLabel = (q: number | null) => (q === null ? 'Not rated' : QUALITY[Math.round(q) - 1]!);

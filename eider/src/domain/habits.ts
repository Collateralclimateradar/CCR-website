import { addDays, dayNumber, daysBetween, max, min, range, weekday, weekStartOf } from './dates';
import { plural } from './time';
import { dayName } from './dates';
import { entryKey, type Entry, type Habit, type ISODate, type Plan, type Schedule } from './types';

export type Entries = ReadonlyMap<string, Entry>;

export const startOf = (h: Habit): ISODate => h.plans[0]!.from;
export const currentPlan = (h: Habit): Plan => h.plans[h.plans.length - 1]!;

export function planOn(h: Habit, date: ISODate): Plan | null {
  for (let i = h.plans.length - 1; i >= 0; i--) if (h.plans[i]!.from <= date) return h.plans[i]!;
  return null;
}
export const isPaused = (h: Habit, date: ISODate) =>
  h.pauses.some((p) => p.from <= date && (p.to === null || date <= p.to));

/** The habit exists on this day: started, not paused, not archived. */
export const isActive = (h: Habit, date: ISODate) =>
  startOf(h) <= date && (h.archivedOn === null || date < h.archivedOn) && !isPaused(h, date);

/** A specific day the habit is asked for. Weekly quotas have no specific days, so they are never "due". */
export function isDue(h: Habit, date: ISODate): boolean {
  if (!isActive(h, date)) return false;
  const p = planOn(h, date)!;
  switch (p.schedule.kind) {
    case 'daily': return true;
    case 'days': return p.schedule.days.includes(weekday(date));
    case 'interval': return daysBetween(p.from, date) % p.schedule.every === 0;
    case 'quota': return false;
  }
}

export const valueOn = (h: Habit, date: ISODate, e: Entries) => e.get(entryKey(h.id, date))?.value ?? 0;
export function isDone(h: Habit, date: ISODate, e: Entries): boolean {
  const p = planOn(h, date);
  return !!p && valueOn(h, date, e) >= p.target;
}
export const isSkipped = (h: Habit, date: ISODate, e: Entries) =>
  !!e.get(entryKey(h.id, date))?.skipped && !isDone(h, date, e);

/**
 * done     reached the day's goal (also on days it wasn't asked for)
 * skipped  a planned day off, never counted against the user
 * partial  some of a counted goal
 * open     asked for, and the day isn't over
 * missed   asked for, and the day has passed
 * optional an active weekly-quota habit, on a day it wasn't done
 * off      not asked for
 */
export type DayStatus = 'done' | 'skipped' | 'partial' | 'open' | 'missed' | 'optional' | 'off';

export function statusOn(h: Habit, date: ISODate, e: Entries, today: ISODate): DayStatus {
  if (isDone(h, date, e)) return 'done';
  if (!isActive(h, date)) return 'off';
  if (isSkipped(h, date, e)) return 'skipped';
  if (valueOn(h, date, e) > 0) return 'partial';
  if (planOn(h, date)!.schedule.kind === 'quota') return 'optional';
  if (!isDue(h, date)) return 'off';
  return date >= today ? 'open' : 'missed';
}

export interface Tally {
  kept: number;
  expected: number;
}
export const rateOf = (t: Tally) => (t.expected ? t.kept / t.expected : null);
export const addTally = (a: Tally, b: Tally): Tally => ({ kept: a.kept + b.kept, expected: a.expected + b.expected });

export interface QuotaWeek extends Tally {
  start: ISODate;
  done: number;
  /** The week's goal, reduced in proportion when part of the week was paused, skipped or before the start. */
  goal: number;
  over: boolean;
}

/** One week of a quota habit, as it stood on `asOf`. Null when the habit had no quota that week. */
export function quotaWeek(h: Habit, start: ISODate, e: Entries, asOf: ISODate): QuotaWeek | null {
  let active = 0, done = 0, remaining = 0, times = 0;
  for (const d of range(start, addDays(start, 6))) {
    const p = planOn(h, d);
    if (p?.schedule.kind !== 'quota') continue;
    const did = d <= asOf && isDone(h, d, e);
    if (did) done++;
    if (!did && (!isActive(h, d) || isSkipped(h, d, e))) continue;
    times = p.schedule.times;
    active++;
    if (!did && d >= asOf) remaining++;
  }
  if (!active) return null;
  const goal = Math.min(active, Math.round((times * active) / 7));
  const over = addDays(start, 6) < asOf;
  const kept = Math.min(done, goal);
  // While the week is running, only count what can no longer be reached.
  const expected = over ? goal : kept + Math.max(0, goal - done - remaining);
  return { start, done, goal, kept, expected, over };
}

/**
 * How often a habit was kept between two days, as things stood on `asOf`.
 * An unfinished `asOf` day is not a miss. Extra days beyond the plan don't raise the rate.
 * A quota week belongs to the period that contains its last day (or `asOf`, while it is running).
 */
export function tally(h: Habit, a: ISODate, b: ISODate, e: Entries, asOf: ISODate, weekStart: number): Tally {
  const t: Tally = { kept: 0, expected: 0 };
  const from = max(a, startOf(h));
  const to = min(b, asOf);
  if (from > to) return t;
  for (const d of range(from, to)) {
    if (!isDue(h, d) || isSkipped(h, d, e)) continue;
    const done = isDone(h, d, e);
    if (d === asOf && !done) continue;
    t.expected++;
    if (done) t.kept++;
  }
  if (h.plans.some((p) => p.schedule.kind === 'quota')) {
    for (let w = weekStartOf(from, weekStart); w <= to; w = addDays(w, 7)) {
      const end = addDays(w, 6);
      const belongs = end >= asOf ? asOf >= a && asOf <= b : end >= a && end <= b;
      const q = belongs ? quotaWeek(h, w, e, asOf) : null;
      if (q) { t.kept += q.kept; t.expected += q.expected; }
    }
  }
  return t;
}

export interface Runs {
  current: number;
  best: number;
  unit: 'day' | 'week';
  /** The most recent miss was forgiven and the run is still alive. */
  covered: boolean;
}

/**
 * Consecutive times kept. Days off, pauses and unscheduled days neither add nor break.
 * With `forgiving`, one miss in any seven days is let go: it adds nothing, and the run continues.
 * Weekly-quota habits count weeks whose goal was met.
 */
export function runs(h: Habit, e: Entries, today: ISODate, weekStart: number, forgiving: boolean): Runs {
  let run = 0, best = 0, covered = false;
  if (currentPlan(h).schedule.kind === 'quota') {
    const first = h.plans.findLast((p) => p.schedule.kind !== 'quota');
    const from = first ? h.plans[h.plans.indexOf(first) + 1]!.from : startOf(h);
    for (let w = weekStartOf(from, weekStart); w <= today; w = addDays(w, 7)) {
      const q = quotaWeek(h, w, e, today);
      if (!q || q.goal === 0) continue;
      if (q.done >= q.goal) best = Math.max(best, ++run);
      else if (q.over) run = 0;
    }
    return { current: run, best, unit: 'week', covered: false };
  }
  let lastForgiven = -Infinity;
  if (startOf(h) <= today) {
    for (const d of range(startOf(h), today)) {
      if (!isDue(h, d) || isSkipped(h, d, e)) continue;
      if (isDone(h, d, e)) { best = Math.max(best, ++run); covered = false; continue; }
      if (d === today) continue;
      const n = dayNumber(d);
      if (forgiving && run > 0 && n - lastForgiven >= 7) { lastForgiven = n; covered = true; }
      else { run = 0; covered = false; }
    }
  }
  return { current: run, best, unit: 'day', covered };
}

/** Total days the goal was reached, on or before today. */
export function timesDone(h: Habit, e: Entries, today: ISODate): number {
  let n = 0;
  for (const x of e.values()) if (x.habitId === h.id && x.date <= today && isDone(h, x.date, e)) n++;
  return n;
}

/** Share of a day's habits that were kept. Quota habits only ever add to a day. */
export function dayTally(habits: Habit[], date: ISODate, e: Entries): Tally {
  const t: Tally = { kept: 0, expected: 0 };
  for (const h of habits) {
    const done = isDone(h, date, e);
    if (isDue(h, date) && !isSkipped(h, date, e)) { t.expected++; if (done) t.kept++; }
    else if (done && planOn(h, date)?.schedule.kind === 'quota') { t.expected++; t.kept++; }
  }
  return t;
}

/** Kept and expected for each weekday, for habits asked for on specific days. */
export function byWeekday(h: Habit, a: ISODate, b: ISODate, e: Entries, today: ISODate): Tally[] {
  const out: Tally[] = Array.from({ length: 7 }, () => ({ kept: 0, expected: 0 }));
  for (const d of range(max(a, startOf(h)), min(b, today))) {
    if (!isDue(h, d) || isSkipped(h, d, e)) continue;
    const done = isDone(h, d, e);
    if (d === today && !done) continue;
    const t = out[weekday(d)]!;
    t.expected++;
    if (done) t.kept++;
  }
  return out;
}

export const sameSchedule = (a: Schedule, b: Schedule) => JSON.stringify(a) === JSON.stringify(b);

/** Change the goal from `today` on, leaving earlier days as they were. */
export function revisePlan(h: Habit, schedule: Schedule, target: number, today: ISODate): Habit {
  const cur = currentPlan(h);
  if (cur.target === target && sameSchedule(cur.schedule, schedule)) return h;
  const from = max(today, startOf(h));
  const kept = h.plans.filter((p) => p.from < from);
  return { ...h, plans: [...kept, { from, schedule, target }] };
}

/** Move the first day. Later plans that would start before it are folded into it. */
export function moveStart(h: Habit, start: ISODate): Habit {
  if (start === startOf(h)) return h;
  const base = planOn(h, start) ?? h.plans[0]!;
  return { ...h, plans: [{ ...base, from: start }, ...h.plans.filter((p) => p.from > start && p !== base)] };
}

export const pause = (h: Habit, today: ISODate): Habit =>
  isPaused(h, today) ? h : { ...h, pauses: [...h.pauses, { from: today, to: null }] };
export function resume(h: Habit, today: ISODate): Habit {
  const yesterday = addDays(today, -1);
  return {
    ...h,
    pauses: h.pauses
      .map((p) => (p.to === null ? { ...p, to: yesterday } : p))
      .filter((p) => p.to === null || p.from <= p.to),
  };
}

export function describeSchedule(s: Schedule, weekStart = 1): string {
  switch (s.kind) {
    case 'daily': return 'Every day';
    case 'quota': return s.times === 1 ? 'Once a week' : `${s.times} times a week`;
    case 'interval': return s.every === 2 ? 'Every other day' : `Every ${plural(s.every, 'day')}`;
    case 'days': {
      const d = [...s.days].sort((x, y) => ((x - weekStart + 7) % 7) - ((y - weekStart + 7) % 7));
      const key = [...s.days].sort().join('');
      if (key === '12345') return 'Weekdays';
      if (key === '06') return 'Weekends';
      if (d.length === 1) return `${dayName(d[0]!)}s`;
      return d.map((x) => dayName(x, 'short')).join(', ');
    }
  }
}
export function describeGoal(h: Habit, p = currentPlan(h)): string {
  return h.measure === 'count' ? `${p.target}${h.unit ? ` ${h.unit}` : ''}` : '';
}

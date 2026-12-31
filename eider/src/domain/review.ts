import { addDays, addMonths, daysBetween, max, min, monthEnd, monthStart, range, weekStartOf } from './dates';
import {
  addTally, currentPlan, describeSchedule, isActive, rateOf, tally, valueOn, type Tally,
} from './habits';
import { median, nightsBetween, sleepStats, type SleepStats } from './sleep';
import { clock, duration, plural, wrap } from './time';
import type { Habit, ISODate, Journal, Schedule } from './types';

export interface HabitLine {
  habit: Habit;
  now: Tally;
  was: Tally;
  rate: number;
  wasRate: number | null;
}
export type SuggestionAction =
  | { type: 'revise'; habitId: string; schedule: Schedule; target: number; label: string }
  | { type: 'focus'; habitId: string; label: string };
export interface Suggestion {
  id: string;
  title: string;
  detail: string;
  action?: SuggestionAction;
}
export interface Review {
  kind: 'week' | 'month';
  from: ISODate;
  to: ISODate;
  running: boolean;
  lines: HabitLine[];
  total: Tally;
  wasTotal: Tally;
  sleep: SleepStats | null;
  wasSleep: SleepStats | null;
  headline: string;
  steady: HabitLine[];
  attention: HabitLine[];
  better: string[];
  harder: string[];
  suggestions: Suggestion[];
  /** Nothing was recorded or asked for. */
  empty: boolean;
}

/** Fewest nights on each side before two periods are compared. */
export const MIN_NIGHTS = { week: 3, month: 8 } as const;

export function periodOf(kind: 'week' | 'month', d: ISODate, weekStart: number) {
  const from = kind === 'week' ? weekStartOf(d, weekStart) : monthStart(d);
  const to = kind === 'week' ? addDays(from, 6) : monthEnd(d);
  const wasFrom = kind === 'week' ? addDays(from, -7) : addMonths(from, -1);
  return { from, to, wasFrom, wasTo: addDays(from, -1) };
}

export function buildReview(j: Journal, kind: 'week' | 'month', date: ISODate, today: ISODate): Review {
  const ws = j.settings.weekStart;
  const { from, to, wasFrom, wasTo } = periodOf(kind, date, ws);
  const running = to >= today;
  // A period still running is compared with the same stretch of the one before.
  const wasEnd = running ? min(wasTo, addDays(wasFrom, Math.max(0, daysBetween(from, today)))) : wasTo;
  const wasAsOf = running ? wasEnd : today;

  const lines: HabitLine[] = j.habits.flatMap((habit) => {
    const now = tally(habit, from, to, j.entries, today, ws);
    const was = tally(habit, wasFrom, wasEnd, j.entries, wasAsOf, ws);
    return now.expected ? [{ habit, now, was, rate: rateOf(now)!, wasRate: rateOf(was) }] : [];
  });
  const total = lines.reduce((t, l) => addTally(t, l.now), { kept: 0, expected: 0 });
  const wasTotal = j.habits.reduce(
    (t, h) => addTally(t, tally(h, wasFrom, wasEnd, j.entries, wasAsOf, ws)), { kept: 0, expected: 0 });
  const sleep = sleepStats(nightsBetween(j.sleep, from, to));
  const wasSleep = sleepStats(nightsBetween(j.sleep, wasFrom, wasEnd));

  const least = kind === 'week' ? 2 : 6;
  const enough = lines.filter((l) => l.now.expected >= least);
  const steady = enough.filter((l) => l.rate >= 0.8).sort((a, b) => b.rate - a.rate || b.now.kept - a.now.kept).slice(0, 3);
  const attention = enough.filter((l) => l.rate < 0.6 && isActive(l.habit, min(to, today))).sort((a, b) => a.rate - b.rate).slice(0, 3);

  const { better, harder } = changes(kind, lines, sleep, wasSleep);
  return {
    kind, from, to, running, lines, total, wasTotal, sleep, wasSleep, steady, attention, better, harder,
    headline: headline(kind, running, total, wasTotal, sleep),
    suggestions: kind === 'week' ? suggest(j, lines, sleep, min(to, today), today) : [],
    empty: !lines.length && !sleep,
  };
}

function headline(kind: string, running: boolean, now: Tally, was: Tally, sleep: SleepStats | null): string {
  const r = rateOf(now), w = rateOf(was);
  if (r === null) return sleep ? `${plural(sleep.nights, 'night')} recorded` : `Nothing recorded this ${kind}`;
  const so = running ? ' so far' : '';
  if (r >= 0.95) return `Almost everything kept${so}`;
  if (w !== null && was.expected >= 5 && now.expected >= 5) {
    if (r - w >= 0.1) return `A stronger ${kind} than the last${so}`;
    if (w - r >= 0.1) return `A quieter ${kind} than the last${so}`;
    return `Holding steady${so}`;
  }
  if (r >= 0.7) return `A steady ${kind}${so}`;
  return running ? `The ${kind} so far` : `A ${kind} with room to breathe`;
}

function changes(kind: 'week' | 'month', lines: HabitLine[], s: SleepStats | null, w: SleepStats | null) {
  const better: string[] = [], harder: string[] = [];
  const least = kind === 'week' ? 3 : 8;
  const gap = kind === 'week' ? 0.25 : 0.15;
  const pct = (t: Tally) => `${Math.round((100 * t.kept) / t.expected)}%`;
  for (const l of [...lines].sort((a, b) => Math.abs(b.rate - (b.wasRate ?? b.rate)) - Math.abs(a.rate - (a.wasRate ?? a.rate)))) {
    if (l.wasRate === null || l.now.expected < least || l.was.expected < least) continue;
    const text = `“${l.habit.name}” went from ${pct(l.was)} to ${pct(l.now)}`;
    if (l.rate - l.wasRate >= gap) better.push(text);
    if (l.wasRate - l.rate >= gap) harder.push(text);
  }
  if (s && w && s.nights >= MIN_NIGHTS[kind] && w.nights >= MIN_NIGHTS[kind]) {
    const d = s.avgMinutes - w.avgMinutes;
    if (Math.abs(d) >= 15) (d > 0 ? better : harder).push(`Sleep averaged ${duration(s.avgMinutes)}, from ${duration(w.avgMinutes)}`);
    const b = s.bedSpread - w.bedSpread;
    if (Math.abs(b) >= 10)
      (b < 0 ? better : harder).push(`Bedtimes varied by ${Math.round(s.bedSpread)} minutes, from ${Math.round(w.bedSpread)}`);
    if (s.quality !== null && w.quality !== null && s.rated >= MIN_NIGHTS[kind] && w.rated >= MIN_NIGHTS[kind]) {
      const q = s.quality - w.quality;
      if (Math.abs(q) >= 0.4) (q > 0 ? better : harder).push(`Sleep quality averaged ${s.quality.toFixed(1)} out of 5, from ${w.quality.toFixed(1)}`);
    }
  }
  return { better: better.slice(0, 4), harder: harder.slice(0, 4) };
}

/** At most three, each tied to something in the records, smaller asks before bigger ones. */
function suggest(j: Journal, lines: HabitLine[], sleep: SleepStats | null, end: ISODate, today: ISODate): Suggestion[] {
  const out: Suggestion[] = [];
  const days = range(addDays(end, -13), end);
  const struggling = lines
    .filter((l) => l.rate < 0.5 && l.wasRate !== null && l.wasRate < 0.5 && isActive(l.habit, today))
    .filter((l) => l.now.expected >= 2 && l.was.expected >= 2)
    .sort((a, b) => a.rate - b.rate);
  for (const l of struggling) {
    const h = l.habit, p = currentPlan(h);
    // Skip habits whose goal was changed during these two weeks: the change hasn't had time to work.
    if (p.from > days[0]! && h.plans.length > 1) continue;
    const seen = `Kept ${l.was.kept} of ${l.was.expected}, then ${l.now.kept} of ${l.now.expected}.`;
    const amounts = days.map((d) => valueOn(h, d, j.entries)).filter((v) => v > 0);
    if (h.measure === 'count' && amounts.length >= 5) {
      const target = Math.max(h.step, Math.round(median(amounts) / h.step) * h.step);
      if (target < p.target) {
        const goal = `${target}${h.unit ? ` ${h.unit}` : ''}`;
        out.push({
          id: `lower-${h.id}`, title: `Bring “${h.name}” down to ${goal}`,
          detail: `You usually reach about ${target}, against a goal of ${p.target}. A goal you meet is easier to build on.`,
          action: { type: 'revise', habitId: h.id, schedule: p.schedule, target, label: `Change to ${goal}` },
        });
        continue;
      }
    }
    const times = Math.max(1, Math.round((l.now.kept + l.was.kept) / 2));
    const perWeek = p.schedule.kind === 'quota' ? p.schedule.times : p.schedule.kind === 'daily' ? 7
      : p.schedule.kind === 'days' ? p.schedule.days.length : Math.floor(7 / p.schedule.every);
    if (times >= perWeek) continue;
    const schedule: Schedule = { kind: 'quota', times };
    const label = describeSchedule(schedule).toLowerCase();
    out.push({
      id: `ease-${h.id}`, title: `Ask less of “${h.name}”`,
      detail: `${seen} Try ${label}, on whichever days suit.`,
      action: { type: 'revise', habitId: h.id, schedule, target: p.target, label: `Change to ${label}` },
    });
  }
  const s = j.settings;
  if (sleep && sleep.nights >= 4) {
    if (sleep.bedSpread >= 40)
      out.push({
        id: 'steady-bed', title: `Pick a bedtime near ${clock(Math.round(sleep.bed / 15) * 15, s.clock)}`,
        detail: `Yours varied by ${Math.round(sleep.bedSpread)} minutes on average. Half an hour either side of one time is a gentle first target.`,
      });
    if (sleep.avgMinutes <= s.sleepGoal - 30)
      out.push({
        id: 'earlier', title: `Try lights out by ${clock(Math.round(wrap(sleep.wake - s.sleepGoal) / 5) * 5, s.clock)}`,
        detail: `You averaged ${duration(sleep.avgMinutes)}. With your usual wake-up around ${clock(sleep.wake, s.clock)}, that would give you ${duration(s.sleepGoal)}.`,
      });
  } else if (!sleep || sleep.nights < 3) {
    out.push({
      id: 'log-sleep', title: 'Record a few more nights',
      detail: 'Three nights in a week are enough to compare it with the next.',
    });
  }
  const mid = lines
    .filter((l) => l.rate >= 0.5 && l.rate < 0.8 && l.now.expected >= 3 && isActive(l.habit, today))
    .sort((a, b) => b.rate - a.rate)[0];
  if (mid)
    out.push({
      id: `focus-${mid.habit.id}`, title: `Focus on “${mid.habit.name}”`,
      detail: `Kept ${mid.now.kept} of ${mid.now.expected}. It’s close to steady${mid.habit.cue ? '' : ', and tying it to something you already do can help'}.`,
      action: { type: 'focus', habitId: mid.habit.id, label: 'Make it this week’s focus' },
    });
  if (!out.length && lines.length)
    out.push({ id: 'keep', title: 'Leave things as they are', detail: 'What you have is working. Adding more isn’t required.' });
  return out.slice(0, 3);
}

/** Weekly rates across a span, oldest first, for trend charts. */
export function weeklyRates(j: Journal, habits: Habit[], from: ISODate, to: ISODate, today: ISODate) {
  const ws = j.settings.weekStart;
  const out: { start: ISODate; tally: Tally; running: boolean }[] = [];
  for (let w = weekStartOf(from, ws); w <= min(to, today); w = addDays(w, 7)) {
    const end = addDays(w, 6);
    out.push({
      start: w, running: end >= today,
      tally: habits.reduce((t, h) => addTally(t, tally(h, max(w, from), end, j.entries, today, ws)), { kept: 0, expected: 0 }),
    });
  }
  return out;
}

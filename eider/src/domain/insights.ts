import { addDays, dayName, max, range } from './dates';
import { fisher, permutation, survivors } from './evidence';
import {
  byWeekday, isActive, isDone, isDue, isSkipped, planOn, rateOf, startOf, tally, timesDone,
} from './habits';
import { mean, median, nightsBetween, sleepStats } from './sleep';
import { clock, duration, plural } from './time';
import type { ISODate, Journal } from './types';

/**
 * An insight is only made when the records support it. Each one carries its evidence.
 * change      this week next to the last, stated as counted
 * pattern     regular over many weeks
 * connection  two things that tend to happen together; never described as a cause
 * milestone   a round number reached this week
 */
export interface Insight {
  id: string;
  kind: 'change' | 'pattern' | 'connection' | 'milestone';
  title: string;
  detail: string;
  evidence: string;
  habitId?: string;
}

const WINDOW = 120;
/** Fewest days needed on each side of a comparison. */
export const MIN_SIDE = 10;

interface Finding extends Insight { p: number }

function connections(j: Journal, asOf: ISODate): Finding[] {
  const tests: (Finding & { worth: boolean })[] = [];
  const from = addDays(asOf, -WINDOW);
  for (const h of j.habits) {
    if (h.archivedOn) continue;
    const days = range(max(from, startOf(h)), asOf).filter((d) => {
      if (!isActive(h, d) || isSkipped(h, d, j.entries)) return false;
      if (!isDue(h, d) && planOn(h, d)!.schedule.kind !== 'quota') return false;
      return d < asOf || isDone(h, d, j.entries);
    });

    // The night before, and whether the habit was kept that day.
    const slept = days.flatMap((d) => {
      const r = j.sleep.get(d);
      return r ? [{ m: r.minutes, done: isDone(h, d, j.entries) }] : [];
    });
    if (slept.length >= 2 * MIN_SIDE) {
      const cut = median(slept.map((x) => x.m));
      const long = slept.filter((x) => x.m >= cut), short = slept.filter((x) => x.m < cut);
      if (long.length >= MIN_SIDE && short.length >= MIN_SIDE) {
        const a = long.filter((x) => x.done).length, b = short.filter((x) => x.done).length;
        const ra = a / long.length, rb = b / short.length;
        tests.push({
          id: `after-sleep-${h.id}`, kind: 'connection', habitId: h.id,
          p: fisher(a, long.length, b, short.length), worth: Math.abs(ra - rb) >= 0.2,
          title: `“${h.name}” is kept more often after ${ra > rb ? 'longer' : 'shorter'} nights`,
          detail: `Kept on ${a} of ${long.length} days after ${duration(cut)} or more, and ${b} of ${short.length} after less.`,
          evidence: `${slept.length} days with both recorded`,
        });
      }
    }

    // Whether the habit was kept, and the night that followed.
    const next = days.flatMap((d) => {
      const r = j.sleep.get(addDays(d, 1));
      return r && r.date <= asOf ? [{ r, done: isDone(h, d, j.entries) }] : [];
    });
    const yes = next.filter((x) => x.done).map((x) => x.r), no = next.filter((x) => !x.done).map((x) => x.r);
    if (yes.length >= MIN_SIDE && no.length >= MIN_SIDE) {
      const a = yes.map((r) => r.minutes), b = no.map((r) => r.minutes);
      const gap = mean(a) - mean(b);
      tests.push({
        id: `before-sleep-${h.id}`, kind: 'connection', habitId: h.id,
        p: permutation(a, b), worth: Math.abs(gap) >= 20,
        title: `Nights are ${gap > 0 ? 'longer' : 'shorter'} after “${h.name}”`,
        detail: `${duration(mean(a))} on average after days it was kept, and ${duration(mean(b))} after days it wasn’t.`,
        evidence: `${plural(yes.length + no.length, 'night')}, ${yes.length} of them after keeping it`,
      });
      const qa = yes.flatMap((r) => r.quality ?? []), qb = no.flatMap((r) => r.quality ?? []);
      if (qa.length >= MIN_SIDE && qb.length >= MIN_SIDE) {
        const dq = mean(qa) - mean(qb);
        tests.push({
          id: `quality-${h.id}`, kind: 'connection', habitId: h.id,
          p: permutation(qa, qb), worth: Math.abs(dq) >= 0.5,
          title: `You rate nights ${dq > 0 ? 'higher' : 'lower'} after “${h.name}”`,
          detail: `${mean(qa).toFixed(1)} out of 5 on average after days it was kept, and ${mean(qb).toFixed(1)} after days it wasn’t.`,
          evidence: `${plural(qa.length + qb.length, 'rated night')}`,
        });
      }
    }
  }
  // Correct for every comparison tried, then drop those too small to matter.
  const seen = new Set<string>();
  return survivors(tests).filter((t) => {
    if (!t.worth) return false;
    const key = `${t.habitId}${t.id.startsWith('after') ? 'a' : 'b'}`;
    return seen.has(key) ? false : !!seen.add(key);
  }).slice(0, 4);
}

function weekdayPatterns(j: Journal, asOf: ISODate): Insight[] {
  type Cell = Finding & { gap: number };
  const cells: Cell[] = [];
  for (const h of j.habits) {
    if (h.archivedOn) continue;
    const t = byWeekday(h, addDays(asOf, -83), asOf, j.entries, asOf);
    const total = t.reduce((a, b) => ({ kept: a.kept + b.kept, expected: a.expected + b.expected }));
    if (t.filter((x) => x.expected >= 5).length < 3) continue;
    t.forEach((x, wd) => {
      const rest = { kept: total.kept - x.kept, expected: total.expected - x.expected };
      if (x.expected < 5 || rest.expected < 10) return;
      const gap = x.kept / x.expected - rest.kept / rest.expected;
      cells.push({
        id: `weekday-${h.id}`, kind: 'pattern', habitId: h.id, gap,
        p: fisher(x.kept, x.expected, rest.kept, rest.expected),
        title: gap < 0 ? `${dayName(wd)}s are harder for “${h.name}”` : `${dayName(wd)}s suit “${h.name}”`,
        detail: `Kept on ${x.kept} of ${plural(x.expected, dayName(wd))}, and ${Math.round((100 * rest.kept) / rest.expected)}% of the time on other days.`,
        evidence: 'The last 12 weeks',
      });
    });
  }
  const seen = new Set<string>();
  return survivors(cells)
    .filter((c) => Math.abs(c.gap) >= 0.3)
    .filter((c) => (seen.has(c.id) ? false : !!seen.add(c.id)))
    .slice(0, 3);
}

function sleepChanges(j: Journal, asOf: ISODate): Insight[] {
  const out: Insight[] = [];
  const now = sleepStats(nightsBetween(j.sleep, addDays(asOf, -6), asOf));
  const was = sleepStats(nightsBetween(j.sleep, addDays(asOf, -13), addDays(asOf, -7)));
  if (now && was && now.nights >= 5 && was.nights >= 5) {
    const evidence = `${now.nights} nights, compared with ${was.nights} the week before`;
    const a = (now.bedSpread + now.wakeSpread) / 2, b = (was.bedSpread + was.wakeSpread) / 2;
    if (Math.abs(a - b) >= 10 && Math.abs(a - b) / Math.max(a, b) >= 0.25)
      out.push({
        id: 'regularity', kind: 'change', evidence,
        title: a < b ? 'Your sleep times are steadier this week' : 'Your sleep times moved around more this week',
        detail: `Bedtimes and wake-ups were ${Math.round(a)} minutes from your usual on average. The week before it was ${Math.round(b)}.`,
      });
    const d = now.avgMinutes - was.avgMinutes;
    if (Math.abs(d) >= 20)
      out.push({
        id: 'duration', kind: 'change', evidence,
        title: `You slept ${duration(d)} ${d > 0 ? 'longer' : 'less'} a night than the week before`,
        detail: `${duration(now.avgMinutes)} on average, from ${duration(was.avgMinutes)}.`,
      });
  }
  const from = addDays(asOf, -55);
  const we = nightsBetween(j.sleep, from, asOf, 'weekends'), wd = nightsBetween(j.sleep, from, asOf, 'weekdays');
  if (we.length >= 6 && wd.length >= 15) {
    const a = median(we.map((r) => r.wake)), b = median(wd.map((r) => r.wake));
    if (Math.abs(a - b) >= 45)
      out.push({
        id: 'weekend', kind: 'pattern',
        title: `You wake ${duration(a - b)} ${a > b ? 'later' : 'earlier'} at weekends`,
        detail: `Usually ${clock(a, j.settings.clock)}, and ${clock(b, j.settings.clock)} on weekdays. A smaller gap can make Monday mornings easier.`,
        evidence: `${we.length} weekend and ${wd.length} weekday mornings`,
      });
  }
  return out;
}

function habitChanges(j: Journal, asOf: ISODate): Insight[] {
  const ws = j.settings.weekStart;
  return j.habits
    .filter((h) => isActive(h, asOf) && planOn(h, asOf)!.schedule.kind !== 'quota')
    .flatMap((h) => {
      const now = tally(h, addDays(asOf, -6), asOf, j.entries, asOf, ws);
      const was = tally(h, addDays(asOf, -13), addDays(asOf, -7), j.entries, asOf, ws);
      if (now.expected < 4 || was.expected < 4) return [];
      const d = rateOf(now)! - rateOf(was)!;
      if (Math.abs(d) < 0.3) return [];
      return [{
        size: Math.abs(d),
        id: `change-${h.id}`, kind: 'change' as const, habitId: h.id,
        title: `“${h.name}” is ${d > 0 ? 'up' : 'down'} on the week before`,
        detail: `Kept ${now.kept} of ${now.expected} times in the last 7 days, from ${was.kept} of ${was.expected}.`,
        evidence: 'The last 14 days',
      }];
    })
    .sort((a, b) => b.size - a.size)
    .slice(0, 3);
}

const ROUND = [10, 25, 50, 100, 200, 300, 400, 500, 750, 1000];
function milestones(j: Journal, asOf: ISODate): Insight[] {
  const mark = (n: number) => ROUND.findLast((r) => r <= n) ?? 0;
  return j.habits.filter((h) => !h.archivedOn).flatMap((h) => {
    const now = mark(timesDone(h, j.entries, asOf));
    if (!now || now === mark(timesDone(h, j.entries, addDays(asOf, -7)))) return [];
    return [{
      id: `milestone-${h.id}`, kind: 'milestone' as const, habitId: h.id,
      title: `“${h.name}”, ${now} times`,
      detail: `You passed ${now} this week. That total never resets.`,
      evidence: `Since ${startOf(h)}`,
    }];
  });
}

export function buildInsights(j: Journal, asOf: ISODate): Insight[] {
  return [
    ...connections(j, asOf).map(({ p: _p, ...rest }) => rest),
    ...sleepChanges(j, asOf),
    ...habitChanges(j, asOf),
    ...weekdayPatterns(j, asOf),
    ...milestones(j, asOf),
  ];
}

/** How close the records are to being enough for connections. */
export function readiness(j: Journal, asOf: ISODate) {
  const nights = nightsBetween(j.sleep, addDays(asOf, -WINDOW), asOf).length;
  return { nights, needed: MIN_SIDE * 2, ready: nights >= MIN_SIDE * 2 };
}

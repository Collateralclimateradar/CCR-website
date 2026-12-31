import { describe, expect, it } from 'vitest';
import { addDays, addMonths, isISODate, monthEnd, range, weekday, weekStartOf } from '../src/domain/dates';
import * as H from '../src/domain/habits';
import { habit, marks } from './helpers';

// 2026-01-01 is a Thursday.
describe('dates', () => {
  it('walks across months, leap days and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(monthEnd('2026-02-10')).toBe('2026-02-28');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-01');
    expect(range('2026-03-28', '2026-03-31')).toHaveLength(4);
  });
  it('knows weekdays and week starts', () => {
    expect(weekday('2026-01-01')).toBe(4);
    expect(weekStartOf('2026-01-01', 1)).toBe('2025-12-29');
    expect(weekStartOf('2026-01-01', 0)).toBe('2025-12-28');
    expect(weekStartOf('2026-01-03', 6)).toBe('2026-01-03');
  });
  it('rejects dates that do not exist', () => {
    expect(isISODate('2026-02-30')).toBe(false);
    expect(isISODate('2026-02-28')).toBe(true);
    expect(isISODate('2026-99-99')).toBe(false);
  });
});

describe('schedules', () => {
  it('asks for the right days', () => {
    const due = (h: ReturnType<typeof habit>) => range('2026-01-01', '2026-01-07').filter((d) => H.isDue(h, d)).map((d) => +d.slice(8));
    expect(due(habit())).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(due(habit({ schedule: { kind: 'days', days: [1, 5] } }))).toEqual([2, 5]);
    expect(due(habit({ schedule: { kind: 'interval', every: 3 } }))).toEqual([1, 4, 7]);
    expect(due(habit({ schedule: { kind: 'quota', times: 3 } }))).toEqual([]);
  });
  it('gives each day one status', () => {
    const h = habit({ start: '2026-01-02', target: 4 });
    const e = marks('2026-01-02', 'xs..', 'h1', 4);
    e.set('h1|2026-01-04', { habitId: 'h1', date: '2026-01-04', value: 2, skipped: false });
    const s = (d: string) => H.statusOn(h, d, e, '2026-01-06');
    expect(['01', '02', '03', '04', '05', '06'].map((d) => s(`2026-01-${d}`)))
      .toEqual(['off', 'done', 'skipped', 'partial', 'missed', 'open']);
  });
  it('keeps old days on the goal they had when the plan changes', () => {
    const h = H.revisePlan(habit(), { kind: 'daily' }, 5, '2026-01-10');
    const e = marks('2026-01-01', 'x........x');
    expect(H.isDone(h, '2026-01-01', e)).toBe(true);
    expect(H.isDone(h, '2026-01-10', e)).toBe(false);
    expect(H.revisePlan(h, { kind: 'daily' }, 6, '2026-01-10').plans).toHaveLength(2);
    expect(H.revisePlan(h, { kind: 'daily' }, 5, '2026-01-12')).toBe(h);
  });
  it('moves the first day in either direction', () => {
    const h = H.revisePlan(habit({ start: '2026-01-05' }), { kind: 'quota', times: 2 }, 1, '2026-01-10');
    expect(H.moveStart(h, '2026-01-01').plans.map((p) => p.from)).toEqual(['2026-01-01', '2026-01-10']);
    const later = H.moveStart(h, '2026-01-12');
    expect(later.plans).toEqual([{ from: '2026-01-12', schedule: { kind: 'quota', times: 2 }, target: 1 }]);
  });
  it('describes schedules in words', () => {
    expect(H.describeSchedule({ kind: 'days', days: [1, 2, 3, 4, 5] })).toBe('Weekdays');
    expect(H.describeSchedule({ kind: 'days', days: [0, 3] }, 1)).toBe('Wed, Sun');
    expect(H.describeSchedule({ kind: 'days', days: [2] })).toBe('Tuesdays');
    expect(H.describeSchedule({ kind: 'interval', every: 2 })).toBe('Every other day');
  });
});

describe('tally', () => {
  const t = (h: ReturnType<typeof habit>, e: H.Entries, a: string, b: string, today: string) => H.tally(h, a, b, e, today, 1);
  it('leaves out skipped days, days before the start, and an unfinished today', () => {
    const e = marks('2026-01-01', 'xxs.x.');
    expect(t(habit(), e, '2025-12-29', '2026-01-04', '2026-01-10')).toEqual({ kept: 2, expected: 3 });
    expect(t(habit(), e, '2026-01-01', '2026-01-06', '2026-01-06')).toEqual({ kept: 3, expected: 4 });
    expect(t(habit(), marks('2026-01-01', 'x'), '2026-01-01', '2026-01-07', '2026-01-01')).toEqual({ kept: 1, expected: 1 });
  });
  it('leaves out paused and archived days', () => {
    const e = marks('2026-01-01', 'xx');
    const paused = habit({ pauses: [{ from: '2026-01-03', to: '2026-01-05' }] });
    expect(t(paused, e, '2026-01-01', '2026-01-07', '2026-02-01')).toEqual({ kept: 2, expected: 4 });
    expect(t(habit({ archivedOn: '2026-01-03' }), e, '2026-01-01', '2026-01-07', '2026-02-01')).toEqual({ kept: 2, expected: 2 });
  });
  it('does not let extra days raise the rate', () => {
    const h = habit({ schedule: { kind: 'days', days: [1] } });
    expect(t(h, marks('2026-01-05', 'xxx'), '2026-01-05', '2026-01-11', '2026-02-01')).toEqual({ kept: 1, expected: 1 });
  });
  describe('weekly quota', () => {
    const h = habit({ start: '2026-01-05', schedule: { kind: 'quota', times: 3 } });
    it('caps at the goal', () => {
      expect(t(h, marks('2026-01-05', 'xxxxx'), '2026-01-05', '2026-01-11', '2026-02-01')).toEqual({ kept: 3, expected: 3 });
    });
    it('counts nothing against a running week until the goal is out of reach', () => {
      expect(t(h, marks('2026-01-05', 'x'), '2026-01-05', '2026-01-11', '2026-01-08')).toEqual({ kept: 1, expected: 1 });
      // Saturday with none done: two days left, so one of three is already lost.
      expect(t(h, new Map(), '2026-01-05', '2026-01-11', '2026-01-10')).toEqual({ kept: 0, expected: 1 });
      // Sunday done as well: nothing remains.
      expect(t(h, marks('2026-01-11', 'x'), '2026-01-05', '2026-01-11', '2026-01-11')).toEqual({ kept: 1, expected: 3 });
    });
    it('shrinks the goal for a part week', () => {
      const late = habit({ start: '2026-01-09', schedule: { kind: 'quota', times: 4 } });
      expect(H.quotaWeek(late, '2026-01-05', new Map(), '2026-02-01')).toMatchObject({ goal: 2, expected: 2 });
    });
    it('gives a week to the month it ends in, once', () => {
      const e = marks('2026-01-26', 'xxx....'); // ends on 1 February
      expect(t(h, e, '2026-01-26', '2026-01-31', '2026-03-01')).toEqual({ kept: 0, expected: 0 });
      expect(t(h, e, '2026-02-01', '2026-02-01', '2026-03-01')).toEqual({ kept: 3, expected: 3 });
    });
  });
});

describe('runs', () => {
  const r = (p: string, today: string, forgiving: boolean, h = habit()) => H.runs(h, marks('2026-01-01', p), today, 1, forgiving);
  it('counts consecutive days and does not break on an unfinished today', () => {
    expect(r('xxx', '2026-01-04', false)).toMatchObject({ current: 3, best: 3 });
    expect(r('xxxx', '2026-01-04', false)).toMatchObject({ current: 4, best: 4 });
    expect(r('xxx', '2026-01-05', false)).toMatchObject({ current: 0, best: 3 });
  });
  it('is not broken by days off, pauses or unscheduled days', () => {
    expect(r('xxsxx', '2026-01-05', false).current).toBe(4);
    expect(r('xx...xx', '2026-01-07', false, habit({ pauses: [{ from: '2026-01-03', to: '2026-01-05' }] })).current).toBe(4);
    expect(r('.x..x', '2026-01-05', false, habit({ schedule: { kind: 'days', days: [1, 5] } })).current).toBe(2);
  });
  it('forgives one miss in seven days, without counting it', () => {
    expect(r('xxx.xx', '2026-01-06', true)).toEqual({ current: 5, best: 5, unit: 'day', covered: false });
    expect(r('xxx.', '2026-01-05', true)).toMatchObject({ current: 3, covered: true });
    expect(r('xxx..x', '2026-01-06', true).current).toBe(1);
    expect(r('xx.x.x', '2026-01-06', true).current).toBe(1); // second miss, two days later
    expect(r('xx.xxxxxx.x', '2026-01-11', true).current).toBe(9); // second miss, seven days later
    expect(r('.x', '2026-01-02', true).current).toBe(1);
  });
  it('counts weeks for a weekly quota', () => {
    const h = habit({ start: '2026-01-05', schedule: { kind: 'quota', times: 2 } });
    const e = marks('2026-01-05', 'xx.....x.x....x......xx');
    expect(H.runs(h, e, '2026-01-27', 1, true)).toMatchObject({ current: 1, best: 2, unit: 'week' });
    const running = marks('2026-01-05', 'xx.....x');
    expect(H.runs(h, running, '2026-01-13', 1, true)).toMatchObject({ current: 1, best: 1 });
  });
});

it('sums a day across habits, letting quotas only add', () => {
  const a = habit(), b = habit({ id: 'h2' }), q = habit({ id: 'h3', schedule: { kind: 'quota', times: 2 } });
  const e = new Map([...marks('2026-01-01', 'x'), ...marks('2026-01-01', '.', 'h2')]);
  expect(H.dayTally([a, b, q], '2026-01-01', e)).toEqual({ kept: 1, expected: 2 });
  expect(H.dayTally([a, b, q], '2026-01-01', new Map([...e, ...marks('2026-01-01', 'x', 'h3')]))).toEqual({ kept: 2, expected: 3 });
});

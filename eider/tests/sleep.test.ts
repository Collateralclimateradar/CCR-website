import { describe, expect, it } from 'vitest';
import * as S from '../src/domain/sleep';
import { clock, duration, parseHM } from '../src/domain/time';
import { night, nights } from './helpers';

// vitest.config sets TZ to America/New_York, which changes its clocks on 8 March and 1 November 2026.
const now = { today: '2026-06-10', minutes: 9 * 60 };
const check = (bed: string, wake: string, date = '2026-06-10', sleep = new Map()) => S.checkNight(date, parseHM(bed), parseHM(wake), sleep, now);

describe('recording a night', () => {
  it('works out the evening and the duration', () => {
    expect(check('23:15', '07:00')).toMatchObject({ bed: -45, minutes: 465, error: null, warning: null });
    expect(check('00:30', '08:00')).toMatchObject({ bed: 30, minutes: 450 });
    expect(check('12:00', '20:00', '2026-06-09')).toMatchObject({ bed: 720, minutes: 480 });
  });
  it('uses the hours that really passed when the clocks change', () => {
    expect(S.elapsed('2026-03-08', -60, 420)).toBe(420);
    expect(S.elapsed('2026-11-01', -60, 420)).toBe(540);
    expect(S.elapsed('2026-11-02', -60, 420)).toBe(480);
  });
  it('refuses what cannot be true', () => {
    expect(check('07:00', '07:00').error).toMatch(/same/);
    expect(check('23:00', '09:30').error).toMatch(/hasn’t happened/);
    expect(check('23:00', '07:00', '2026-06-11').error).toMatch(/hasn’t happened/);
    expect(S.checkNight('2026-06-10', null, 400, new Map(), now).error).toMatch(/both/);
    expect(check('08:00', '07:00', '2026-06-09', nights([night('2026-06-08', -60, 540)])).error).toMatch(/night before/);
    expect(check('01:00', '23:00', '2026-06-08', nights([night('2026-06-09', -120, 420)])).error).toMatch(/following/);
  });
  it('questions very long and very short nights but allows them', () => {
    expect(check('16:00', '07:00')).toMatchObject({ error: null });
    expect(check('16:00', '07:00').warning).toMatch(/15h/);
    expect(check('05:00', '06:00').warning).toMatch(/only 1h/);
  });
});

describe('statistics', () => {
  it('averages bedtimes across midnight correctly', () => {
    const s = S.sleepStats([night('2026-06-01', -30, 420), night('2026-06-02', 0, 450), night('2026-06-03', 30, 480, null)])!;
    expect(clock(s.bed, 24)).toBe('00:00');
    expect(clock(s.wake, 24)).toBe('07:30');
    expect(s).toMatchObject({ nights: 3, avgMinutes: 450, bedSpread: 20, quality: 4, rated: 2 });
  });
  it('filters weekend mornings', () => {
    const m = nights([night('2026-06-05', -30, 420), night('2026-06-06', 30, 560), night('2026-06-08', -30, 420)]);
    expect(S.nightsBetween(m, '2026-06-01', '2026-06-30', 'weekends').map((r) => r.date)).toEqual(['2026-06-06']);
    expect(S.nightsBetween(m, '2026-06-01', '2026-06-30', 'weekdays')).toHaveLength(2);
  });
  it('rolls over calendar days, not records', () => {
    const rs = ['01', '02', '03', '20'].map((d) => night(`2026-06-${d}`, -60, 420));
    expect(S.rolling(rs, (r) => r.minutes)).toEqual([null, null, 480, null]);
  });
  it('offers recent usual times only once there are enough', () => {
    const f = { bed: 1380, wake: 420 };
    expect(S.usualTimes(nights([night('2026-06-01', -30, 400)]), '2026-06-04', f)).toMatchObject({ ...f, recent: false });
    const m = nights(['01', '02', '03'].map((d) => night(`2026-06-${d}`, -32, 402)));
    expect(S.usualTimes(m, '2026-06-04', f)).toEqual({ bed: 1410, wake: 400, recent: true });
  });
});

it('formats times', () => {
  expect(clock(-45, 24)).toBe('23:15');
  expect(clock(0, 12)).toBe('12:00 am');
  expect(clock(780, 12)).toBe('1:00 pm');
  expect(duration(465)).toBe('7h 45m');
  expect(duration(59.6)).toBe('1h');
  expect(parseHM('24:00')).toBeNull();
});

import { describe, expect, it } from 'vitest';
import { addDays, range, weekday } from '../src/domain/dates';
import { fisher, permutation, seeded, survivors } from '../src/domain/evidence';
import { buildInsights } from '../src/domain/insights';
import { buildReview } from '../src/domain/review';
import { habit, journal, marks, night, nights } from './helpers';

describe('evidence', () => {
  it('matches known Fisher values', () => {
    expect(fisher(3, 4, 1, 4)).toBeCloseTo(0.4857, 3); // the lady tasting tea
    expect(fisher(1, 10, 11, 14)).toBeCloseTo(0.00276, 4);
    expect(fisher(5, 10, 5, 10)).toBe(1);
  });
  it('separates real gaps from none', () => {
    const lo = [400, 410, 395, 405, 415, 390, 402, 411, 399, 408];
    expect(permutation(lo, lo.map((x) => x + 60))).toBeLessThan(0.01);
    expect(permutation(lo, [...lo])).toBeGreaterThan(0.5);
  });
  it('corrects for many comparisons', () => {
    expect(survivors([0.04, 0.5, 0.6, 0.7].map((p) => ({ p })))).toHaveLength(0);
    expect(survivors([0.001, 0.02, 0.6, 0.7].map((p) => ({ p })))).toHaveLength(2);
  });
});

const today = '2026-06-30', start = addDays(today, -99);
const days = range(start, today);

describe('insights', () => {
  it('says nothing about an empty or thin journal', () => {
    expect(buildInsights(journal(), today)).toEqual([]);
    const thin = journal({
      habits: [habit({ start: addDays(today, -8) })], entries: marks(addDays(today, -8), 'x.x.x.x.x'),
      sleep: nights(range(addDays(today, -3), today).map((d) => night(d, -60, 420))),
    });
    expect(buildInsights(thin, today).filter((i) => i.kind !== 'change')).toEqual([]);
  });

  it('finds a connection that is there, and words it as a connection', () => {
    const rnd = seeded(5);
    const sleep = nights(days.map((d, i) => night(d, i % 2 ? -90 : 30, 420)));
    const pattern = days.map((_, i) => ((i % 2 ? rnd() < 0.9 : rnd() < 0.35) ? 'x' : '.')).join('');
    const found = buildInsights(journal({ habits: [habit({ start })], entries: marks(start, pattern), sleep }), today)
      .find((i) => i.id === 'after-sleep-h1');
    expect(found?.title).toMatch(/more often after longer nights/);
    expect(found?.kind).toBe('connection');
    const m = /(\d+) of (\d+) days after .* and (\d+) of (\d+)/.exec(found!.detail)!.slice(1).map(Number);
    const kept = [...pattern].filter((c) => c === 'x').length;
    expect(m[0]! + m[2]!).toBe(kept);
  });

  it('rarely claims a connection in pure noise', () => {
    let claims = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const rnd = seeded(seed);
      const habits = ['h1', 'h2', 'h3'].map((id) => habit({ id, start }));
      const entries = new Map(habits.flatMap((h) => [...marks(start, days.map(() => (rnd() < 0.6 ? 'x' : '.')).join(''), h.id)]));
      const sleep = nights(days.map((d) => night(d, Math.round(-60 + rnd() * 120), Math.round(400 + rnd() * 60), 1 + Math.floor(rnd() * 5))));
      const got = buildInsights(journal({ habits, entries, sleep }), today);
      if (got.some((i) => i.kind === 'connection' || i.id.startsWith('weekday'))) claims++;
    }
    expect(claims).toBeLessThanOrEqual(6); // two families at 5%
  });

  it('finds a hard weekday', () => {
    const p = days.map((d) => (weekday(d) === 6 ? '.' : 'x')).join('');
    const i = buildInsights(journal({ habits: [habit({ start })], entries: marks(start, p) }), today).find((x) => x.id === 'weekday-h1');
    expect(i?.title).toBe('Saturdays are harder for “Stretch”');
    expect(i?.detail).toContain('0 of 12 Saturdays');
  });

  it('reports steadier sleep only when it changed', () => {
    const two = range(addDays(today, -13), today);
    const j = journal({ sleep: nights(two.map((d, i) => night(d, i < 7 ? (i % 2 ? 60 : -100) : -30, i < 7 ? (i % 2 ? 500 : 380) : 430))) });
    expect(buildInsights(j, today).map((i) => i.id)).toContain('regularity');
    const same = journal({ sleep: nights(two.map((d) => night(d, -30, 430))) });
    expect(buildInsights(same, today)).toEqual([]);
  });
});

describe('reviews', () => {
  // The week of Monday 22 June 2026, and the one before it.
  const w1 = '2026-06-15';
  it('adds up a finished week against the one before', () => {
    const j = journal({
      habits: [habit({ start: w1 }), habit({ id: 'h2', name: 'Read', start: w1 })],
      entries: new Map([...marks(w1, 'xx.....xxxxxx.'), ...marks(w1, 'xxxxxxxx......', 'h2')]),
      sleep: nights(range(w1, '2026-06-28').map((d, i) => night(d, i < 7 ? 0 : -60, 420))),
    });
    const r = buildReview(j, 'week', '2026-06-24', today);
    expect(r).toMatchObject({ from: '2026-06-22', to: '2026-06-28', running: false, total: { kept: 7, expected: 14 }, wasTotal: { kept: 9, expected: 14 } });
    expect(r.steady.map((l) => l.habit.id)).toEqual(['h1']);
    expect(r.attention.map((l) => l.habit.id)).toEqual(['h2']);
    expect(r.better).toEqual(['“Stretch” went from 29% to 86%', 'Sleep averaged 8h, from 7h']);
    expect(r.harder).toEqual(['“Read” went from 100% to 14%']);
  });
  it('compares a running week with the same days of the last', () => {
    const j = journal({ habits: [habit({ start: '2026-06-22' })], entries: marks('2026-06-22', 'xx.....xx') });
    const r = buildReview(j, 'week', today, today); // Tuesday
    expect(r).toMatchObject({ running: true, total: { kept: 2, expected: 2 }, wasTotal: { kept: 2, expected: 2 } });
  });
  it('suggests asking less after two hard weeks, with a change that can be applied', () => {
    const j = journal({ habits: [habit({ start: '2026-06-01' })], entries: marks(w1, 'x.x....x.x.x..') });
    const s = buildReview(j, 'week', '2026-06-24', today).suggestions[0]!;
    expect(s.detail).toContain('Kept 2 of 7, then 3 of 7');
    expect(s.action).toMatchObject({ type: 'revise', schedule: { kind: 'quota', times: 3 } });
  });
  it('is empty when nothing exists', () => {
    expect(buildReview(journal(), 'month', today, today)).toMatchObject({ empty: true, sleep: null });
  });
});

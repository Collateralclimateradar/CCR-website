import { describe, expect, it } from 'vitest';
import { cell, fromBackup, habitsCSV, sleepCSV, toBackup } from '../src/domain/backup';
import { buildCalendar, fold } from '../src/domain/calendar';
import { habit, journal, marks, night, nights } from './helpers';

const full = () => {
  const j = journal({
    habits: [habit({ reminder: '07:30', cue: 'coffee, black' }), habit({ id: 'h2', name: 'Run', reminder: '18:00', schedule: { kind: 'days', days: [1, 4] } })],
    entries: marks('2026-01-01', 'xs'), sleep: nights([night('2026-01-02', -60, 420)]),
  });
  j.settings.onboarded = true;
  return j;
};

describe('backup', () => {
  it('comes back exactly as it was', () => { expect(fromBackup(toBackup(full()))).toEqual(full()); });
  it('refuses damaged files and says where', () => {
    expect(() => fromBackup('nope')).toThrow(/isn’t a backup from this page/);
    expect(() => fromBackup('{"app":"other"}')).toThrow(/isn’t a backup from this page/);
    const edit = (f: (o: any) => void) => { const o = JSON.parse(toBackup(full())); f(o); return () => fromBackup(JSON.stringify(o)); };
    expect(edit((o) => { o.version = 2; })).toThrow(/newer version/);
    expect(edit((o) => { o.entries[1].date = '2026-02-31'; })).toThrow(/entry 2/);
    expect(edit((o) => { o.sleep[0].bed = 500; })).toThrow(/night 1/);
    expect(edit((o) => { o.habits[0].plans = []; })).toThrow(/habit 1/);
    expect(edit((o) => { delete o.settings; })).toThrow(/settings/);
  });
});

it('writes spreadsheet files that are quoted and safe to open', () => {
  expect(cell('=SUM(A1)')).toBe("'=SUM(A1)");
  expect(cell('a "b", c')).toBe('"a ""b"", c"');
  expect(sleepCSV(full())).toContain('2026-01-02,23:00,07:00,8,4,Good,');
  expect(habitsCSV(full())).toContain('2026-01-01,Stretch,Health,1,,yes,no');
});

describe('calendar', () => {
  const c = buildCalendar(full(), '2026-01-02', { bedtime: true, stamp: new Date(0) }); // a Friday
  it('repeats on the right days from the right day', () => {
    expect(c.events).toBe(3);
    expect(c.text).toContain('DTSTART:20260102T073000\r\nDURATION:PT10M\r\nRRULE:FREQ=DAILY\r\n');
    expect(c.text).toContain('DTSTART:20260105T180000\r\nDURATION:PT10M\r\nRRULE:FREQ=WEEKLY;BYDAY=MO,TH\r\n');
    expect(c.text).toContain('DTSTART:20260102T223000');
    expect(c.text).toContain('DESCRIPTION:After coffee\\, black');
  });
  it('folds long lines without splitting characters', () => {
    const f = fold(`SUMMARY:${'é😀'.repeat(40)}`);
    for (const l of f.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(f.replace(/\r\n /g, '')).toBe(`SUMMARY:${'é😀'.repeat(40)}`);
  });
});

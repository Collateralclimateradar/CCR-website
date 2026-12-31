import { addDays } from '../src/domain/dates';
import { defaultSettings } from '../src/domain/defaults';
import { elapsed } from '../src/domain/sleep';
import { entryKey, type Entry, type Habit, type ISODate, type Journal, type Schedule, type SleepRecord } from '../src/domain/types';

export function habit(over: Partial<Habit> & { schedule?: Schedule; target?: number; start?: ISODate } = {}): Habit {
  const { schedule = { kind: 'daily' }, target = 1, start = '2026-01-01', ...rest } = over;
  return {
    id: 'h1', name: 'Stretch', category: 'Health', part: 'morning', color: 'pine', icon: 'stretch', cue: '',
    measure: target > 1 ? 'count' : 'check', unit: '', step: 1, plans: [{ from: start, schedule, target }],
    pauses: [], archivedOn: null, reminder: null, order: 0, ...rest,
  };
}
/** Pattern from `start`: x kept, . not, s skipped. */
export function marks(start: ISODate, pattern: string, id = 'h1', value = 1): Map<string, Entry> {
  const m = new Map<string, Entry>();
  [...pattern].forEach((c, i) => {
    const date = addDays(start, i);
    if (c === 'x' || c === 's') m.set(entryKey(id, date), { habitId: id, date, value: c === 'x' ? value : 0, skipped: c === 's' });
  });
  return m;
}
export const night = (date: ISODate, bed: number, wake: number, quality: number | null = 4): SleepRecord =>
  ({ date, bed, wake, minutes: elapsed(date, bed, wake), quality, note: '' });
export function journal(over: Partial<Journal> = {}): Journal {
  return { habits: [], entries: new Map(), sleep: new Map(), settings: { ...defaultSettings(), clock: 24, weekStart: 1 }, ...over };
}
export const nights = (rs: SleepRecord[]) => new Map(rs.map((r) => [r.date, r]));

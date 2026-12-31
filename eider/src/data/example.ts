import { addDays, range, weekday } from '../domain/dates';
import { defaultSettings, fromStarter, STARTERS } from '../domain/defaults';
import { seeded } from '../domain/evidence';
import { elapsed } from '../domain/sleep';
import { entryKey, type Entry, type Habit, type ISODate, type Journal, type SleepRecord } from '../domain/types';

/** An invented four months, for looking around. The app labels it as an example wherever it is shown. */
export function exampleJournal(today: ISODate): Journal {
  const rnd = seeded(20260);
  const bell = (sd: number) => (rnd() + rnd() + rnd() + rnd() - 2) * sd * 1.7;
  const start = addDays(today, -118);
  const make = (i: number, id: string, from = start, over: Partial<Habit> = {}): Habit =>
    ({ ...fromStarter(STARTERS[i]!, from, i), id, ...over });
  const stretch = make(0, 'exstretch', start, { reminder: '07:10' });
  const water = make(1, 'exwater');
  const read = make(2, 'exread', start, { reminder: '22:15' });
  const walk = make(3, 'exwalk');
  const phone = make(4, 'exphone', addDays(today, -40));
  const call = make(5, 'excall', addDays(today, -75));
  const german: Habit = {
    ...make(2, 'exgerman', addDays(today, -96)), name: 'German lesson', color: 'ochre', icon: 'language', part: 'day', cue: '',
    category: 'Mind', order: 6, plans: [{ from: addDays(today, -96), schedule: { kind: 'days', days: [1, 2, 3, 4, 5] }, target: 1 }],
    pauses: [{ from: addDays(today, -20), to: null }],
  };

  const entries = new Map<string, Entry>();
  const sleep = new Map<ISODate, SleepRecord>();
  const mark = (h: Habit, date: ISODate, value = 1, skipped = false) => {
    if (date >= h.plans[0]!.from) entries.set(entryKey(h.id, date), { habitId: h.id, date, value, skipped });
  };
  let readLast = false;
  for (const [i, d] of range(start, today).entries()) {
    const wd = weekday(d), weekend = wd === 0 || wd === 6, done = d < today;
    const settle = i / 118; // evenings grow steadier over the months
    const travel = i > 58 && i < 64;
    const bed = Math.round((-25 - (readLast ? 28 : 0) + (weekend ? 45 : 0) + bell(38 - 20 * settle)) / 5) * 5;
    const wake = Math.round((420 + (weekend ? 55 : 0) + bell(16)) / 5) * 5;
    const minutes = elapsed(d, bed, wake);
    if (rnd() > 0.05 || !done) {
      const q = Math.max(1, Math.min(5, Math.round(3.2 + (minutes - 435) / 60 + (readLast ? 0.4 : 0) + bell(0.7))));
      const note = travel && i === 60 ? 'Hotel bed, noisy street.' : i === 100 ? 'Slept with the window open.' : '';
      if (d !== today) sleep.set(d, { date: d, bed, wake, minutes, quality: q, note });
    }
    if (travel) { mark(stretch, d, 0, true); mark(read, d, 0, true); readLast = false; continue; }
    {
      if (rnd() < (minutes >= 440 ? 0.9 : 0.5) + 0.1 * settle && done) mark(stretch, d);
      mark(water, d, done ? Math.max(1, Math.min(8, Math.round(4.6 + 1.2 * settle + bell(1.5)))) : 2);
      if (rnd() < (wd === 5 ? 0.25 : wd === 6 ? 0.45 : 0.62) && done) mark(walk, d);
      if (rnd() < 0.78 && !weekend && d < addDays(today, -20)) mark(german, d);
      if (rnd() < (wd === 5 ? 0.3 : 0.72) && done) mark(phone, d);
      if (wd === 0 && rnd() < 0.8 && done) mark(call, d);
      readLast = rnd() < 0.68 && done;
      if (readLast) mark(read, d);
    }
  }
  return {
    habits: [stretch, water, read, walk, phone, call, german], entries, sleep,
    settings: { ...defaultSettings(), onboarded: true, usualBed: 1380, usualWake: 420 },
  };
}

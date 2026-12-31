import { isISODate } from './dates';
import { COLORS, defaultSettings } from './defaults';
import { currentPlan, isDone } from './habits';
import { QUALITY } from './sleep';
import { clock, parseHM } from './time';
import {
  entryKey, type Entry, type Habit, type ISODate, type Journal, type Pause, type Plan, type Schedule, type Settings, type SleepRecord,
} from './types';

export const LIMITS = { name: 60, cue: 80, unit: 20, category: 30, note: 1000, target: 10_000 };

export function toBackup(j: Journal): string {
  return JSON.stringify(
    { app: 'habits-and-sleep', version: 1, savedAt: new Date().toISOString(), settings: j.settings, habits: j.habits, entries: [...j.entries.values()], sleep: [...j.sleep.values()] },
    null, 1,
  );
}

export class BackupError extends Error {}
type Obj = Record<string, unknown>;

/** Reads a backup file, checking every field, since the file may be damaged or edited by hand. */
export function fromBackup(text: string): Journal {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new BackupError('This file isn’t a backup from this page.'); }
  const root = obj(raw, 'file');
  if (root.app !== 'habits-and-sleep' && root.app !== 'eider') throw new BackupError('This file isn’t a backup from this page.');
  if (root.version !== 1) throw new BackupError('This backup was made by a newer version of this page.');

  const habits = list(root.habits, 'habits').map(habit);
  const ids = new Set(habits.map((h) => h.id));
  if (ids.size !== habits.length) bad('habits');
  const entries = new Map<string, Entry>();
  for (const [i, x] of list(root.entries, 'entries').entries()) {
    const o = obj(x, `entry ${i + 1}`), at = `entry ${i + 1}`;
    const e: Entry = { habitId: str(o.habitId, at, 40), date: date(o.date, at), value: num(o.value, at, 0, 1e6), skipped: o.skipped === true };
    if (ids.has(e.habitId)) entries.set(entryKey(e.habitId, e.date), e);
  }
  const sleep = new Map<ISODate, SleepRecord>();
  for (const [i, x] of list(root.sleep, 'sleep').entries()) {
    const o = obj(x, `night ${i + 1}`), at = `night ${i + 1}`;
    const bed = num(o.bed, at, -1440, 1439), wake = num(o.wake, at, 0, 1439);
    if (bed >= wake || wake - bed >= 1440) bad(at);
    const r: SleepRecord = {
      date: date(o.date, at), bed, wake, minutes: num(o.minutes, at, 1, 1560),
      quality: o.quality === null ? null : num(o.quality, at, 1, 5), note: str(o.note, at, LIMITS.note),
    };
    sleep.set(r.date, r);
  }
  return { habits, entries, sleep, settings: settings(root.settings) };
}

function bad(at: string): never { throw new BackupError(`This backup is damaged (${at}). Nothing was changed.`); }
function obj(x: unknown, at: string): Obj { return x && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : bad(at); }
function list(x: unknown, at: string): unknown[] { return Array.isArray(x) ? x : bad(at); }
function str(x: unknown, at: string, len: number): string { return typeof x === 'string' ? x.slice(0, len) : bad(at); }
function num(x: unknown, at: string, lo: number, hi: number): number {
  return typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : bad(at);
}
function date(x: unknown, at: string): ISODate { return isISODate(x) ? x : bad(at); }
function one<T>(x: unknown, of: readonly T[], at: string): T { return of.includes(x as T) ? (x as T) : bad(at); }

function schedule(x: unknown, at: string): Schedule {
  const s = obj(x, at);
  switch (s.kind) {
    case 'daily': return { kind: 'daily' };
    case 'quota': return { kind: 'quota', times: Math.round(num(s.times, at, 1, 7)) };
    case 'interval': return { kind: 'interval', every: Math.round(num(s.every, at, 2, 365)) };
    case 'days': {
      const days = [...new Set(list(s.days, at).map((d) => Math.round(num(d, at, 0, 6))))];
      return days.length ? { kind: 'days', days } : bad(at);
    }
    default: return bad(at);
  }
}
function habit(x: unknown, i: number): Habit {
  const o = obj(x, `habit ${i + 1}`), at = `habit ${i + 1}`;
  const plans: Plan[] = list(o.plans, at).map((p) => {
    const q = obj(p, at);
    return { from: date(q.from, at), schedule: schedule(q.schedule, at), target: num(q.target, at, 1, LIMITS.target) };
  });
  if (!plans.length || plans.some((p, k) => k > 0 && p.from <= plans[k - 1]!.from)) bad(at);
  const pauses: Pause[] = list(o.pauses, at).map((p) => {
    const q = obj(p, at);
    return { from: date(q.from, at), to: q.to === null ? null : date(q.to, at) };
  });
  const name = str(o.name, at, LIMITS.name).trim();
  const id = str(o.id, at, 40);
  if (!name || !/^[a-z0-9]+$/i.test(id)) bad(at);
  return {
    id, name, plans, pauses,
    category: str(o.category, at, LIMITS.category),
    part: one(o.part, ['morning', 'day', 'evening', 'any'] as const, at),
    color: String(o.color) in COLORS ? String(o.color) : 'stone',
    icon: str(o.icon, at, 20), cue: str(o.cue, at, LIMITS.cue),
    measure: one(o.measure, ['check', 'count'] as const, at),
    unit: str(o.unit, at, LIMITS.unit), step: num(o.step, at, 1, LIMITS.target),
    archivedOn: o.archivedOn === null ? null : date(o.archivedOn, at),
    reminder: typeof o.reminder === 'string' && parseHM(o.reminder) !== null ? o.reminder : null,
    order: num(o.order, at, -1e6, 1e6),
  };
}
function settings(x: unknown): Settings {
  const o = obj(x, 'settings'), d = defaultSettings(), at = 'settings';
  return {
    ...d, onboarded: true,
    theme: one(o.theme, ['auto', 'light', 'dark'] as const, at),
    clock: one(o.clock, [12, 24] as const, at),
    weekStart: one(o.weekStart, [0, 1, 6] as const, at),
    sleepGoal: num(o.sleepGoal, at, 180, 840), usualBed: num(o.usualBed, at, 0, 1439), usualWake: num(o.usualWake, at, 0, 1439),
    forgiving: o.forgiving !== false,
    reviewSeen: isISODate(o.reviewSeen) ? o.reviewSeen : null,
    lastBackup: isISODate(o.lastBackup) ? o.lastBackup : null,
  };
}

/** Quote a CSV cell, and stop a spreadsheet from running text that looks like a formula. */
export function cell(v: string | number): string {
  if (typeof v === 'number') return String(v);
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const csv = (rows: (string | number)[][]) => `\ufeff${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;

export function sleepCSV(j: Journal): string {
  return csv([
    ['Woke up on', 'Bedtime', 'Wake-up', 'Hours', 'Quality (1-5)', 'Quality', 'Note'],
    ...[...j.sleep.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).map((r) => [
      r.date, clock(r.bed, 24), clock(r.wake, 24), +(r.minutes / 60).toFixed(2), r.quality ?? '', r.quality ? QUALITY[r.quality - 1]! : '', r.note,
    ]),
  ]);
}
export function habitsCSV(j: Journal): string {
  const names = new Map(j.habits.map((h) => [h.id, h]));
  return csv([
    ['Date', 'Habit', 'Category', 'Amount', 'Unit', 'Goal reached', 'Skipped'],
    ...[...j.entries.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).flatMap((e) => {
      const h = names.get(e.habitId);
      return h ? [[e.date, h.name, h.category, e.value, h.unit || (currentPlan(h).target > 1 ? 'times' : ''), isDone(h, e.date, j.entries) ? 'yes' : 'no', e.skipped ? 'yes' : 'no']] : [];
    }),
  ]);
}

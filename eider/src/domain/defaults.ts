import type { DayPart, Habit, ISODate, Schedule, Settings } from './types';

/** Fills that hold a white mark at 3:1 or better in both themes. */
export const COLORS: Record<string, string> = {
  pine: '#2f7a63', slate: '#4573a8', heather: '#7c6ba8', rose: '#b4597a',
  clay: '#b8603f', ochre: '#a1741a', moss: '#6a7d30', stone: '#64747a',
};
export const COLOR_NAMES: Record<string, string> = {
  pine: 'Pine', slate: 'Slate blue', heather: 'Heather', rose: 'Rose', clay: 'Clay', ochre: 'Ochre', moss: 'Moss', stone: 'Stone',
};
export const CATEGORIES = ['Health', 'Movement', 'Mind', 'Home', 'Work', 'People'];
export const PARTS: { id: DayPart; label: string }[] = [
  { id: 'morning', label: 'Morning' }, { id: 'day', label: 'Daytime' },
  { id: 'evening', label: 'Evening' }, { id: 'any', label: 'Any time' },
];

export function defaultSettings(): Settings {
  let clock: 12 | 24 = 24, weekStart: 0 | 1 | 6 = 1;
  try {
    const locale = navigator.language;
    if (new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12) clock = 12;
    const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?(): { firstDay: number }; weekInfo?: { firstDay: number } };
    const first = (l.getWeekInfo?.() ?? l.weekInfo)?.firstDay;
    if (first === 7) weekStart = 0;
    if (first === 6) weekStart = 6;
  } catch { /* keep the defaults */ }
  return {
    onboarded: false, theme: 'auto', clock, weekStart, sleepGoal: 480, usualBed: 23 * 60, usualWake: 7 * 60,
    forgiving: true, focus: null, reviewSeen: null, lastBackup: null,
  };
}

export interface Starter {
  name: string; category: string; part: DayPart; color: string; icon: string; cue: string;
  schedule: Schedule; measure?: 'count'; unit?: string; target?: number; step?: number;
}
/** Small on purpose: a first habit should fit a bad day. */
export const STARTERS: Starter[] = [
  { name: 'Stretch for five minutes', category: 'Movement', part: 'morning', color: 'clay', icon: 'stretch', cue: 'I get out of bed', schedule: { kind: 'daily' } },
  { name: 'Drink water', category: 'Health', part: 'any', color: 'slate', icon: 'water', cue: '', schedule: { kind: 'daily' }, measure: 'count', unit: 'glasses', target: 6, step: 1 },
  { name: 'Read a few pages', category: 'Mind', part: 'evening', color: 'heather', icon: 'book', cue: 'I get into bed', schedule: { kind: 'daily' } },
  { name: 'Go for a walk', category: 'Movement', part: 'day', color: 'moss', icon: 'walk', cue: 'lunch', schedule: { kind: 'quota', times: 4 } },
  { name: 'Phone away before bed', category: 'Mind', part: 'evening', color: 'stone', icon: 'phoneoff', cue: 'I brush my teeth', schedule: { kind: 'daily' } },
  { name: 'Call someone I love', category: 'People', part: 'any', color: 'rose', icon: 'call', cue: '', schedule: { kind: 'quota', times: 1 } },
];

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, '0')).join('');

export function fromStarter(s: Starter, today: ISODate, order: number): Habit {
  return {
    id: newId(), name: s.name, category: s.category, part: s.part, color: s.color, icon: s.icon, cue: s.cue,
    measure: s.measure ?? 'check', unit: s.unit ?? '', step: s.step ?? 1,
    plans: [{ from: today, schedule: s.schedule, target: s.target ?? 1 }],
    pauses: [], archivedOn: null, reminder: null, order,
  };
}

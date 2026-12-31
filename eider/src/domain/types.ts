/** A calendar day, "YYYY-MM-DD", in the user's own time zone. */
export type ISODate = string;

export type Schedule =
  | { kind: 'daily' }
  | { kind: 'days'; days: number[] } // 0 = Sunday … 6 = Saturday
  | { kind: 'quota'; times: number } // any N days in a week
  | { kind: 'interval'; every: number }; // every N days, counted from the plan's first day

/**
 * What was asked of the user from a given day on. Editing a habit adds a plan
 * instead of rewriting the old one, so past days keep the goal they had.
 */
export interface Plan {
  from: ISODate;
  schedule: Schedule;
  target: number;
}

export interface Pause {
  from: ISODate;
  /** Last paused day, or null while the pause is still on. */
  to: ISODate | null;
}

export type DayPart = 'morning' | 'day' | 'evening' | 'any';

export interface Habit {
  id: string;
  name: string;
  category: string;
  part: DayPart;
  color: string;
  icon: string;
  /** "After I…" cue, for stacking on an existing routine. */
  cue: string;
  /** 'check' is done or not done; 'count' adds up to the plan's target. */
  measure: 'check' | 'count';
  unit: string;
  /** How much one tap adds for a 'count' habit. */
  step: number;
  /** Oldest first. The first plan's `from` is the habit's start day. */
  plans: Plan[];
  pauses: Pause[];
  archivedOn: ISODate | null;
  /** "HH:MM", used for calendar reminders. */
  reminder: string | null;
  order: number;
}

export interface Entry {
  habitId: string;
  date: ISODate;
  value: number;
  skipped: boolean;
}

export interface SleepRecord {
  /** The day the user woke up. One record per day. */
  date: ISODate;
  /** Minutes from midnight at the start of `date`; negative means the evening before. */
  bed: number;
  wake: number;
  /** Elapsed minutes, fixed when saved so clock changes and travel do not alter it. */
  minutes: number;
  quality: number | null;
  note: string;
}

export interface Settings {
  onboarded: boolean;
  theme: 'auto' | 'light' | 'dark';
  clock: 12 | 24;
  weekStart: 0 | 1 | 6;
  /** Minutes. */
  sleepGoal: number;
  /** Minutes after midnight. */
  usualBed: number;
  usualWake: number;
  forgiving: boolean;
  focus: { week: ISODate; habitId: string } | null;
  reviewSeen: ISODate | null;
  lastBackup: ISODate | null;
}

export interface Journal {
  habits: Habit[];
  entries: Map<string, Entry>;
  sleep: Map<ISODate, SleepRecord>;
  settings: Settings;
}

export const entryKey = (habitId: string, date: ISODate) => `${habitId}|${date}`;

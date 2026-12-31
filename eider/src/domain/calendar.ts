import { addDays, dayNumber, max } from './dates';
import { currentPlan, isActive } from './habits';
import { clock, parseHM, wrap } from './time';
import type { ISODate, Journal, Schedule } from './types';

/**
 * Reminders as a calendar file. A web page can't wake a phone, but the phone's own
 * calendar can, so reminders are handed over as repeating events with alerts.
 */
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** RFC 5545 lines are at most 75 bytes, continued with a leading space. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  let out = '', width = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (width + n > 74) { out += '\r\n '; width = 1; }
    out += ch; width += n;
  }
  return out;
}

export function rrule(s: Schedule): string {
  if (s.kind === 'days') return `FREQ=WEEKLY;BYDAY=${[...s.days].sort().map((d) => BYDAY[d]).join(',')}`;
  if (s.kind === 'interval') return `FREQ=DAILY;INTERVAL=${s.every}`;
  return 'FREQ=DAILY';
}

function firstDay(s: Schedule, planFrom: ISODate, today: ISODate): ISODate {
  let d = max(planFrom, today);
  if (s.kind === 'interval') while ((dayNumber(d) - dayNumber(planFrom)) % s.every) d = addDays(d, 1);
  if (s.kind === 'days') while (!s.days.includes((dayNumber(d) + 4) % 7)) d = addDays(d, 1);
  return d;
}

export function buildCalendar(j: Journal, today: ISODate, opts: { bedtime: boolean; stamp?: Date }): { text: string; events: number } {
  const stamp = (opts.stamp ?? new Date()).toISOString().replace(/[-:]|\.\d+/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Habits and sleep//Reminders//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Habits and sleep'];
  let events = 0;
  const add = (uid: string, title: string, note: string, date: ISODate, at: number, rule: string) => {
    events++;
    const hm = clock(at, 24).replace(':', '');
    lines.push(
      'BEGIN:VEVENT', `UID:${uid}@eider.local`, `DTSTAMP:${stamp}`,
      `DTSTART:${date.replace(/-/g, '')}T${hm}00`, 'DURATION:PT10M', `RRULE:${rule}`,
      `SUMMARY:${esc(title)}`, ...(note ? [`DESCRIPTION:${esc(note)}`] : []), 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT',
    );
  };
  for (const h of j.habits) {
    const at = h.reminder ? parseHM(h.reminder) : null;
    if (at === null || h.archivedOn || !isActive(h, max(today, h.plans[0]!.from))) continue;
    const p = currentPlan(h);
    add(`habit-${h.id}`, h.name, h.cue ? `After ${h.cue}` : '', firstDay(p.schedule, p.from, today), at, rrule(p.schedule));
  }
  if (opts.bedtime) {
    const at = wrap(j.settings.usualWake - j.settings.sleepGoal - 30);
    add('bedtime', 'Wind down for bed', `Lights out at ${clock(j.settings.usualWake - j.settings.sleepGoal, j.settings.clock)}`, today, at, 'FREQ=DAILY');
  }
  lines.push('END:VCALENDAR');
  return { text: `${lines.map(fold).join('\r\n')}\r\n`, events };
}

import { useState } from 'preact/hooks';
import { store, useJournal } from '../data/context';
import { relativeDay } from '../domain/dates';
import { isActive, isPaused, isSkipped, pause, planOn, resume, valueOn } from '../domain/habits';
import type { Habit, ISODate } from '../domain/types';
import { Sheet, Stepper, toast } from '../ui/controls';
import { HabitForm } from './HabitForm';

/** Everything beyond the single tap, for one habit on one day. */
export function HabitActions({ habit, date, onClose, siblings = [] }: { habit: Habit; date: ISODate; onClose: () => void; siblings?: Habit[] }) {
  const { entries, today } = useJournal();
  const [editing, setEditing] = useState(false);
  if (editing) return <HabitForm habit={habit} onClose={onClose} />;
  const plan = planOn(habit, date);
  const skipped = isSkipped(habit, date, entries);
  const v = valueOn(habit, date, entries);
  const i = siblings.findIndex((h) => h.id === habit.id);
  const swap = (other: Habit) => store.putHabits({ ...habit, order: other.order }, { ...other, order: habit.order });
  const go = (f: () => void) => () => { f(); onClose(); };
  return (
    <Sheet title={habit.name} onClose={onClose}>
      {plan && habit.measure === 'count' && isActive(habit, date) && (
        <div class="amount">
          <span>{relativeDay(date, today)}</span>
          <Stepper label={habit.unit || 'Amount'} value={v} max={1e6} step={habit.step} format={(n) => `${n} of ${plan.target}${habit.unit ? ` ${habit.unit}` : ''}`} onChange={(n) => store.setEntry(habit.id, date, n)} />
        </div>
      )}
      <ul class="menu">
        {isActive(habit, date) && plan?.schedule.kind !== 'quota' && (
          <li><button type="button" onClick={go(() => toast(skipped ? 'Back on for the day' : 'Skipped. It won’t count against you.', store.toggleSkip(habit, date)))}>
            {skipped ? 'Don’t skip this day' : 'Skip this day'}<small>{skipped ? 'Count it as usual' : 'For rest, travel or illness. Your run carries on.'}</small>
          </button></li>
        )}
        <li><a href={`#habit-${habit.id}`} onClick={onClose}>History and patterns</a></li>
        <li><button type="button" onClick={() => setEditing(true)}>Edit habit</button></li>
        <li><button type="button" onClick={go(() => (isPaused(habit, today) ? toast('Resumed', store.putHabits(resume(habit, today))) : toast('Paused until you resume it', store.putHabits(pause(habit, today)))))}>
          {isPaused(habit, today) ? 'Resume' : 'Pause'}{!isPaused(habit, today) && <small>Leaves Today until you bring it back</small>}
        </button></li>
        {i > 0 && <li><button type="button" onClick={go(() => swap(siblings[i - 1]!))}>Move up</button></li>}
        {i >= 0 && i < siblings.length - 1 && <li><button type="button" onClick={go(() => swap(siblings[i + 1]!))}>Move down</button></li>}
      </ul>
    </Sheet>
  );
}

import { useState } from 'preact/hooks';
import { store, useJournal } from '../data/context';
import { LIMITS } from '../domain/backup';
import { addDays, dayName, isISODate } from '../domain/dates';
import { CATEGORIES, COLORS, COLOR_NAMES, fromStarter, newId, PARTS, STARTERS, type Starter } from '../domain/defaults';
import { currentPlan, moveStart, revisePlan, sameSchedule, startOf } from '../domain/habits';
import { parseHM } from '../domain/time';
import type { Habit, ISODate, Schedule } from '../domain/types';
import { Field, Segmented, Sheet, Stepper, toast } from '../ui/controls';
import { HabitIcon, ICONS } from '../ui/icons';
import { Patch } from '../ui/Patch';

export function blankHabit(today: ISODate, order: number): Habit {
  return {
    id: newId(), name: '', category: 'Health', part: 'any', color: 'pine', icon: 'plant', cue: '', measure: 'check', unit: '', step: 1,
    plans: [{ from: today, schedule: { kind: 'daily' }, target: 1 }], pauses: [], archivedOn: null, reminder: null, order,
  };
}

export function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const { today, habits, settings } = useJournal();
  const [base, setBase] = useState<Habit>(() => habit ?? blankHabit(today, store.nextOrder()));
  const plan = currentPlan(base);
  const [f, setF] = useState(() => read(base));
  const [tried, setTried] = useState(false);
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });

  function read(h: Habit) {
    const p = currentPlan(h);
    return {
      name: h.name, category: h.category, part: h.part, color: h.color, icon: h.icon, cue: h.cue, measure: h.measure, unit: h.unit,
      step: h.step, reminder: h.reminder ?? '', start: startOf(h), target: String(h.measure === 'count' ? p.target : 8), kind: p.schedule.kind,
      days: p.schedule.kind === 'days' ? p.schedule.days : [1, 3, 5],
      times: p.schedule.kind === 'quota' ? p.schedule.times : 3,
      every: p.schedule.kind === 'interval' ? p.schedule.every : 2,
    };
  }
  const useStarter = (s: Starter) => { const h = fromStarter(s, today, base.order); setBase(h); setF(read(h)); };

  const schedule: Schedule = f.kind === 'days' ? { kind: 'days', days: [...f.days].sort() }
    : f.kind === 'quota' ? { kind: 'quota', times: f.times } : f.kind === 'interval' ? { kind: 'interval', every: f.every } : { kind: 'daily' };
  const target = f.measure === 'count' ? Number(f.target) : 1;
  const name = f.name.trim();
  const errors = {
    name: !name ? 'Give the habit a name.' : habits.some((h) => h.id !== base.id && !h.archivedOn && h.name.toLowerCase() === name.toLowerCase()) ? 'You already have a habit with this name.' : null,
    days: f.kind === 'days' && !f.days.length ? 'Choose at least one day.' : null,
    target: !Number.isInteger(target) || target < 1 || target > LIMITS.target ? 'Enter a whole number, 1 or more.' : null,
    step: f.measure === 'count' && (!Number.isInteger(f.step) || f.step < 1 || f.step > LIMITS.target) ? 'Enter a whole number, 1 or more.' : null,
    start: !isISODate(f.start) ? 'Choose a start day.' : f.start < addDays(today, -3650) || f.start > addDays(today, 365) ? 'Choose a day within the last ten years or the next one.' : null,
    reminder: f.reminder && parseHM(f.reminder) === null ? 'Enter a time.' : null,
  };
  const bad = Object.values(errors).some(Boolean);
  const goalChanged = !!habit && (plan.target !== target || !sameSchedule(plan.schedule, schedule));

  const save = (e: Event) => {
    e.preventDefault();
    setTried(true);
    if (bad) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('.sheet .error')?.scrollIntoView({ block: 'center' }));
      return;
    }
    let h: Habit = {
      ...base, name, category: f.category.trim() || 'Other', part: f.part, color: f.color, icon: f.icon, cue: f.cue.trim(), measure: f.measure,
      unit: f.measure === 'count' ? f.unit.trim() : '', step: f.measure === 'count' ? f.step : 1, reminder: f.reminder || null,
    };
    if (habit) h = revisePlan(moveStart(h, f.start), schedule, target, today);
    else h = { ...h, plans: [{ from: f.start, schedule, target }] };
    const undo = store.putHabits(h);
    toast(habit ? 'Changes saved' : `${h.name} added`, undo);
    onClose();
  };
  const show = (e: string | null) => (tried ? e : null);
  const week = Array.from({ length: 7 }, (_, i) => (settings.weekStart + i) % 7);
  const unused = STARTERS.filter((s) => !habits.some((h) => !h.archivedOn && h.name === s.name));

  return (
    <Sheet title={habit ? 'Edit habit' : 'New habit'} onClose={onClose} guard>
      <form onSubmit={save} noValidate>
        <div class="name-row">
          <Patch color={f.color} icon={f.icon} status="done" size="l" />
          <Field label="Name" error={show(errors.name)}>
            <input type="text" value={f.name} maxLength={LIMITS.name} autocomplete="off" placeholder="Keep it small" onInput={(e) => set({ name: e.currentTarget.value })} />
          </Field>
        </div>
        {!habit && !f.name && unused.length > 0 && (
          <div class="starters" role="group" aria-label="Ideas">
            {unused.slice(0, 4).map((s) => <button type="button" key={s.name} class="chip" onClick={() => useStarter(s)}>{s.name}</button>)}
          </div>
        )}

        <div class="form-block">
          <h3>How often</h3>
          <Segmented label="How often" value={f.kind} onChange={(kind) => set({ kind })} options={[
            { value: 'daily', label: 'Every day' }, { value: 'days', label: 'Set days' }, { value: 'quota', label: 'Weekly' }, { value: 'interval', label: 'Interval' },
          ]} />
          {f.kind === 'days' && (
            <div class="day-picks" role="group" aria-label="Days">
              {week.map((d) => (
                <label key={d}>
                  <input type="checkbox" checked={f.days.includes(d)} aria-label={dayName(d)} onChange={() => set({ days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] })} />
                  <span aria-hidden="true">{dayName(d, 'short').slice(0, 2)}</span>
                </label>
              ))}
            </div>
          )}
          {show(errors.days) && <p class="error" role="alert">{errors.days}</p>}
          {f.kind === 'quota' && <><Stepper label="Times a week" value={f.times} min={1} max={7} format={(n) => (n === 1 ? 'Once a week' : `${n} times a week`)} onChange={(times) => set({ times })} /><p class="hint">Any days you like. A quiet day is never a miss.</p></>}
          {f.kind === 'interval' && <Stepper label="Days between" value={f.every} min={2} max={90} format={(n) => (n === 2 ? 'Every other day' : `Every ${n} days`)} onChange={(every) => set({ every })} />}
        </div>

        <div class="form-block">
          <h3>What counts</h3>
          <Segmented label="What counts" value={f.measure} onChange={(measure) => set({ measure })} options={[{ value: 'check', label: 'Doing it at all' }, { value: 'count', label: 'Reaching an amount' }]} />
          {f.measure === 'count' && (
            <div class="three">
              <Field label="Goal" error={show(errors.target)}><input type="number" inputMode="numeric" min={1} value={f.target} onInput={(e) => set({ target: e.currentTarget.value })} /></Field>
              <Field label="Of"><input type="text" value={f.unit} maxLength={LIMITS.unit} placeholder="glasses" autocapitalize="none" onInput={(e) => set({ unit: e.currentTarget.value })} /></Field>
              <Field label="Each tap adds" error={show(errors.step)}><input type="number" inputMode="numeric" min={1} value={f.step} onInput={(e) => set({ step: Number(e.currentTarget.value) })} /></Field>
            </div>
          )}
          {goalChanged && <p class="hint">The new goal starts today. Earlier days keep the goal they had.</p>}
        </div>

        <div class="form-block">
          <h3>When in the day</h3>
          <Segmented label="When in the day" value={f.part} onChange={(part) => set({ part })} options={PARTS.map((p) => ({ value: p.id, label: p.label }))} />
          <Field label="Right after" hint="Tying it to something you already do makes it easier to remember.">
            <input type="text" value={f.cue} maxLength={LIMITS.cue} placeholder="I pour my coffee" autocapitalize="none" onInput={(e) => set({ cue: e.currentTarget.value })} />
          </Field>
        </div>

        <details class="more" open={!!habit}>
          <summary>Look, category and reminder</summary>
          <fieldset class="swatches"><legend>Colour</legend>
            <div>{Object.keys(COLORS).map((c) => (
              <label key={c}><input type="radio" name="color" checked={f.color === c} aria-label={COLOR_NAMES[c]} onChange={() => set({ color: c })} /><span style={{ '--c': COLORS[c] }} /></label>
            ))}</div>
          </fieldset>
          <fieldset class="glyphs"><legend>Icon</legend>
            <div>{Object.entries(ICONS).map(([k, [, label]]) => (
              <label key={k} title={label}><input type="radio" name="icon" checked={f.icon === k} aria-label={label} onChange={() => set({ icon: k })} /><span><HabitIcon name={k} /></span></label>
            ))}</div>
          </fieldset>
          <Field label="Category">
            <input type="text" list="categories" value={f.category} maxLength={LIMITS.category} onInput={(e) => set({ category: e.currentTarget.value })} />
          </Field>
          <datalist id="categories">{[...new Set([...CATEGORIES, ...habits.map((h) => h.category)])].map((c) => <option key={c} value={c} />)}</datalist>
          <div class="two">
            <Field label="Reminder time" error={show(errors.reminder)}><input type="time" value={f.reminder} onInput={(e) => set({ reminder: e.currentTarget.value })} /></Field>
            <Field label="Starts" error={show(errors.start)}><input type="date" value={f.start} onInput={(e) => set({ start: e.currentTarget.value })} /></Field>
          </div>
          <p class="hint">Reminders reach you through your calendar app. Get them from Preferences.</p>
        </details>

        <div class="actions sticky">
          <button type="button" class="btn" onClick={onClose}>Cancel</button>
          <button type="submit" class="btn btn-primary">{habit ? 'Save changes' : 'Add habit'}</button>
        </div>
      </form>
    </Sheet>
  );
}

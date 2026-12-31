import { useState } from 'preact/hooks';
import { Quilt } from '../charts/Quilt';
import { store, useJournal } from '../data/context';
import { addDays, range } from '../domain/dates';
import { currentPlan, describeGoal, describeSchedule, isActive, isPaused, rateOf, runs, startOf, statusOn, tally } from '../domain/habits';
import { plural } from '../domain/time';
import type { Habit } from '../domain/types';
import { toast } from '../ui/controls';
import { Patch } from '../ui/Patch';
import { HabitForm } from './HabitForm';

export function Habits() {
  const { habits, today, entries, settings } = useJournal();
  const [adding, setAdding] = useState(false);
  const [cat, setCat] = useState('');
  const cats = [...new Set(habits.filter((h) => !h.archivedOn).map((h) => h.category))].sort();
  const pick = cats.includes(cat) ? cat : '';
  const mine = habits.filter((h) => !pick || h.category === pick);
  const paused = mine.filter((h) => !h.archivedOn && isPaused(h, today));
  const live = mine.filter((h) => !h.archivedOn && !isPaused(h, today));
  const archived = habits.filter((h) => h.archivedOn);
  return (
    <div class="page">
      <header class="page-head"><h1>Habits</h1><button type="button" class="btn btn-primary" onClick={() => setAdding(true)}>New habit</button></header>
      {!habits.length ? (
        <div class="empty"><h2>No habits yet</h2><p>One or two is plenty to begin with. Each day you keep one adds a patch to your quilt.</p></div>
      ) : <>
        {cats.length > 1 && (
          <div class="chips" role="group" aria-label="Category">
            {['', ...cats].map((c) => <button type="button" key={c} class="chip" aria-pressed={pick === c} onClick={() => setCat(c)}>{c || 'All'}</button>)}
          </div>
        )}
        <Quilt habits={mine} entries={entries} today={today} weekStart={settings.weekStart} />
        {live.length > 0 && <ul class="habit-list">{live.map((h) => <Line key={h.id} habit={h} />)}</ul>}
        {!live.length && !paused.length && <p class="sub">Every habit is archived.</p>}
        {paused.length > 0 && <><h2 class="list-head">Paused</h2><ul class="habit-list">{paused.map((h) => <Line key={h.id} habit={h} />)}</ul></>}
        {archived.length > 0 && (
          <details class="rest"><summary>Archived ({archived.length})</summary>
            <ul class="habit-list">{archived.map((h) => (
              <li key={h.id}><a href={`#habit-${h.id}`}><Patch color={h.color} icon={h.icon} status="off" /><span class="row-text"><span class="row-name">{h.name}</span></span></a>
                <button type="button" class="btn" onClick={() => toast(`${h.name} is back`, store.putHabits(restore(h, today)))}>Restore</button></li>
            ))}</ul>
          </details>
        )}
      </>}
      {adding && <HabitForm onClose={() => setAdding(false)} />}
    </div>
  );
}

/** "6 glasses, every day" */
export function goalAndSchedule(h: Habit, weekStart: number): string {
  const goal = describeGoal(h), s = describeSchedule(currentPlan(h).schedule, weekStart);
  return goal ? `${goal}, ${/^(Every|Once|Week)/.test(s) ? s.toLowerCase() : s}` : s;
}

/** Bring a habit back without counting the time it was away. */
export function restore(h: Habit, today: string): Habit {
  const gone = h.archivedOn!;
  const back: Habit = { ...h, archivedOn: null, pauses: h.pauses.map((p) => (p.to === null ? { ...p, to: addDays(today, -1) } : p)) };
  return gone < today ? { ...back, pauses: [...back.pauses.filter((p) => p.from < gone || p.to! < gone), { from: gone, to: addDays(today, -1) }] } : back;
}

function Line({ habit: h }: { habit: Habit }) {
  const { today, entries, settings } = useJournal();
  const run = runs(h, entries, today, settings.weekStart, settings.forgiving);
  const t = tally(h, addDays(today, -29), today, entries, today, settings.weekStart);
  const r = rateOf(t);
  const off = !isActive(h, today);
  return (
    <li>
      <a href={`#habit-${h.id}`}>
        <Patch color={h.color} icon={h.icon} status={off ? 'off' : 'open'} />
        <span class="row-text"><span class="row-name">{h.name}</span>
          <span class="row-meta">{startOf(h) > today ? 'Starts soon' : goalAndSchedule(h, settings.weekStart)}</span></span>
        <span class="strip" aria-hidden="true">{range(addDays(today, -20), today).map((d) => <Patch key={d} color={h.color} status={statusOn(h, d, entries, today)} size="s" />)}</span>
        <span class="line-figs">
          <span>{r === null ? '–' : `${Math.round(r * 100)}%`}<small>30 days</small></span>
          <span>{run.current}<small>{run.unit} run</small></span>
        </span>
        <span class="sr">{r === null ? 'No record in the last 30 days' : `Kept ${t.kept} of ${t.expected} in the last 30 days`}, current run {plural(run.current, run.unit)}</span>
      </a>
    </li>
  );
}

import { ChevronLeft, ChevronRight } from 'lucide-preact';
import { useMemo, useState } from 'preact/hooks';
import { Columns } from '../charts/Columns';
import { store, useJournal } from '../data/context';
import { addDays, addMonths, dayName, fmtDate, longDate, monthEnd, monthStart, range, shortDate, spanLabel, weekStartOf } from '../domain/dates';
import {
  byWeekday, currentPlan, isActive, isPaused, pause, planOn, rateOf, resume, runs, startOf, statusOn, tally, timesDone, valueOn,
} from '../domain/habits';
import { buildInsights } from '../domain/insights';
import { weeklyRates } from '../domain/review';
import { plural } from '../domain/time';
import type { Habit, ISODate } from '../domain/types';
import { Confirm, Sheet, Stepper, toast } from '../ui/controls';
import { Patch } from '../ui/Patch';
import { HabitForm } from './HabitForm';
import { goalAndSchedule, restore } from './Habits';

export function HabitDetail({ id }: { id: string }) {
  const j = useJournal();
  const { habits, today, entries, settings } = j;
  const h = habits.find((x) => x.id === id);
  const [mode, setMode] = useState<'edit' | 'delete' | null>(null);
  const notes = useMemo(() => (h ? buildInsights(j, today).filter((i) => i.habitId === id && i.kind !== 'milestone') : []), [j, id, today]);
  if (!h) return <div class="page"><div class="empty"><h2>This habit isn’t here</h2><p>It may have been deleted.</p><a class="btn" href="#habits">See all habits</a></div></div>;

  const ws = settings.weekStart;
  const run = runs(h, entries, today, ws, settings.forgiving);
  const month = tally(h, addDays(today, -29), today, entries, today, ws);
  const total = timesDone(h, entries, today);
  const quota = currentPlan(h).schedule.kind === 'quota';
  const trend = weeklyRates(j, [h], addDays(weekStartOf(today, ws), -77), today, today);
  const wd = byWeekday(h, addDays(today, -83), today, entries, today);
  const order = Array.from({ length: 7 }, (_, i) => (ws + i) % 7).filter((d) => wd[d]!.expected);
  const paused = isPaused(h, today);

  return (
    <div class="page detail">
      <a class="back" href="#habits"><ChevronLeft size={18} aria-hidden="true" />Habits</a>
      <header class="detail-head">
        <Patch color={h.color} icon={h.icon} status={h.archivedOn || paused ? 'off' : 'done'} size="l" />
        <div>
          <h1>{h.name}</h1>
          <p>{goalAndSchedule(h, ws)}{h.cue && `, after ${h.cue}`}{h.archivedOn ? '. Archived' : paused ? '. Paused' : ''}</p>
        </div>
      </header>
      <div class="detail-actions">
        <button type="button" class="btn" onClick={() => setMode('edit')}>Edit</button>
        {h.archivedOn
          ? <button type="button" class="btn" onClick={() => toast(`${h.name} is back`, store.putHabits(restore(h, today)))}>Restore</button>
          : <>
            <button type="button" class="btn" onClick={() => (paused ? toast('Resumed', store.putHabits(resume(h, today))) : toast('Paused until you resume it', store.putHabits(pause(h, today))))}>{paused ? 'Resume' : 'Pause'}</button>
            <button type="button" class="btn" onClick={() => toast('Archived. Its history is kept.', store.putHabits({ ...h, archivedOn: today }))}>Archive</button>
          </>}
        <button type="button" class="btn btn-quiet-danger" onClick={() => setMode('delete')}>Delete</button>
      </div>

      <dl class="figures">
        <div><dt>Current run</dt><dd>{plural(run.current, run.unit)}</dd></div>
        <div><dt>Longest run</dt><dd>{plural(run.best, run.unit)}</dd></div>
        <div><dt>Last 30 days</dt><dd>{month.expected ? `${month.kept} of ${month.expected}` : '–'}</dd></div>
        <div><dt>All time</dt><dd>{plural(total, 'time')}</dd></div>
      </dl>
      {run.covered && run.current > 0 && <p class="sub">You missed the last one, and that’s fine. One miss in seven days doesn’t end a run.</p>}

      <MonthGrid habit={h} />

      {notes.length > 0 && <section class="chart-block"><h2>What the record shows</h2><ul class="insights">{notes.map((n) => (
        <li key={n.id}><h3>{n.title}</h3><p>{n.detail}</p><small>{n.evidence}{n.kind === 'connection' && '. They happen together; that doesn’t show one causes the other.'}</small></li>))}</ul></section>}

      <div class="pair">
        <section class="chart-block">
          <h2>Week by week</h2>
          <p class="sub">Share kept in each of the last 12 weeks.</p>
          <Columns label="Share kept each week" tone="habit" max={1} ticks={[[0, '0%'], [0.5, '50%'], [1, '100%']]}
            data={trend.map((w) => ({
              key: w.start, value: rateOf(w.tally), open: w.running, label: shortDate(w.start),
              tip: <><strong>{w.tally.expected ? `${w.tally.kept} of ${w.tally.expected}` : 'Nothing due'}</strong><span>{spanLabel(w.start, addDays(w.start, 6))}</span></>,
            }))} />
        </section>
        {!quota && order.length > 1 && (
          <section class="chart-block">
            <h2>By day of the week</h2>
            <p class="sub">Share kept on each day, over 12 weeks.</p>
            <Columns label="Share kept by weekday" labelGap={34} tone="habit" max={1} ticks={[[0, '0%'], [0.5, '50%'], [1, '100%']]}
              data={order.map((d) => ({ key: String(d), value: rateOf(wd[d]!), label: dayName(d, 'short'), tip: <><strong>{wd[d]!.kept} of {wd[d]!.expected}</strong><span>{dayName(d)}s</span></> }))} />
          </section>
        )}
      </div>

      {mode === 'edit' && <HabitForm habit={h} onClose={() => setMode(null)} />}
      {mode === 'delete' && (
        <Confirm title={`Delete ${h.name}?`} body={`This removes the habit and all ${plural(total, 'day')} you kept it. It can’t be undone. To stop without losing the record, archive it instead.`}
          action="Delete habit" onClose={() => setMode(null)} onConfirm={() => { store.deleteHabit(h.id); location.hash = '#habits'; toast(`${h.name} deleted`); }} />
      )}
    </div>
  );
}

function MonthGrid({ habit: h }: { habit: Habit }) {
  const { today, entries, settings } = useJournal();
  const [m, setM] = useState(monthStart(today));
  const [amount, setAmount] = useState<ISODate | null>(null);
  const first = weekStartOf(m, settings.weekStart);
  const days = range(first, addDays(weekStartOf(monthEnd(m), settings.weekStart), 6));
  const canEdit = (d: ISODate) => d <= today && isActive(h, d);
  const tap = (d: ISODate) => {
    if (h.measure === 'count' && planOn(h, d)!.target > 1) return setAmount(d);
    store.tap(h, d);
  };
  return (
    <section class="chart-block month">
      <div class="block-head"><h2>{fmtDate(m, { month: 'long', year: 'numeric' })}</h2>
        <span><button type="button" class="icon-btn" aria-label="Month before" disabled={m <= monthStart(startOf(h))} onClick={() => setM(addMonths(m, -1))}><ChevronLeft size={20} /></button>
          <button type="button" class="icon-btn" aria-label="Month after" disabled={m >= monthStart(today)} onClick={() => setM(addMonths(m, 1))}><ChevronRight size={20} /></button></span></div>
      <p class="sub">Tap a day to correct it.</p>
      <div class="month-grid">
        {Array.from({ length: 7 }, (_, i) => <span key={i} class="month-head">{dayName((settings.weekStart + i) % 7, 'short')}</span>)}
        {days.map((d) => {
          if (d.slice(0, 7) !== m.slice(0, 7)) return <span key={d} />;
          const s = statusOn(h, d, entries, today), v = valueOn(h, d, entries), t = planOn(h, d)?.target ?? 1;
          const word = { done: 'kept', skipped: 'skipped', partial: `${v} of ${t}`, open: 'not yet', missed: 'not kept', optional: 'not kept', off: 'not planned' }[s];
          return (
            <button type="button" key={d} disabled={!canEdit(d)} aria-label={`${longDate(d)}, ${word}`} onClick={() => tap(d)}>
              <Patch color={h.color} status={d > today ? 'off' : s} fill={v / t} /><i>{+d.slice(8)}</i>
            </button>
          );
        })}
      </div>
      {amount && (
        <Sheet title={longDate(amount)} onClose={() => setAmount(null)}>
          <Stepper label={h.unit || 'Amount'} value={valueOn(h, amount, entries)} max={1e6} step={h.step} format={(n) => `${n} of ${planOn(h, amount)!.target} ${h.unit}`} onChange={(n) => store.setEntry(h.id, amount, n)} />
          <div class="actions"><button type="button" class="btn btn-primary" onClick={() => setAmount(null)}>Done</button></div>
        </Sheet>
      )}
    </section>
  );
}

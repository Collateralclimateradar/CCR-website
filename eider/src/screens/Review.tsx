import { ChevronLeft, ChevronRight } from 'lucide-preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { Columns } from '../charts/Columns';
import { NightsChart } from '../charts/sleep';
import { store, useJournal } from '../data/context';
import { addDays, addMonths, fmtDate, min, range, shortDate, spanLabel, weekStartOf } from '../domain/dates';
import { rateOf, revisePlan, startOf, statusOn } from '../domain/habits';
import { buildInsights, readiness, type Insight } from '../domain/insights';
import { buildReview, MIN_NIGHTS, weeklyRates, type HabitLine, type Suggestion } from '../domain/review';
import { nightsBetween } from '../domain/sleep';
import { clock, duration, plural } from '../domain/time';
import type { ISODate } from '../domain/types';
import { Segmented, toast } from '../ui/controls';
import { Patch } from '../ui/Patch';

export type ReviewTab = 'week' | 'month' | 'patterns';

export function Review({ tab, last }: { tab: ReviewTab; last: boolean }) {
  return (
    <div class="page review">
      <header class="page-head"><h1>Review</h1>
        <Segmented label="Review" value={tab} onChange={(t) => { location.hash = t === 'week' ? '#review' : `#review-${t}`; }}
          options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'patterns', label: 'Patterns' }]} />
      </header>
      {tab === 'patterns' ? <Patterns /> : <Period key={`${tab}${last}`} kind={tab} last={last} />}
    </div>
  );
}

function Period({ kind, last }: { kind: 'week' | 'month'; last: boolean }) {
  const j = useJournal();
  const { today, settings } = j;
  const back = (d: ISODate, n: number) => (kind === 'week' ? addDays(d, -7 * n) : addMonths(d, -n));
  const [date, setDate] = useState(last ? back(today, 1) : today);
  const r = useMemo(() => buildReview(j, kind, date, today), [j, kind, date, today]);
  const thisWeek = weekStartOf(today, settings.weekStart);
  useEffect(() => {
    const prev = addDays(thisWeek, -7);
    if (kind === 'week' && r.from === prev && settings.reviewSeen !== prev) store.setSettings({ reviewSeen: prev });
  }, [r.from]);
  const firsts = [...j.habits.map(startOf), ...j.sleep.keys()].sort();
  const oldest = firsts[0] ?? today;
  const end = min(r.to, today);
  const nights = nightsBetween(j.sleep, r.from, r.to);
  const rate = rateOf(r.total), was = rateOf(r.wasTotal);
  const recent = r.running || r.from === addDays(thisWeek, -7);
  const label = kind === 'week' ? spanLabel(r.from, r.to) : fmtDate(r.from, { month: 'long', year: 'numeric' });

  return <>
    <nav class="period" aria-label={`Choose a ${kind}`}>
      <button type="button" class="icon-btn" aria-label={`${kind === 'week' ? 'Week' : 'Month'} before`} disabled={r.from <= oldest} onClick={() => setDate(back(r.from, 1))}><ChevronLeft size={20} /></button>
      <span>{label}</span>
      <button type="button" class="icon-btn" aria-label={`${kind === 'week' ? 'Week' : 'Month'} after`} disabled={r.running} onClick={() => setDate(back(r.from, -1))}><ChevronRight size={20} /></button>
    </nav>
    {r.empty ? (
      <div class="empty"><h2>Nothing recorded this {kind}</h2><p>Keep a habit or record a night, and your review will build itself from there.</p><a class="btn" href="#today">Go to Today</a></div>
    ) : <>
      <p class="headline">{r.headline}</p>
      {rate !== null && (
        <p class="lede">You kept your habits {r.total.kept} of the {plural(r.total.expected, 'time')} you planned to, or {Math.round(rate * 100)}%{was !== null && r.wasTotal.expected >= 5 && <>, compared with {Math.round(was * 100)}% {r.running ? `by this point last ${kind}` : `the ${kind} before`}</>}.
          {r.sleep && <> You slept {duration(r.sleep.avgMinutes)} a night on average.</>}</p>
      )}

      {r.lines.length > 0 && (
        <section class="chart-block">
          <h2>Habits</h2>
          {kind === 'month' && <p class="sub">Share of planned times kept. The upright mark is where the month before stood.</p>}
          {kind === 'week' ? <WeekTable lines={r.lines} from={r.from} to={r.to} /> : <MonthTable lines={r.lines} />}
          {(r.steady.length > 0 || r.attention.length > 0) && (
            <div class="pair calls">
              {r.steady.length > 0 && <div><h3>Most consistent</h3><ul>{r.steady.map((l) => <li key={l.habit.id}>{l.habit.name}<span>{l.now.kept} of {l.now.expected}</span></li>)}</ul></div>}
              {r.attention.length > 0 && <div><h3>Could use attention</h3><ul>{r.attention.map((l) => <li key={l.habit.id}>{l.habit.name}<span>{l.now.kept} of {l.now.expected}</span></li>)}</ul></div>}
            </div>
          )}
        </section>
      )}

      {kind === 'month' && r.lines.length > 0 && (
        <section class="chart-block">
          <h2>Consistency over three months</h2>
          <p class="sub">Share of all planned habits kept, by week.</p>
          <Columns label="Share of habits kept each week" tone="habit" max={1} ticks={[[0, '0%'], [0.5, '50%'], [1, '100%']]}
            data={weeklyRates(j, j.habits, addMonths(r.from, -2), end, today).map((w) => ({
              key: w.start, value: rateOf(w.tally), open: w.running, label: shortDate(w.start),
              tip: <><strong>{w.tally.expected ? `${Math.round(100 * rateOf(w.tally)!)}%` : 'Nothing due'}</strong><span>{w.tally.kept} of {w.tally.expected}</span><span>{spanLabel(w.start, addDays(w.start, 6))}</span></>,
            }))} />
        </section>
      )}

      <section class="chart-block">
        <h2>Sleep</h2>
        {r.sleep ? <>
          <dl class="figures">
            <div><dt>Average</dt><dd>{duration(r.sleep.avgMinutes)}</dd></div>
            <div><dt>Usual night</dt><dd>{clock(r.sleep.bed, settings.clock)}<small> to {clock(r.sleep.wake, settings.clock)}</small></dd></div>
            <div><dt>Bedtime varied by</dt><dd>{r.sleep.nights > 1 ? duration(r.sleep.bedSpread) : '–'}</dd></div>
            <div><dt>Nights recorded</dt><dd>{r.sleep.nights}</dd></div>
          </dl>
          <div class="nights small"><NightsChart nights={nights} from={r.from} to={r.to} style={settings.clock} height={kind === 'week' ? 220 : 260} /></div>
        </> : <p class="sub">No nights recorded this {kind}.</p>}
      </section>

      <section class="chart-block">
        <h2>Compared with {r.running ? `the same point last ${kind}` : `the ${kind} before`}</h2>
        {r.better.length || r.harder.length ? (
          <div class="pair calls">
            {r.better.length > 0 && <div><h3>Better</h3><ul>{r.better.map((x) => <li key={x}>{x}</li>)}</ul></div>}
            {r.harder.length > 0 && <div><h3>Harder</h3><ul>{r.harder.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          </div>
        ) : <p class="sub">{r.wasTotal.expected || r.wasSleep ? 'No clear change. Small differences are left out, because they are often just chance.' : `There’s no earlier ${kind} to compare with yet.`} {!r.sleep || r.sleep.nights < MIN_NIGHTS[kind] ? `Sleep is compared once both ${kind}s have ${MIN_NIGHTS[kind]} nights.` : ''}</p>}
      </section>

      {kind === 'week' && recent && r.suggestions.length > 0 && <Suggestions list={r.suggestions} />}
      {kind === 'month' && <MonthPatterns asOf={end} running={r.running} />}
    </>}
  </>;
}

function WeekTable({ lines, from, to }: { lines: HabitLine[]; from: ISODate; to: ISODate }) {
  const { today, entries } = useJournal();
  const days = range(from, to);
  return (
    <table class="week-table">
      <thead><tr><th scope="col"><span class="sr">Habit</span></th>{days.map((d) => <th scope="col" key={d}>{fmtDate(d, { weekday: 'narrow' })}<span class="sr"> {shortDate(d)}</span></th>)}<th scope="col">Kept</th></tr></thead>
      <tbody>{lines.map((l) => (
        <tr key={l.habit.id}>
          <th scope="row"><a href={`#habit-${l.habit.id}`}>{l.habit.name}</a></th>
          {days.map((d) => {
            const s = d > today ? 'off' : statusOn(l.habit, d, entries, today);
            return <td key={d}><Patch color={l.habit.color} status={s} size="s" /><span class="sr">{s === 'done' ? 'kept' : s === 'missed' || s === 'partial' ? 'not kept' : s}</span></td>;
          })}
          <td>{l.now.kept}/{l.now.expected}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}

function MonthTable({ lines }: { lines: HabitLine[] }) {
  return (
    <ul class="bars">{[...lines].sort((a, b) => b.rate - a.rate).map((l) => (
      <li key={l.habit.id}>
        <a href={`#habit-${l.habit.id}`}>{l.habit.name}</a>
        <span class="bar" aria-hidden="true"><i style={{ width: `${l.rate * 100}%` }} />{l.wasRate !== null && <b style={{ insetInlineStart: `${l.wasRate * 100}%` }} />}</span>
        <span class="bar-fig">{Math.round(l.rate * 100)}%<small>{l.wasRate === null ? 'new' : `was ${Math.round(l.wasRate * 100)}%`}</small></span>
      </li>
    ))}</ul>
  );
}

function Suggestions({ list }: { list: Suggestion[] }) {
  const { habits, today, settings } = useJournal();
  const act = (s: Suggestion) => {
    const a = s.action!;
    const h = habits.find((x) => x.id === a.habitId);
    if (!h) return;
    if (a.type === 'revise') toast('Goal changed from today', store.putHabits(revisePlan(h, a.schedule, a.target, today)));
    else {
      const before = settings.focus;
      store.setSettings({ focus: { week: weekStartOf(today, settings.weekStart), habitId: h.id } });
      toast(`“${h.name}” is this week’s focus`, () => store.setSettings({ focus: before }));
    }
  };
  const isFocus = (s: Suggestion) => s.action?.type === 'focus' && settings.focus?.habitId === s.action.habitId && settings.focus.week === weekStartOf(today, settings.weekStart);
  return (
    <section class="chart-block">
      <h2>For the coming week</h2>
      <ul class="insights">{list.map((s) => (
        <li key={s.id}><h3>{s.title}</h3><p>{s.detail}</p>
          {s.action && (isFocus(s) ? <small>This is your focus this week.</small> : <button type="button" class="btn" onClick={() => act(s)}>{s.action.label}</button>)}</li>
      ))}</ul>
    </section>
  );
}

function InsightList({ list }: { list: Insight[] }) {
  return <ul class="insights">{list.map((i) => (
    <li key={i.id}><h3>{i.habitId ? <a href={`#habit-${i.habitId}`}>{i.title}</a> : i.title}</h3><p>{i.detail}</p><small>{i.evidence.replace(/\d{4}-\d\d-\d\d/, (d) => fmtDate(d, { day: 'numeric', month: 'long', year: 'numeric' }))}</small></li>
  ))}</ul>;
}

function MonthPatterns({ asOf, running }: { asOf: ISODate; running: boolean }) {
  const j = useJournal();
  const list = useMemo(() => buildInsights(j, asOf).filter((i) => i.kind === 'connection' || i.kind === 'pattern'), [j, asOf]);
  if (!list.length) return null;
  return <section class="chart-block"><h2>Patterns {running ? 'so far' : 'by the end of the month'}</h2><p class="sub">Drawn from the months up to this point. Things that happen together, not proof that one causes the other.</p><InsightList list={list} /></section>;
}

function Patterns() {
  const j = useJournal();
  const list = useMemo(() => buildInsights(j, j.today), [j]);
  const ready = readiness(j, j.today);
  const of = (...k: Insight['kind'][]) => list.filter((i) => k.includes(i.kind));
  const connections = of('connection');
  return <>
    <section class="chart-block">
      <h2>Habits and sleep</h2>
      {connections.length ? <><p class="sub">These tend to happen together. That isn’t proof that one causes the other, but it may be worth trying for yourself.</p><InsightList list={connections} /></>
        : ready.ready ? <p class="lede">No clear link between your habits and your sleep so far. Eider only shows one when chance is an unlikely explanation.</p>
        : <div class="gather"><p class="lede">Eider looks for links once there are at least {ready.needed} nights alongside your habits. You have {ready.nights}.</p>
          <div class="gather-row" aria-hidden="true">{Array.from({ length: ready.needed }, (_, i) => <Patch key={i} color="slate" status={i < ready.nights ? 'done' : 'missed'} size="s" />)}</div></div>}
    </section>
    {of('pattern').length > 0 && <section class="chart-block"><h2>Regular patterns</h2><InsightList list={of('pattern')} /></section>}
    <section class="chart-block"><h2>Lately</h2>{of('change', 'milestone').length ? <InsightList list={of('change', 'milestone')} /> : <p class="lede">No marked changes in the last two weeks.</p>}</section>
    <p class="fine">Eider compares many things, so it discounts results that could easily be chance, and leaves out differences too small to matter. It does this in the page, without sending your records to anyone.</p>
  </>;
}

import { useMemo, useState } from 'preact/hooks';
import { Columns } from '../charts/Columns';
import { DurationChart, NightsChart, QualityChart, TimingChart } from '../charts/sleep';
import { useJournal } from '../data/context';
import { addDays, addMonths, daysBetween, fmtDate, isISODate, min, monthEnd, monthStart, shortDate, spanLabel, weekStartOf } from '../domain/dates';
import { MIN_NIGHTS } from '../domain/review';
import { median, nightsBetween, qualityLabel, sleepStats, spread, type NightFilter, type SleepStats } from '../domain/sleep';
import { clock, duration, plural } from '../domain/time';
import type { ISODate } from '../domain/types';
import { Field, Segmented } from '../ui/controls';
import { SleepSheet } from './SleepSheet';

type Range = '7' | '30' | '90' | 'custom';
const MAX_DAYS = 184;

export function Sleep() {
  const { today, sleep, settings } = useJournal();
  const style = settings.clock;
  const [rangeKey, setRange] = useState<Range>('30');
  const [custom, setCustom] = useState({ from: addDays(today, -59), to: today });
  const [filter, setFilter] = useState<NightFilter>('all');
  const [edit, setEdit] = useState<ISODate | null>(null);
  const [rows, setRows] = useState(14);

  const customError = rangeKey !== 'custom' ? null
    : !isISODate(custom.from) || !isISODate(custom.to) ? 'Choose both dates.'
    : custom.from > custom.to ? 'The first date is after the last.'
    : daysBetween(custom.from, custom.to) >= MAX_DAYS ? 'Choose six months or less.' : null;
  const to = rangeKey === 'custom' && !customError ? min(custom.to, today) : today;
  const from = rangeKey === 'custom' ? (customError || custom.from > to ? addDays(to, -29) : custom.from) : addDays(today, 1 - Number(rangeKey));
  const nights = useMemo(() => nightsBetween(sleep, from, to, filter), [sleep, from, to, filter]);
  const s = sleepStats(nights);
  const rated = nights.filter((r) => r.quality !== null);
  const p = { nights, from, to, style, onPick: setEdit };
  const table = [...nights].reverse();

  const edge = (k: 'bed' | 'wake') => { const m = median(nights.map((r) => r[k])); return Math.max(...nights.map((r) => Math.abs(r[k] - m))) + 15; };

  if (!sleep.size) return (
    <div class="page">
      <header class="page-head"><h1>Sleep</h1></header>
      <div class="empty">
        <h2>No nights recorded yet</h2>
        <p>Each morning, note when you went to bed and when you woke. After three nights you’ll see your usual times, and after two weeks how steady they are.</p>
        <button type="button" class="btn btn-primary" onClick={() => setEdit(today)}>Record last night</button>
      </div>
      {edit && <SleepSheet date={edit} onClose={() => setEdit(null)} />}
    </div>
  );

  return (
    <div class="page sleep">
      <header class="page-head"><h1>Sleep</h1><button type="button" class="btn btn-primary" onClick={() => setEdit(sleep.has(today) ? addDays(today, -1) : today)}>Record a night</button></header>
      <div class="filters">
        <Segmented label="Date range" value={rangeKey} onChange={(v) => { setRange(v); setRows(14); }} options={[
          { value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'custom', label: 'Custom' }]} />
        <label class="select"><span class="sr">Which nights</span>
          <select value={filter} onChange={(e) => setFilter(e.currentTarget.value as NightFilter)}>
            <option value="all">Every night</option><option value="weekdays">Weekday mornings</option><option value="weekends">Weekend mornings</option>
          </select>
        </label>
      </div>
      {rangeKey === 'custom' && (
        <div class="two narrow">
          <Field label="From" error={customError}><input type="date" value={custom.from} max={today} onChange={(e) => setCustom({ ...custom, from: e.currentTarget.value })} /></Field>
          <Field label="To"><input type="date" value={custom.to} max={today} onChange={(e) => setCustom({ ...custom, to: e.currentTarget.value })} /></Field>
        </div>
      )}

      {!s ? (
        <div class="empty"><h2>No nights in this range</h2><p>Try a longer range, or add nights you remember.</p></div>
      ) : <>
        <section class="nights">
          <div class="nights-head">
            <div><p class="nights-figure">{duration(s.avgMinutes)}</p><p>a night on average</p></div>
            <p>{plural(s.nights, 'night')}, {spanLabel(from, to)}.<br />Usually {clock(s.bed, style)} to {clock(s.wake, style)}.</p>
          </div>
          <NightsChart {...p} />
        </section>

        <section class="chart-block">
          <h2>{goalLine(nights.map((r) => r.minutes), settings.sleepGoal)}</h2>
          <p class="sub">Time from bedtime to waking. The dashed line is your {duration(settings.sleepGoal)} goal{daysBetween(from, to) >= 14 ? ', and the solid one is your 7-day average' : ''}.</p>
          <DurationChart {...p} goal={settings.sleepGoal} />
        </section>

        {s.nights < 3 ? <p class="sub">Bedtime and wake-up patterns appear after three nights.</p> : (
          <div class="pair">
            {(['bed', 'wake'] as const).map((k) => (
              <section class="chart-block" key={k}>
                <h2>{k === 'bed' ? 'Bed' : 'Up'} around {clock(s[k], style)}, give or take {duration(spread(nights.map((r) => r[k])))}</h2>
                <p class="sub">{k === 'bed' ? 'Bedtime' : 'Wake-up time'}, earlier at the top. The band is how far you usually stray.</p>
                <TimingChart {...p} which={k} domain={Math.max(edge('bed'), edge('wake'))} />
              </section>
            ))}
          </div>
        )}

        <section class="chart-block">
          <h2>{rated.length ? `Rated ${qualityLabel(s.quality).toLowerCase()} on average` : 'No ratings yet'}</h2>
          {rated.length ? <><p class="sub">Your own rating each morning{rated.length >= 3 ? ', with a 7-day average' : ''}. {rated.length} of {plural(s.nights, 'night')} rated.</p><QualityChart {...p} /></>
            : <p class="sub">Add a rating when you record a night to see how it changes.</p>}
        </section>
      </>}

      <Compare />

      {s && (
        <section class="chart-block">
          <h2>Every night</h2>
          <div class="table-wrap">
            <table class="nights-table">
              <thead><tr><th>Woke up</th><th>Slept</th><th>Bedtime</th><th>Wake-up</th><th class="opt">Quality</th><th class="opt">Note</th></tr></thead>
              <tbody>{table.slice(0, rows).map((r) => (
                <tr key={r.date}>
                  <td><button type="button" class="link" onClick={() => setEdit(r.date)}>{fmtDate(r.date, { weekday: 'short', day: 'numeric', month: 'short' })}<span class="sr">, edit</span></button></td>
                  <td>{duration(r.minutes)}</td><td>{clock(r.bed, style)}</td><td>{clock(r.wake, style)}</td>
                  <td class="opt">{r.quality ? qualityLabel(r.quality) : '–'}</td><td class="opt note">{r.note}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {rows < table.length && <button type="button" class="btn" onClick={() => setRows(rows + 30)}>Show more</button>}
        </section>
      )}
      <p class="fine">Eider works from the times you enter. It doesn’t measure sleep or sleep stages, and it isn’t a medical device. If sleep is troubling you, talk to a doctor.</p>
      {edit && <SleepSheet date={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function goalLine(ms: number[], goal: number) {
  const n = ms.filter((m) => m >= goal).length;
  return n === 0 ? `No nights reached ${duration(goal)}` : `${n} of ${plural(ms.length, 'night')} reached ${duration(goal)}`;
}

function Compare() {
  const { today, sleep, settings } = useJournal();
  const [by, setBy] = useState<'week' | 'month'>('week');
  const style = settings.clock, n = by === 'week' ? 8 : 6;
  const thisStart = by === 'week' ? weekStartOf(today, settings.weekStart) : monthStart(today);
  const cols = Array.from({ length: n }, (_, i) => {
    const a = by === 'week' ? addDays(thisStart, -7 * (n - 1 - i)) : addMonths(thisStart, i - n + 1);
    const b = by === 'week' ? addDays(a, 6) : monthEnd(a);
    return { a, b, s: sleepStats(nightsBetween(sleep, a, b)) };
  });
  const now = cols[n - 1]!.s, was = cols[n - 2]!.s, least = MIN_NIGHTS[by];
  const known = cols.flatMap((c) => (c.s ? [c.s.avgMinutes] : []));
  const top = Math.ceil(Math.max(480, ...known) / 120) * 120;
  const enough = !!now && !!was && now.nights >= least && was.nights >= least;
  const row = (label: string, f: (s: SleepStats) => string, d?: (a: SleepStats, b: SleepStats) => string) => (
    <tr><th scope="row">{label}</th><td>{now ? f(now) : '–'}</td><td>{was ? f(was) : '–'}</td><td>{enough && d ? d(now, was) : ''}</td></tr>
  );
  const shift = (x: number, more: string, less: string) => (Math.abs(x) < 5 ? 'about the same' : `${duration(x)} ${x > 0 ? more : less}`);
  return (
    <section class="chart-block compare">
      <div class="block-head"><h2>{by === 'week' ? 'Week by week' : 'Month by month'}</h2>
        <Segmented label="Compare by" value={by} onChange={setBy} options={[{ value: 'week', label: 'Weeks' }, { value: 'month', label: 'Months' }]} /></div>
      <div class="pair">
        <div>
          <p class="sub">Average sleep a night. The lighter column is still running.</p>
          <Columns label={`Average sleep for the last ${n} ${by}s`} tone="sleep" max={top} ticks={Array.from({ length: top / 120 + 1 }, (_, i) => [i * 120, `${i * 2}h`])}
            data={cols.map((c, i) => ({
              key: c.a, value: c.s?.avgMinutes ?? null, open: i === n - 1, label: by === 'week' ? shortDate(c.a) : fmtDate(c.a, { month: 'short' }),
              tip: <><strong>{c.s ? duration(c.s.avgMinutes) : 'No nights'}</strong><span>{by === 'week' ? spanLabel(c.a, c.b) : fmtDate(c.a, { month: 'long', year: 'numeric' })}</span>{c.s && <span>{plural(c.s.nights, 'night')}</span>}</>,
            }))} />
        </div>
        <div class="table-wrap">
          <table class="compare-table">
            <thead><tr><td /><th scope="col">This {by}</th><th scope="col">Last {by}</th><th scope="col">Change</th></tr></thead>
            <tbody>
              {row('Average sleep', (s) => duration(s.avgMinutes), (a, b) => shift(a.avgMinutes - b.avgMinutes, 'more', 'less'))}
              {row('Usual bedtime', (s) => clock(s.bed, style), (a, b) => shift(a.bed - b.bed, 'later', 'earlier'))}
              {row('Usual wake-up', (s) => clock(s.wake, style), (a, b) => shift(a.wake - b.wake, 'later', 'earlier'))}
              {row('Bedtime varies by', (s) => (s.nights > 1 ? duration(s.bedSpread) : '–'), (a, b) => shift(a.bedSpread - b.bedSpread, 'more', 'less'))}
              {row('Quality, out of 5', (s) => (s.quality === null ? '–' : s.quality.toFixed(1)))}
              {row('Nights recorded', (s) => String(s.nights))}
            </tbody>
          </table>
          {!enough && <p class="sub">Changes appear once both {by}s have at least {least} nights.</p>}
        </div>
      </div>
    </section>
  );
}

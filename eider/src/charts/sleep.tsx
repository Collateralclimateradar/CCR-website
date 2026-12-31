import { addDays, dayName, daysBetween, fmtDate, shortDate, weekday } from '../domain/dates';
import { median, QUALITY, qualityLabel, rolling, spread } from '../domain/sleep';
import { clock, clockShort, duration } from '../domain/time';
import type { ISODate, SleepRecord } from '../domain/types';
import { Chart, M } from './Chart';

interface Props { nights: SleepRecord[]; from: ISODate; to: ISODate; style: 12 | 24; onPick?: (d: ISODate) => void }

const slots = (p: Props) => daysBetween(p.from, p.to) + 1;
const step = (p: Props, w: number) => (w - M.left - M.right) / slots(p);
const xOf = (p: Props, d: ISODate, w: number) => M.left + step(p, w) * (daysBetween(p.from, d) + 0.5);
const wide = (d: ISODate) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' });

function DateAxis({ p, w, h }: { p: Props; w: number; h: number }) {
  const n = slots(p);
  const every = n <= 8 ? 1 : Math.ceil(n / Math.max(2, Math.floor((w - M.left) / 78)));
  const ticks: ISODate[] = [];
  for (let i = n <= 8 ? 0 : Math.floor(every / 2); i < n; i += every) ticks.push(addDays(p.from, i));
  return <g class="axis">{ticks.map((d) => (
    <text key={d} x={xOf(p, d, w)} y={h - 6} text-anchor="middle">{n <= 8 ? dayName(weekday(d), w < 420 ? 'narrow' : 'short') : shortDate(d)}</text>
  ))}</g>;
}
function Grid({ ys, w, label }: { ys: [number, string][]; w: number; label?: boolean }) {
  return <g class="axis">{ys.map(([y, t]) => (
    <g key={t}><line x1={M.left} x2={w - M.right} y1={y} y2={y} />{label !== false && <text x={M.left - 8} y={y + 4} text-anchor="end">{t}</text>}</g>
  ))}</g>;
}
const nightTip = (r: SleepRecord, style: 12 | 24, lead: string) => (
  <><strong>{lead}</strong><span>{clock(r.bed, style)} to {clock(r.wake, style)}</span><span>{wide(r.date)}{r.quality ? `, ${qualityLabel(r.quality).toLowerCase()}` : ''}</span></>
);
const chart = (p: Props) => ({
  count: p.nights.length,
  x: (i: number, w: number) => xOf(p, p.nights[i]!.date, w),
  onPick: p.onPick && ((i: number) => p.onPick!(p.nights[i]!.date)),
});

/** Every night as a bar hung from its bedtime down to its wake-up. */
export function NightsChart(p: Props & { height?: number }) {
  const h = p.height ?? 320;
  const lo = Math.floor((Math.min(...p.nights.map((r) => r.bed)) - 20) / 60) * 60;
  const hi = Math.ceil((Math.max(...p.nights.map((r) => r.wake)) + 20) / 60) * 60;
  const y = (m: number) => M.top + ((m - lo) / (hi - lo)) * (h - M.top - M.bottom);
  const gap = (hi - lo) / 60 > 12 ? 180 : 120;
  const hours: [number, string][] = [];
  for (let m = Math.ceil(lo / gap) * gap; m <= hi; m += gap) hours.push([y(m), clockShort(m, p.style)]);
  const bed = median(p.nights.map((r) => r.bed)), wake = median(p.nights.map((r) => r.wake));
  return (
    <Chart label={`Bedtime and wake-up for ${p.nights.length} nights. Usually ${clock(bed, p.style)} to ${clock(wake, p.style)}`} height={h} {...chart(p)} tip={(i) => nightTip(p.nights[i]!, p.style, duration(p.nights[i]!.minutes))}>
      {(w, active) => {
        const bw = Math.max(1.5, Math.min(18, step(p, w) - 2));
        return <>
          <Grid ys={hours} w={w} />
          {p.nights.map((r, i) => (
            <rect key={r.date} class={`mark-night${active === i ? ' on' : ''}`} x={xOf(p, r.date, w) - bw / 2} width={bw} y={y(r.bed)} height={Math.max(2, y(r.wake) - y(r.bed))} rx={Math.min(6, bw / 2)} />
          ))}
          {p.nights.length > 2 && [bed, wake].map((m, i) => <line key={i} class="ref" x1={M.left} x2={w - M.right} y1={y(m)} y2={y(m)} />)}
          <DateAxis p={p} w={w} h={h} />
        </>;
      }}
    </Chart>
  );
}

export function DurationChart(p: Props & { goal: number }) {
  const h = 230;
  const top = Math.ceil(Math.max(p.goal + 60, ...p.nights.map((r) => r.minutes)) / 120) * 120;
  const y = (m: number) => h - M.bottom - (m / top) * (h - M.top - M.bottom);
  const ys: [number, string][] = [];
  for (let m = 0; m <= top; m += 120) ys.push([y(m), `${m / 60}h`]);
  const avg = rolling(p.nights, (r) => r.minutes);
  return (
    <Chart label={`Sleep duration for ${p.nights.length} nights`} height={h} {...chart(p)} tip={(i) => nightTip(p.nights[i]!, p.style, duration(p.nights[i]!.minutes))}>
      {(w, active) => {
        const bw = Math.max(1.5, Math.min(24, step(p, w) - 2)), r = Math.min(4, bw / 2);
        return <>
          <Grid ys={ys} w={w} />
          {p.nights.map((n, i) => {
            const x = xOf(p, n.date, w) - bw / 2, t = y(n.minutes), b = y(0);
            return <path key={n.date} class={`mark-sleep${active === i ? ' on' : ''}${slots(p) > 14 ? ' soft' : ''}`} d={`M${x} ${b}V${t + r}Q${x} ${t} ${x + r} ${t}H${x + bw - r}Q${x + bw} ${t} ${x + bw} ${t + r}V${b}Z`} />;
          })}
          <line class="ref" x1={M.left} x2={w - M.right} y1={y(p.goal)} y2={y(p.goal)} />
          {slots(p) > 14 && <Line pts={p.nights.map((n, i) => (avg[i] === null ? null : [xOf(p, n.date, w), y(avg[i]!)]))} />}
          <DateAxis p={p} w={w} h={h} />
        </>;
      }}
    </Chart>
  );
}

/** A 2px line that breaks where there is no value. */
function Line({ pts }: { pts: ([number, number] | null)[] }) {
  let d = '', pen = false;
  for (const p of pts) { if (p) { d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`; pen = true; } else pen = false; }
  return <path class="mark-line" d={d} />;
}

/** One clock time per night, with a band showing how far it usually strays. */
export function TimingChart(p: Props & { which: 'bed' | 'wake'; domain: number }) {
  const h = 210;
  const v = p.nights.map((r) => r[p.which]);
  const mid = median(v), s = spread(v);
  const span = Math.max(p.domain, 90);
  const y = (m: number) => M.top + ((m - mid + span) / (2 * span)) * (h - M.top - M.bottom);
  const gap = span > 240 ? 120 : span > 100 ? 60 : 30;
  const ys: [number, string][] = [];
  for (let m = Math.ceil((mid - span) / gap) * gap; m <= mid + span; m += gap) ys.push([y(m), clockShort(m, p.style)]);
  const name = p.which === 'bed' ? 'Bedtime' : 'Wake-up time';
  return (
    <Chart label={`${name} for ${v.length} nights, usually ${clock(mid, p.style)}, ${Math.round(s)} minutes away on average`} height={h} {...chart(p)}
      tip={(i) => {
        const d = Math.round(v[i]! - mid);
        return <><strong>{clock(v[i]!, p.style)}</strong><span>{d === 0 ? 'your usual' : `${duration(d)} ${d < 0 ? 'earlier' : 'later'} than usual`}</span><span>{wide(p.nights[i]!.date)}</span></>;
      }}>
      {(w, active) => {
        const r = Math.max(2, Math.min(4.5, step(p, w) * 0.45));
        return <>
          <rect class="band" x={M.left} width={Math.max(0, w - M.left - M.right)} y={y(mid - s)} height={y(mid + s) - y(mid - s)} />
          <Grid ys={ys} w={w} />
          <line class="ref" x1={M.left} x2={w - M.right} y1={y(mid)} y2={y(mid)} />
          {v.map((m, i) => <circle key={p.nights[i]!.date} class={`mark-dot${active === i ? ' on' : ''}`} cx={xOf(p, p.nights[i]!.date, w)} cy={y(m)} r={active === i ? r + 1.5 : r} />)}
          <DateAxis p={p} w={w} h={h} />
        </>;
      }}
    </Chart>
  );
}

export function QualityChart(p: Props) {
  const h = 210;
  const q = { ...p, nights: p.nights.filter((r) => r.quality !== null) };
  const left = 70;
  const y = (v: number) => M.top + 8 + ((5 - v) / 4) * (h - M.top - M.bottom - 20);
  const avg = rolling(q.nights, (r) => r.quality);
  const x = (d: ISODate, w: number) => left + ((w - left - M.right) / slots(p)) * (daysBetween(p.from, d) + 0.5);
  return (
    <Chart label={`Sleep quality ratings for ${q.nights.length} nights`} height={h} {...chart(q)} x={(i, w) => x(q.nights[i]!.date, w)}
      tip={(i) => nightTip({ ...q.nights[i]!, quality: null }, p.style, qualityLabel(q.nights[i]!.quality))}>
      {(w, active) => {
        const r = Math.max(2, Math.min(4.5, step(p, w) * 0.45));
        return <>
          <g class="axis">{QUALITY.map((t, i) => <g key={t}><line x1={left} x2={w - M.right} y1={y(i + 1)} y2={y(i + 1)} /><text x={left - 8} y={y(i + 1) + 4} text-anchor="end">{t}</text></g>)}</g>
          <Line pts={q.nights.map((n, i) => (avg[i] === null ? null : [x(n.date, w), y(avg[i]!)]))} />
          {q.nights.map((n, i) => <circle key={n.date} class={`mark-dot${active === i ? ' on' : ''}`} cx={x(n.date, w)} cy={y(n.quality!)} r={active === i ? r + 1.5 : r} />)}
          <g class="axis">{[0, Math.floor((slots(p) - 1) / 2), slots(p) - 1].map((n, i) => (
            <text key={i} x={x(addDays(p.from, n), w)} y={h - 6} text-anchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}>{shortDate(addDays(p.from, n))}</text>
          ))}</g>
        </>;
      }}
    </Chart>
  );
}

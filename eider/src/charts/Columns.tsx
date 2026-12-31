import type { ComponentChildren } from 'preact';
import { Chart, M } from './Chart';

export interface Column { key: string; label: string; value: number | null; /** Still running, drawn lighter. */ open?: boolean; tip: ComponentChildren }

/** Plain columns from zero, for rates and averages. */
export function Columns({ label, data, max, ticks, tone, height = 200, labelGap = 50 }: {
  label: string; data: Column[]; max: number; ticks: [number, string][]; tone: 'habit' | 'sleep'; height?: number; labelGap?: number;
}) {
  const h = height;
  const y = (v: number) => h - M.bottom - (v / max) * (h - M.top - M.bottom);
  const x = (i: number, w: number) => M.left + ((w - M.left - M.right) / data.length) * (i + 0.5);
  return (
    <Chart label={label} height={h} count={data.length} x={x} tip={(i) => data[i]!.tip}>
      {(w, active) => {
        const slot = (w - M.left - M.right) / data.length;
        const bw = Math.max(3, Math.min(24, slot - 4));
        const every = Math.max(1, Math.ceil(labelGap / slot));
        return <>
          <g class="axis">{ticks.map(([v, t]) => <g key={t}><line x1={M.left} x2={w - M.right} y1={y(v)} y2={y(v)} /><text x={M.left - 8} y={y(v) + 4} text-anchor="end">{t}</text></g>)}</g>
          {data.map((d, i) => {
            if (!d.value) return null;
            const l = x(i, w) - bw / 2, t = y(Math.min(max, d.value)), b = y(0), r = Math.min(4, bw / 2, (b - t) / 2);
            return <path key={d.key} class={`mark-${tone}${active === i ? ' on' : ''}${d.open ? ' open' : ''}`} d={`M${l} ${b}V${t + r}Q${l} ${t} ${l + r} ${t}H${l + bw - r}Q${l + bw} ${t} ${l + bw} ${t + r}V${b}Z`} />;
          })}
          <g class="axis">{data.map((d, i) => ((data.length - 1 - i) % every ? null : <text key={d.key} x={x(i, w)} y={h - 6} text-anchor={i === data.length - 1 && slot < 40 ? 'end' : 'middle'} dx={i === data.length - 1 && slot < 40 ? slot / 2 : 0}>{d.label}</text>))}</g>
        </>;
      }}
    </Chart>
  );
}

import { useMemo, useState } from 'preact/hooks';
import { addDays, dayName, daysBetween, fmtDate, longDate, range, weekStartOf } from '../domain/dates';
import { dayTally, rateOf, startOf } from '../domain/habits';
import type { Entry, Habit, ISODate } from '../domain/types';
import { useWidth } from './Chart';

/** The days so far, sewn together. Each patch deepens with the share of that day's habits kept. */
export function Quilt({ habits, entries, today, weekStart, maxWeeks = 52 }: {
  habits: Habit[]; entries: ReadonlyMap<string, Entry>; today: ISODate; weekStart: number; maxWeeks?: number;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [at, setAt] = useState<ISODate | null>(null);
  // Show as far back as the first habit, with patches as large as that allows.
  const first = habits.map(startOf).sort()[0] ?? today;
  const wanted = Math.min(maxWeeks, Math.max(14, Math.ceil(daysBetween(first, today) / 7) + 2));
  const cell = Math.max(17, Math.min(36, Math.floor((w - 34) / wanted) - 3));
  const weeks = Math.max(1, Math.min(wanted, Math.floor((w - 34) / (cell + 3))));
  const start = addDays(weekStartOf(today, weekStart), -7 * (weeks - 1));
  const days = useMemo(() => range(start, today).map((d) => ({ d, t: dayTally(habits, d, entries) })), [start, today, habits, entries]);
  const picked = days.find((x) => x.d === at);
  const say = (x: (typeof days)[number]) => `${longDate(x.d)}: ${x.t.expected ? `${x.t.kept} of ${x.t.expected} kept` : 'nothing planned'}`;
  const months = Array.from({ length: weeks }, (_, i) => addDays(start, i * 7)).map((d, i, all) =>
    (i === 0 ? weeks < 3 || all[Math.min(2, weeks - 1)]!.slice(0, 7) === d.slice(0, 7) : all[i - 1]!.slice(0, 7) !== d.slice(0, 7)) ? fmtDate(d, { month: 'short' }) : '');
  return (
    <div class="quilt-wrap" ref={ref}>
      {w > 0 && (
        <div class="quilt" style={{ '--cell': `${cell}px`, '--weeks': weeks }} onPointerLeave={() => setAt(null)} role="img"
          aria-label={`The last ${weeks} weeks. ${days.filter((x) => x.t.kept > 0).length} days had at least one habit kept.`}>
          <span />{months.map((m, i) => <span key={i} class="quilt-month">{m}</span>)}
          {Array.from({ length: 7 }, (_, row) => (
            <>
              <span class="quilt-day">{row % 2 === 0 ? dayName((weekStart + row) % 7, 'short') : ''}</span>
              {Array.from({ length: weeks }, (_, col) => {
                const x = days[col * 7 + row];
                if (!x) return <i key={col} class="q none" />;
                const r = rateOf(x.t);
                const lvl = r === null ? 'rest' : r === 0 ? 0 : r < 0.4 ? 1 : r < 0.7 ? 2 : r < 1 ? 3 : 4;
                return <i key={x.d} class={`q q-${lvl}${at === x.d ? ' on' : ''}`} onPointerEnter={() => setAt(x.d)} onPointerDown={() => setAt(x.d)} />;
              })}
            </>
          ))}
        </div>
      )}
      <p class="quilt-note">
        {picked ? say(picked) : <span class="quilt-key">Less<i class="q q-0" /><i class="q q-1" /><i class="q q-2" /><i class="q q-3" /><i class="q q-4" />All kept<i class="q q-rest" />Nothing planned</span>}
      </p>
    </div>
  );
}

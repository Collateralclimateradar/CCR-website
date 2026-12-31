import { useRef } from 'preact/hooks';
import { clock, clockShort, duration } from '../domain/time';

const FROM = -360, SPAN = 1200; // 18:00 to 14:00
const at = (m: number) => ((m - FROM) / SPAN) * 100;
export const fitsTrack = (bed: number, wake: number) => bed >= FROM && wake <= FROM + SPAN;

/**
 * One night on a line from early evening to midday. With `onChange` the ends can be
 * dragged or moved with the arrow keys; without it, it is a picture of the night.
 */
export function NightTrack({ bed, wake, usual, style, onChange }: {
  bed: number; wake: number; usual?: { bed: number; wake: number }; style: 12 | 24;
  onChange?: (bed: number, wake: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const grab = useRef<{ end: 'bed' | 'wake' | 'both'; x: number; bed: number; wake: number } | null>(null);
  if (!fitsTrack(bed, wake)) return null;

  const move = (end: 'bed' | 'wake' | 'both', b: number, w: number) => {
    const five = (n: number) => Math.round(n / 5) * 5;
    b = five(b); w = five(w);
    if (end === 'bed') b = Math.max(FROM, Math.min(w - 30, b));
    if (end === 'wake') w = Math.min(FROM + SPAN, Math.max(b + 30, w));
    if (b < FROM || w > FROM + SPAN || w < 0) return;
    onChange!(b, w);
  };
  const down = (end: 'bed' | 'wake' | 'both') => (e: PointerEvent) => {
    e.stopPropagation();
    grab.current = { end, x: e.clientX, bed, wake };
    ref.current!.setPointerCapture(e.pointerId);
  };
  const drag = (e: PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const d = ((e.clientX - g.x) / ref.current!.clientWidth) * SPAN;
    move(g.end, g.end === 'wake' ? g.bed : g.bed + d, g.end === 'bed' ? g.wake : g.wake + d);
  };
  const key = (end: 'bed' | 'wake') => (e: KeyboardEvent) => {
    const d = ({ ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageUp: 30, PageDown: -30 } as Record<string, number>)[e.key];
    if (!d) return;
    e.preventDefault();
    move(end, end === 'bed' ? bed + d : bed, end === 'wake' ? wake + d : wake);
  };
  const handle = (end: 'bed' | 'wake') => (
    <span
      class="track-handle" role="slider" tabIndex={0} aria-label={end === 'bed' ? 'Bedtime' : 'Wake-up'}
      aria-valuemin={FROM} aria-valuemax={FROM + SPAN} aria-valuenow={end === 'bed' ? bed : wake} aria-valuetext={clock(end === 'bed' ? bed : wake, style)}
      style={{ insetInlineStart: end === 'bed' ? 0 : '100%' }} onPointerDown={down(end)} onKeyDown={key(end)}
    />
  );
  return (
    <div
      class={`track${onChange ? ' track-live' : ''}`} ref={ref} onPointerMove={onChange && drag}
      onPointerUp={() => { grab.current = null; }} onPointerCancel={() => { grab.current = null; }}
      {...(onChange ? {} : { role: 'img', 'aria-label': `Asleep from ${clock(bed, style)} to ${clock(wake, style)}, ${duration(wake - bed)}` })}
    >
      <div class="track-line">
        {usual && fitsTrack(usual.bed, usual.wake) && (
          <span class="track-usual" style={{ insetInlineStart: `${at(usual.bed)}%`, width: `${at(usual.wake) - at(usual.bed)}%` }} />
        )}
        <span class="track-night" style={{ insetInlineStart: `${at(bed)}%`, width: `${at(wake) - at(bed)}%` }} onPointerDown={onChange && down('both')}>
          {onChange && <>{handle('bed')}{handle('wake')}</>}
        </span>
      </div>
      <div class="track-hours" aria-hidden="true">
        {[-240, 0, 240, 480, 720].map((m) => <span key={m} style={{ insetInlineStart: `${at(m)}%` }}>{clockShort(m, style)}</span>)}
      </div>
    </div>
  );
}

import { COLORS } from '../domain/defaults';
import type { DayStatus } from '../domain/habits';
import { HabitIcon } from './icons';

/**
 * The patch is the page's one recurring shape: a habit's token, a day in a history,
 * and a square of the quilt. A kept one is filled and stitched round the edge.
 */
export function Patch({ color, icon, status, fill = 0, size = 'm' }: {
  color: string; icon?: string; status: DayStatus; fill?: number; size?: 's' | 'm' | 'l';
}) {
  return (
    <span class={`patch patch-${size} is-${status}`} style={{ '--c': COLORS[color] ?? COLORS.stone, '--fill': `${Math.round(Math.min(1, fill) * 100)}%` }}>
      {icon && <HabitIcon name={icon} size={size === 'l' ? 28 : 21} />}
    </span>
  );
}

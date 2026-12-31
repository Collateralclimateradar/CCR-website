/** Clock and duration formatting. Clock values are minutes and may be negative (the evening before). */
export const wrap = (m: number) => ((Math.round(m) % 1440) + 1440) % 1440;

export function clock(m: number, style: 12 | 24): string {
  const w = wrap(m);
  const h = Math.floor(w / 60);
  const mm = String(w % 60).padStart(2, '0');
  if (style === 24) return `${String(h).padStart(2, '0')}:${mm}`;
  return `${h % 12 || 12}:${mm} ${h < 12 ? 'am' : 'pm'}`;
}
export function clockShort(m: number, style: 12 | 24): string {
  const w = wrap(m);
  if (style === 24 || w % 60) return clock(m, style);
  return `${Math.floor(w / 60) % 12 || 12} ${w < 720 ? 'am' : 'pm'}`;
}
export function duration(minutes: number): string {
  const m = Math.round(Math.abs(minutes));
  const h = Math.floor(m / 60);
  if (!h) return `${m}m`;
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
}
export const toHM = (m: number) => clock(m, 24);
export function parseHM(s: string): number | null {
  const x = /^(\d\d):(\d\d)$/.exec(s);
  if (!x || +x[1]! > 23 || +x[2]! > 59) return null;
  return +x[1]! * 60 + +x[2]!;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

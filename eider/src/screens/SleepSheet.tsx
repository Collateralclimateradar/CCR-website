import { useId, useState } from 'preact/hooks';
import { nowMinutes, store, useJournal } from '../data/context';
import { addDays, relativeDay } from '../domain/dates';
import { LIMITS } from '../domain/backup';
import { checkNight, QUALITY, usualTimes } from '../domain/sleep';
import { clock, duration, parseHM, toHM } from '../domain/time';
import type { ISODate } from '../domain/types';
import { Field, Sheet, toast } from '../ui/controls';
import { NightTrack } from '../ui/NightTrack';

export function QualityPicker({ value, onChange, label = 'How was it?' }: { value: number | null; onChange: (q: number | null) => void; label?: string }) {
  const name = useId();
  return (
    <fieldset class="quality">
      <legend>{label}</legend>
      <div>
        {QUALITY.map((q, i) => (
          <label key={q}>
            <input type="radio" name={name} checked={value === i + 1} onChange={() => onChange(i + 1)} />
            <span>{q}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SleepSheet({ date: initial, onClose }: { date: ISODate; onClose: () => void }) {
  const j = useJournal();
  const { today, sleep, settings } = j;
  const [date, setDate] = useState(initial);
  const load = (d: ISODate) => {
    const r = sleep.get(d);
    const u = usualTimes(sleep, d, { bed: settings.usualBed, wake: settings.usualWake });
    return { bed: toHM(r?.bed ?? u.bed), wake: toHM(r?.wake ?? u.wake), quality: r?.quality ?? null, note: r?.note ?? '' };
  };
  const [f, set] = useState(() => load(initial));
  const [tried, setTried] = useState(false);
  const existing = sleep.get(date);
  const night = checkNight(date, parseHM(f.bed), parseHM(f.wake), sleep, { today, minutes: nowMinutes() });
  const usual = usualTimes(sleep, date, { bed: settings.usualBed, wake: settings.usualWake });
  const change = (d: ISODate) => { if (d) { setDate(d); set(load(d)); setTried(false); } };

  const save = (e: Event) => {
    e.preventDefault();
    setTried(true);
    if (night.error) return;
    const undo = store.putSleep({ date, bed: night.bed, wake: night.wake, minutes: night.minutes, quality: f.quality, note: f.note.trim() });
    toast(existing ? 'Night updated' : `${duration(night.minutes)} recorded`, undo);
    onClose();
  };
  const both = parseHM(f.bed) !== null && parseHM(f.wake) !== null && f.bed !== f.wake;
  return (
    <Sheet title={existing ? 'Edit night' : 'Record a night'} onClose={onClose} guard>
      <form onSubmit={save} noValidate>
        <Field label="Morning you woke up" hint={relativeDay(date, today)}>
          <input type="date" value={date} max={today} min={addDays(today, -3650)} onChange={(e) => change(e.currentTarget.value)} />
        </Field>
        <p class="big-duration">{both ? duration(night.minutes) : '–'}</p>
        {both && (
          <NightTrack bed={night.bed} wake={night.wake} style={settings.clock}
            onChange={(b, w) => set({ ...f, bed: toHM(b), wake: toHM(w) })} />
        )}
        <div class="two">
          <Field label="Bedtime"><input type="time" value={f.bed} onInput={(e) => set({ ...f, bed: e.currentTarget.value })} /></Field>
          <Field label="Woke up"><input type="time" value={f.wake} onInput={(e) => set({ ...f, wake: e.currentTarget.value })} /></Field>
        </div>
        {!existing && <p class="hint">Filled in with {usual.recent ? 'your recent usual times' : 'the times you gave at setup'}. Change them to match the night.</p>}
        <QualityPicker value={f.quality} onChange={(quality) => set({ ...f, quality })} />
        <Field label="Note">
          <textarea rows={2} maxLength={LIMITS.note} value={f.note} placeholder="Anything worth remembering" onInput={(e) => set({ ...f, note: e.currentTarget.value })} />
        </Field>
        {night.error && (tried || both) && <p class="error" role="alert">{night.error}</p>}
        {night.warning && <p class="warning" role="status">{night.warning}</p>}
        <div class="actions">
          {existing && (
            <button type="button" class="btn btn-quiet-danger" onClick={() => { toast('Night deleted', store.deleteSleep(date)); onClose(); }}>Delete night</button>
          )}
          <button type="submit" class="btn btn-primary">{existing ? 'Save changes' : 'Save night'}</button>
        </div>
      </form>
    </Sheet>
  );
}
export const timesLabel = (bed: number, wake: number, style: 12 | 24) => `${clock(bed, style)} to ${clock(wake, style)}`;

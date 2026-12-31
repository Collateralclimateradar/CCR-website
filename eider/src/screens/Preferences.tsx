import { useState } from 'preact/hooks';
import { store, useJournal } from '../data/context';
import { exampleJournal } from '../data/example';
import { emptyJournal } from '../data/store';
import { BackupError, fromBackup, habitsCSV, sleepCSV, toBackup } from '../domain/backup';
import { buildCalendar } from '../domain/calendar';
import { daysBetween } from '../domain/dates';
import { duration, parseHM, plural, toHM } from '../domain/time';
import type { Journal } from '../domain/types';
import { Confirm, Field, Segmented, Stepper, Switch, toast } from '../ui/controls';
import { saveFile } from '../ui/files';

export async function pickBackup(file: File): Promise<Journal | string> {
  if (file.size > 30_000_000) return 'This file is too large to be a backup from this page.';
  try { return fromBackup(await file.text()); } catch (e) { return e instanceof BackupError ? e.message : 'This file couldn’t be read.'; }
}

export function Preferences() {
  const j = useJournal();
  const { settings: s, today, mode, where, habits } = j;
  const [bedtime, setBedtime] = useState(true);
  const [incoming, setIncoming] = useState<Journal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [erase, setErase] = useState(false);

  const save = async (name: string, text: string, type: string) => {
    const ok = await saveFile(name, text, type);
    if (!ok) toast('The file wasn’t saved. Try again.');
    return ok;
  };
  const backup = async () => {
    if (await save(`habits-and-sleep-backup-${today}.json`, toBackup(j), 'application/json')) store.setSettings({ lastBackup: today });
  };
  const timed = habits.filter((h) => h.reminder && !h.archivedOn);
  const cal = buildCalendar(j, today, { bedtime });
  const example = mode === 'example';
  const time = (k: 'usualBed' | 'usualWake') => (e: { currentTarget: HTMLInputElement }) => {
    const m = parseHM(e.currentTarget.value);
    if (m !== null) store.setSettings({ [k]: m });
  };
  const ago = s.lastBackup ? daysBetween(s.lastBackup, today) : null;

  return (
    <div class="page prefs">
      <header class="page-head"><h1>Preferences</h1></header>
      <section><h2>Sleep</h2>
        <div class="pref"><span>Nightly goal</span><Stepper label="Nightly goal" value={s.sleepGoal} min={300} max={660} step={15} format={duration} onChange={(sleepGoal) => store.setSettings({ sleepGoal })} /></div>
        <div class="two narrow">
          <Field label="Usual bedtime"><input type="time" value={toHM(s.usualBed)} onChange={time('usualBed')} /></Field>
          <Field label="Usual wake-up"><input type="time" value={toHM(s.usualWake)} onChange={time('usualWake')} /></Field>
        </div>
        <p class="hint">Used to fill in new nights until there are three recent ones to go by.</p>
      </section>

      <section><h2>Habits</h2>
        <Switch label="Forgiving runs" hint="One miss in any seven days doesn’t end a run. It isn’t counted as kept." checked={s.forgiving} onChange={(forgiving) => store.setSettings({ forgiving })} />
      </section>

      <section><h2>Reminders</h2>
        <p class="prose">A web page can’t reliably wake your phone or iPad, but your calendar can. This makes a calendar file with a repeating alert for each habit that has a reminder time. Open it and choose Add All.</p>
        <Switch label="Include a wind-down alert" hint="Half an hour before the bedtime your goal suggests" checked={bedtime} onChange={setBedtime} />
        <p class="hint">{timed.length ? `Habits with a reminder: ${timed.map((h) => h.name).join(', ')}.` : 'No habit has a reminder time yet. Set one when editing a habit.'} If you change times later, delete the old events and add a new file.</p>
        <button type="button" class="btn" disabled={!cal.events} onClick={() => save('habit-reminders.ics', cal.text, 'text/calendar')}>Get calendar file{cal.events > 0 && ` (${plural(cal.events, 'alert')})`}</button>
      </section>

      <section><h2>Display</h2>
        <div class="pref"><span>Appearance</span><Segmented label="Appearance" value={s.theme} onChange={(theme) => store.setSettings({ theme })} options={[{ value: 'auto', label: 'Automatic' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} /></div>
        <div class="pref"><span>Clock</span><Segmented label="Clock" value={s.clock} onChange={(clock) => store.setSettings({ clock })} options={[{ value: 12, label: '12-hour' }, { value: 24, label: '24-hour' }]} /></div>
        <div class="pref"><span>Week starts on</span><Segmented label="Week starts on" value={s.weekStart} onChange={(weekStart) => store.setSettings({ weekStart, focus: null, reviewSeen: null })} options={[{ value: 6, label: 'Saturday' }, { value: 0, label: 'Sunday' }, { value: 1, label: 'Monday' }]} /></div>
      </section>

      <section><h2>Your data</h2>
        <p class="prose">{where === 'account'
          ? 'Your journal is kept in this page’s storage on claude.ai, in an area only you can open. It’s the same on every device where you’re signed in. If you delete the page, your journal goes with it, so save a backup now and then.'
          : 'Your journal is kept in this browser, on this device only. Clearing the browser’s data removes it, so save a backup now and then.'}</p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary" onClick={backup} disabled={example}>Save a backup</button>
          <label class={`btn file${example ? ' off' : ''}`}>Restore a backup
            <input type="file" accept=".json,application/json" disabled={example} onChange={async (e) => {
              const el = e.currentTarget, f = el.files?.[0];
              if (!f) return;
              const r = await pickBackup(f);
              el.value = '';
              if (typeof r === 'string') { setError(r); setIncoming(null); } else { setError(null); setIncoming(r); }
            }} /></label>
        </div>
        <p class="hint">{example ? 'Close the example to back up or restore your own journal.' : ago === null ? 'No backup saved yet.' : ago === 0 ? 'Last backup today.' : `Last backup ${plural(ago, 'day')} ago.`}</p>
        {error && <p class="error" role="alert">{error}</p>}
        <div class="btn-row">
          <button type="button" class="btn" onClick={() => save(`sleep-${today}.csv`, sleepCSV(j), 'text/csv')}>Export sleep as CSV</button>
          <button type="button" class="btn" onClick={() => save(`habits-${today}.csv`, habitsCSV(j), 'text/csv')}>Export habits as CSV</button>
        </div>
        <div class="btn-row">
          {!example && <button type="button" class="btn" onClick={() => { store.showExample(exampleJournal(today)); location.hash = '#today'; }}>See the example journal</button>}
          {!example && <button type="button" class="btn btn-quiet-danger" onClick={() => setErase(true)}>Erase everything</button>}
        </div>
      </section>
      <p class="fine">This is a journal, not a medical device. Icons by Lucide (ISC). Wix Madefor type (OFL).</p>

      {incoming && (
        <Confirm title="Replace your journal?" action="Replace"
          body={`The backup has ${plural(incoming.habits.length, 'habit')}, ${plural(incoming.entries.size, 'entry', 'entries')} and ${plural(incoming.sleep.size, 'night')}. It will replace the ${plural(habits.length, 'habit')}, ${plural(j.entries.size, 'entry', 'entries')} and ${plural(j.sleep.size, 'night')} here now.`}
          onClose={() => setIncoming(null)} onConfirm={async () => { toast((await store.replaceAll(incoming)) ? 'Backup restored' : 'The backup couldn’t be fully saved. Try again.'); }} />
      )}
      {erase && (
        <Confirm title="Erase everything?" action="Erase everything" body={`This deletes ${plural(habits.length, 'habit')}, ${plural(j.entries.size, 'entry', 'entries')} and ${plural(j.sleep.size, 'night')} for good. Save a backup first if you might want them.`}
          onClose={() => setErase(false)} onConfirm={async () => { if (await store.replaceAll(emptyJournal())) location.hash = '#today'; else toast('Not everything was erased. Try again.'); }} />
      )}
    </div>
  );
}

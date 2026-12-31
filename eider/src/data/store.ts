import { localToday } from '../domain/dates';
import { defaultSettings } from '../domain/defaults';
import { isDone, isSkipped, planOn, valueOn } from '../domain/habits';
import { entryKey, type Entry, type Habit, type ISODate, type Journal, type Settings, type SleepRecord } from '../domain/types';
import { Repo, type Change, type Storage } from './repo';

export interface State extends Journal {
  phase: 'loading' | 'ready';
  /** `saved` is kept. `example` and `memory` last until the page closes. */
  mode: 'saved' | 'example' | 'memory';
  where: 'device' | 'account';
  today: ISODate;
  saveFailed: boolean;
}

export const emptyJournal = (): Journal => ({ habits: [], entries: new Map(), sleep: new Map(), settings: defaultSettings() });

/**
 * The whole journal lives in memory and every change is written through to storage.
 * Each mutation returns a function that undoes it.
 */
export class Store {
  state: State;
  private listeners = new Set<() => void>();
  private repo: Storage | null = null;
  private pending: Change[] = [];
  private incoming: Journal | null = null;
  private flushing: Promise<void> | null = null;

  constructor(private now: () => Date = () => new Date()) {
    this.state = { ...emptyJournal(), phase: 'loading', mode: 'saved', where: 'device', today: localToday(now()), saveFailed: false };
  }

  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  private set(patch: Partial<State>) {
    this.state = { ...this.state, ...patch };
    for (const f of [...this.listeners]) f();
  }

  async start(open: () => Promise<Storage> = () => Repo.open()) {
    try {
      this.repo = await open();
      const j = await this.repo.load((next) => {
        if (this.state.mode === 'example') { this.own = next; return; }
        this.incoming = next;
        this.takeIncoming();
      });
      this.set({ ...j, phase: 'ready', mode: 'saved', where: this.repo.where });
    } catch (e) {
      console.error('Eider could not open its storage', e);
      this.repo = null;
      this.set({ phase: 'ready', mode: 'memory' });
    }
  }

  /** Show what another device saved, but never while our own changes are still on their way. */
  private takeIncoming() {
    if (!this.incoming || this.state.mode !== 'saved' || this.flushing || this.state.saveFailed) return;
    const next = this.incoming;
    this.incoming = null;
    this.set(next);
  }

  /** Call often: moves on to the new day when it has started, and picks up anything that had to wait. */
  tick = () => {
    this.takeIncoming();
    const today = localToday(this.now());
    if (today !== this.state.today) this.set({ today });
  };

  /** Resolves when everything so far has been written. */
  settled = async () => { await this.flushing; };

  /** One write at a time; changes made meanwhile go together in the next. */
  private write(changes: Change[]) {
    if (this.state.mode !== 'saved' || !this.repo) return;
    this.pending.push(...changes);
    this.incoming = null;
    this.flushing ??= this.flush(this.repo).finally(() => { this.flushing = null; });
  }
  private async flush(repo: Storage) {
    while (this.pending.length) {
      const batch = this.pending;
      this.pending = [];
      try { await repo.save(batch); } catch (e) {
        console.error('Eider could not save', e);
        this.set({ saveFailed: true });
      }
    }
  }
  /** Write the whole journal again, so nothing that failed is left out. */
  retrySave = async () => {
    await this.flushing;
    try { await this.repo!.replace(this.state); this.set({ saveFailed: false }); } catch (e) { console.error(e); this.set({ saveFailed: true }); }
  };

  private commit(patch: Partial<Journal>, changes: Change[]) {
    this.set(patch);
    this.write(changes);
  }

  // Entries

  setEntry(habitId: string, date: ISODate, value: number, skipped = false): () => void {
    const key = entryKey(habitId, date);
    const before = this.state.entries.get(key);
    const apply = (e: Entry | undefined) => {
      const entries = new Map(this.state.entries);
      if (e) entries.set(key, e); else entries.delete(key);
      this.commit({ entries }, [e ? { put: 'entries', value: e } : { drop: 'entries', key: [habitId, date] }]);
    };
    apply(value > 0 || skipped ? { habitId, date, value: Math.max(0, value), skipped } : undefined);
    return () => apply(before);
  }

  /** One tap: tick or untick, or add a step towards a counted goal. */
  tap(h: Habit, date: ISODate): () => void {
    const { entries } = this.state;
    if (h.measure === 'count' && (planOn(h, date)?.target ?? 1) > 1) return this.setEntry(h.id, date, valueOn(h, date, entries) + h.step);
    return this.setEntry(h.id, date, isDone(h, date, entries) ? 0 : planOn(h, date)?.target ?? 1);
  }
  toggleSkip(h: Habit, date: ISODate): () => void {
    const { entries } = this.state;
    return this.setEntry(h.id, date, valueOn(h, date, entries), !isSkipped(h, date, entries));
  }

  // Habits

  putHabits(...changed: Habit[]): () => void {
    const before = this.state.habits;
    const next = new Map(before.map((h) => [h.id, h]));
    for (const h of changed) next.set(h.id, h);
    const sort = (hs: Habit[]) => hs.sort((a, b) => a.order - b.order);
    this.commit({ habits: sort([...next.values()]) }, changed.map((value) => ({ put: 'habits', value })));
    return () => {
      const old = new Map(before.map((h) => [h.id, h]));
      const now = new Map(this.state.habits.map((h) => [h.id, h]));
      const changes: Change[] = [];
      for (const { id } of changed) {
        const h = old.get(id);
        if (h) { now.set(id, h); changes.push({ put: 'habits', value: h }); }
        else { now.delete(id); changes.push({ drop: 'habits', key: id }); }
      }
      this.commit({ habits: sort([...now.values()]) }, changes);
    };
  }
  deleteHabit(id: string) {
    const entries = new Map(this.state.entries);
    const changes: Change[] = [{ drop: 'habits', key: id }];
    for (const [k, e] of entries) if (e.habitId === id) { entries.delete(k); changes.push({ drop: 'entries', key: [id, e.date] }); }
    const settings = this.state.settings.focus?.habitId === id ? { ...this.state.settings, focus: null } : this.state.settings;
    changes.push({ put: 'settings', value: settings });
    this.commit({ habits: this.state.habits.filter((h) => h.id !== id), entries, settings }, changes);
  }
  nextOrder = () => Math.max(0, ...this.state.habits.map((h) => h.order)) + 1;

  // Sleep

  putSleep(r: SleepRecord): () => void {
    const before = this.state.sleep.get(r.date);
    this.commit({ sleep: new Map(this.state.sleep).set(r.date, r) }, [{ put: 'sleep', value: r }]);
    return () => (before ? void this.putSleep(before) : void this.deleteSleep(r.date));
  }
  deleteSleep(date: ISODate): () => void {
    const before = this.state.sleep.get(date);
    const sleep = new Map(this.state.sleep);
    sleep.delete(date);
    this.commit({ sleep }, [{ drop: 'sleep', key: date }]);
    return () => { if (before) this.putSleep(before); };
  }

  // Everything else

  setSettings(patch: Partial<Settings>) {
    const settings = { ...this.state.settings, ...patch };
    this.commit({ settings }, [{ put: 'settings', value: settings }]);
  }
  /** Restore a backup or start over. Resolves false if it could not all be saved. */
  async replaceAll(j: Journal): Promise<boolean> {
    let ok = true;
    if (this.state.mode === 'saved' && this.repo) {
      await this.flushing;
      try { await this.repo.replace(j); } catch (e) {
        console.error(e);
        if (this.repo.atomic) return false;
        ok = false;
      }
    }
    this.set({ habits: j.habits, entries: j.entries, sleep: j.sleep, settings: j.settings, saveFailed: !ok });
    return ok;
  }

  private own: Journal | null = null;
  /** The example is never written anywhere, so it can't mix with real records. */
  showExample(j: Journal) {
    const { habits, entries, sleep, settings } = this.state;
    this.own = { habits, entries, sleep, settings };
    this.set({ ...j, mode: 'example' });
  }
  leaveExample() { this.set({ ...(this.own ?? emptyJournal()), mode: this.repo ? 'saved' : 'memory' }); }
}

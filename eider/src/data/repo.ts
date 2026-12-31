import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { defaultSettings } from '../domain/defaults';
import { entryKey, type Entry, type Habit, type Journal, type Settings, type SleepRecord } from '../domain/types';

interface Schema extends DBSchema {
  habits: { key: string; value: Habit };
  entries: { key: [string, string]; value: Entry };
  sleep: { key: string; value: SleepRecord };
  meta: { key: string; value: Settings };
}

/** One change to the journal. Several can be saved together, all or nothing. */
export type Change =
  | { put: 'habits'; value: Habit }
  | { put: 'entries'; value: Entry }
  | { put: 'sleep'; value: SleepRecord }
  | { put: 'settings'; value: Settings }
  | { drop: 'habits'; key: string }
  | { drop: 'entries'; key: [string, string] }
  | { drop: 'sleep'; key: string };

export interface Storage {
  readonly where: 'device' | 'account';
  /** Whether `replace` either fully happens or leaves the old journal in place. */
  readonly atomic: boolean;
  /** `changed` is called when another tab or device has saved something. */
  load(changed: (j: Journal) => void): Promise<Journal>;
  save(changes: Change[]): Promise<void>;
  replace(j: Journal): Promise<void>;
}

/** The journal in this browser's IndexedDB. Used when the page is opened outside claude.ai. */
export class Repo implements Storage {
  readonly where = 'device' as const;
  readonly atomic = true;
  private channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('eider');
  private constructor(private db: IDBPDatabase<Schema>) {}

  static async open(name = 'eider'): Promise<Repo> {
    const db = await openDB<Schema>(name, 1, {
      upgrade(d) {
        d.createObjectStore('habits', { keyPath: 'id' });
        d.createObjectStore('entries', { keyPath: ['habitId', 'date'] });
        d.createObjectStore('sleep', { keyPath: 'date' });
        d.createObjectStore('meta');
      },
      blocking: (_a, _b, e) => (e.target as IDBDatabase).close(),
    });
    return new Repo(db);
  }

  async load(changed: (j: Journal) => void): Promise<Journal> {
    if (this.channel) this.channel.onmessage = async () => changed(await this.read());
    return this.read();
  }
  private async read(): Promise<Journal> {
    const tx = this.db.transaction(['habits', 'entries', 'sleep', 'meta']);
    const [habits, entries, sleep, settings] = await Promise.all([
      tx.objectStore('habits').getAll(), tx.objectStore('entries').getAll(),
      tx.objectStore('sleep').getAll(), tx.objectStore('meta').get('settings'),
    ]);
    return {
      habits: habits.sort((a, b) => a.order - b.order),
      entries: new Map(entries.map((e) => [entryKey(e.habitId, e.date), e])),
      sleep: new Map(sleep.map((r) => [r.date, r])),
      settings: { ...defaultSettings(), ...settings },
    };
  }

  async save(changes: Change[]): Promise<void> {
    const tx = this.db.transaction(['habits', 'entries', 'sleep', 'meta'], 'readwrite');
    const work: Promise<unknown>[] = changes.map((c) => {
      if ('put' in c) {
        if (c.put === 'settings') return tx.objectStore('meta').put(c.value, 'settings');
        if (c.put === 'habits') return tx.objectStore('habits').put(c.value);
        if (c.put === 'entries') return tx.objectStore('entries').put(c.value);
        return tx.objectStore('sleep').put(c.value);
      }
      if (c.drop === 'habits') return tx.objectStore('habits').delete(c.key);
      if (c.drop === 'entries') return tx.objectStore('entries').delete(c.key);
      return tx.objectStore('sleep').delete(c.key);
    });
    await Promise.all([...work, tx.done]);
    this.channel?.postMessage('changed');
  }

  /** Replace everything in a single transaction, so a failure leaves the old journal whole. */
  async replace(j: Journal): Promise<void> {
    const tx = this.db.transaction(['habits', 'entries', 'sleep', 'meta'], 'readwrite');
    const h = tx.objectStore('habits'), e = tx.objectStore('entries'), s = tx.objectStore('sleep');
    const work: Promise<unknown>[] = [h.clear(), e.clear(), s.clear(), tx.objectStore('meta').put(j.settings, 'settings')];
    for (const x of j.habits) work.push(h.put(x));
    for (const x of j.entries.values()) work.push(e.put(x));
    for (const x of j.sleep.values()) work.push(s.put(x));
    await Promise.all([...work, tx.done]);
    this.channel?.postMessage('changed');
  }

}

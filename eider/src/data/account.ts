import { defaultSettings } from '../domain/defaults';
import { entryKey, type Entry, type Habit, type Journal, type Settings, type SleepRecord } from '../domain/types';
import type { Change, Storage } from './repo';

/** The parts of the claude.ai page database that are used here. */
interface Snap { id: string; exists: boolean; data(): Record<string, unknown> | undefined }
interface QuerySnap { docs: Snap[]; metadata: { fromCache: boolean; hasPendingWrites: boolean } }
interface DocRef { set(d: object): Promise<void>; update(d: object): Promise<void>; delete(): Promise<void> }
interface Collection {
  doc(id: string): DocRef;
  onSnapshot(next: (s: QuerySnap) => void, error: (e: { code: string }) => void): () => void;
}
export interface Host { use(name: string): Promise<unknown> }

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The journal in the user's private area of the page's database, the same on every device.
 *   settings      one document
 *   habit-<id>    one per habit
 *   days-2026-12  that month's entries, "habit|date" → [value, skipped]
 *   sleep-2026-12 that month's nights, date → record
 * Months keep the number of documents small. Within one, only the changed keys are sent, so
 * two devices don't overwrite each other. A deleted key is stored as null.
 */
export class AccountRepo implements Storage {
  readonly where = 'account' as const;
  readonly atomic = false;
  private known = new Set<string>();
  private constructor(private col: Collection) {}

  static async open(host: Host): Promise<AccountRepo> {
    const [db, user] = await Promise.all([host.use('db'), host.use('user')]) as [{ collection(p: string): Collection } | null, { id(): Promise<string | null> } | null];
    const id = await user?.id();
    if (!db || !id) throw new Error('No private storage in this view');
    return new AccountRepo(db.collection(`data/users/${id}`));
  }

  /** Resolves with the first confirmed copy, then calls `changed` for every later one. */
  load(changed: (j: Journal) => void): Promise<Journal> {
    return new Promise((resolve, reject) => {
      let first = true;
      this.col.onSnapshot((s) => {
        if (s.metadata.fromCache || s.metadata.hasPendingWrites) return;
        this.known = new Set(s.docs.map((d) => d.id));
        const j = decode(s.docs);
        if (first) { first = false; resolve(j); } else changed(j);
      }, (e) => { if (first) reject(new Error(e.code)); else console.error('Live updates stopped', e.code); });
    });
  }

  async save(changes: Change[]) {
    const docs = new Map<string, Record<string, unknown>>();
    const whole: [string, object | null][] = [];
    const put = (doc: string, key: string, v: unknown) => { docs.set(doc, { ...docs.get(doc), [key]: v }); };
    for (const c of changes) {
      if ('put' in c) {
        if (c.put === 'settings') whole.push(['settings', { ...c.value }]);
        else if (c.put === 'habits') whole.push([`habit-${c.value.id}`, { ...c.value }]);
        else if (c.put === 'entries') put(`days-${c.value.date.slice(0, 7)}`, entryKey(c.value.habitId, c.value.date), pack(c.value));
        else put(`sleep-${c.value.date.slice(0, 7)}`, c.value.date, { ...c.value });
      } else if (c.drop === 'habits') whole.push([`habit-${c.key}`, null]);
      else if (c.drop === 'entries') put(`days-${c.key[1].slice(0, 7)}`, entryKey(...c.key), null);
      else put(`sleep-${c.key.slice(0, 7)}`, c.key, null);
    }
    for (const [id, v] of docs) await this.write(id, (d) => (this.known.has(id) ? d.update(v) : d.set(v)));
    // Only the last version of each whole document matters.
    for (const [id, v] of new Map(whole)) await this.write(id, (d) => (v ? d.set(v) : d.delete()), !v);
  }

  async replace(j: Journal) {
    const next = encode(j);
    const old = [...this.known].filter((id) => !next.has(id));
    for (const [id, v] of next) await this.write(id, (d) => d.set(v));
    for (const id of old) await this.write(id, (d) => d.delete(), true);
  }

  private async write(id: string, f: (d: DocRef) => Promise<void>, gone = false) {
    const ref = this.col.doc(id);
    try { await f(ref); } catch (e) {
      if (!['unavailable', 'resource_exhausted'].includes((e as { code?: string }).code ?? '')) throw e;
      await wait(400 + Math.random() * 600);
      await f(ref);
    }
    if (gone) this.known.delete(id); else this.known.add(id);
  }
}

const pack = (e: Entry) => [e.value, e.skipped ? 1 : 0];

function encode(j: Journal): Map<string, Record<string, unknown>> {
  const out = new Map<string, Record<string, unknown>>([['settings', { ...j.settings }]]);
  const put = (id: string, k: string, v: unknown) => { const d = out.get(id) ?? {}; d[k] = v; out.set(id, d); };
  for (const h of j.habits) out.set(`habit-${h.id}`, { ...h });
  for (const [k, e] of j.entries) put(`days-${e.date.slice(0, 7)}`, k, pack(e));
  for (const [d, r] of j.sleep) put(`sleep-${d.slice(0, 7)}`, d, { ...r });
  return out;
}

function decode(docs: Snap[]): Journal {
  const j: Journal = { habits: [], entries: new Map(), sleep: new Map(), settings: defaultSettings() };
  for (const s of docs) {
    // Snapshots are frozen, so take a copy.
    const d = structuredClone(s.data() ?? {});
    if (s.id === 'settings') j.settings = { ...j.settings, ...(d as Partial<Settings>) };
    else if (s.id.startsWith('habit-')) j.habits.push(d as unknown as Habit);
    else if (s.id.startsWith('days-')) {
      for (const [k, v] of Object.entries(d)) {
        if (!Array.isArray(v)) continue;
        const [habitId, date] = k.split('|') as [string, string];
        j.entries.set(k, { habitId, date, value: Number(v[0]), skipped: v[1] === 1 });
      }
    } else if (s.id.startsWith('sleep-')) for (const [k, v] of Object.entries(d)) if (v) j.sleep.set(k, v as SleepRecord);
  }
  j.habits.sort((a, b) => a.order - b.order);
  return j;
}

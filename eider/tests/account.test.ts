import { beforeEach, expect, it, vi } from 'vitest';
import { AccountRepo, type Host } from '../src/data/account';
import { Store } from '../src/data/store';
import { habit, night } from './helpers';

/** A stand-in for the page database: merge on update, frozen snapshots, live listeners. */
class FakeDb {
  docs = new Map<string, Record<string, unknown>>();
  listeners: (() => void)[] = [];
  fail: string | null = null;
  writes = 0;
  host: Host = { use: async (n) => (n === 'db' ? { collection: (p: string) => this.collection(p) } : n === 'user' ? { id: async () => 'u_me' } : null) };
  private collection(path: string) {
    expect(path).toBe('data/users/u_me');
    const act = async (f: () => void) => {
      await Promise.resolve();
      if (this.fail) throw { code: this.fail };
      this.writes++; f(); this.listeners.forEach((l) => l());
    };
    return {
      doc: (id: string) => ({
        set: (d: object) => act(() => { this.docs.set(id, JSON.parse(JSON.stringify(d))); }),
        update: (d: object) => act(() => {
          if (!this.docs.has(id)) throw { code: 'invalid_argument' };
          this.docs.set(id, { ...this.docs.get(id), ...JSON.parse(JSON.stringify(d)) });
        }),
        delete: () => act(() => { this.docs.delete(id); }),
      }),
      onSnapshot: (next: (s: unknown) => void) => {
        const send = (fromCache = false) => next({ metadata: { fromCache, hasPendingWrites: false }, docs: [...this.docs].map(([id, d]) => ({ id, exists: true, data: () => Object.freeze(structuredClone(d)) })) });
        send(true);
        this.listeners.push(() => send());
        setTimeout(() => send(), 1);
        return () => {};
      },
    };
  }
}
const now = () => new Date(2026, 5, 10, 9);
let db: FakeDb;
const device = async () => { const s = new Store(now); await s.start(() => AccountRepo.open(db.host)); return s; };
beforeEach(() => { db = new FakeDb(); });
const same = (a: Store, b: Store) => { for (const k of ['habits', 'entries', 'sleep', 'settings'] as const) expect(b.state[k]).toEqual(a.state[k]); };

it('brings everything back on another device, and stores nothing until something changes', async () => {
  const a = await device();
  expect(a.state).toMatchObject({ mode: 'saved', where: 'account' });
  expect(db.writes).toBe(0);
  a.putHabits(habit({ start: '2026-05-01' }));
  a.tap(a.state.habits[0]!, '2026-05-31'); a.tap(a.state.habits[0]!, '2026-06-10'); a.toggleSkip(a.state.habits[0]!, '2026-06-09');
  a.putSleep(night('2026-06-10', -60, 420));
  a.setSettings({ onboarded: true });
  await a.settled();
  expect([...db.docs.keys()].sort()).toEqual(['days-2026-05', 'days-2026-06', 'habit-h1', 'settings', 'sleep-2026-06']);
  same(a, await device());
});

it('keeps edits made on two devices at once, and shows each the other’s', async () => {
  const a = await device();
  a.putHabits(habit({ start: '2026-05-01' }), habit({ id: 'h2', start: '2026-05-01', order: 1 }));
  await a.settled();
  const b = await device();
  a.tap(a.state.habits[0]!, '2026-06-09'); await a.settled();
  a.tap(a.state.habits[0]!, '2026-06-10');
  b.tap(b.state.habits[1]!, '2026-06-10');
  await a.settled(); await b.settled();
  a.tick(); b.tick();
  expect([...a.state.entries.keys()].sort()).toEqual(['h1|2026-06-09', 'h1|2026-06-10', 'h2|2026-06-10']);
  same(a, b);
});

it('removes what was deleted, everywhere', async () => {
  const a = await device();
  a.putHabits(habit({ start: '2026-05-01' }));
  a.tap(a.state.habits[0]!, '2026-06-10');
  a.putSleep(night('2026-06-10', -60, 420));
  a.deleteSleep('2026-06-10');
  a.deleteHabit('h1');
  await a.settled();
  const b = await device();
  expect([b.state.habits.length, b.state.entries.size, b.state.sleep.size]).toEqual([0, 0, 0]);
});

it('sends a burst of taps together', async () => {
  const a = await device();
  const h = habit({ start: '2026-06-01', target: 8 });
  a.putHabits(h);
  await a.settled();
  const before = db.writes;
  for (let i = 0; i < 6; i++) a.tap(h, '2026-06-10');
  await a.settled();
  expect(db.writes - before).toBeLessThanOrEqual(2);
  expect((await device()).state.entries.get('h1|2026-06-10')?.value).toBe(6);
});

it('keeps unsaved changes on screen, and saves them on a retry', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const a = await device();
  a.putHabits(habit({ start: '2026-06-01' }));
  await a.settled();
  db.fail = 'quota_exceeded';
  a.tap(a.state.habits[0]!, '2026-06-10');
  await a.settled();
  expect(a.state).toMatchObject({ saveFailed: true });
  db.listeners.forEach((l) => l());
  a.tick();
  expect(a.state.entries.size).toBe(1);
  await a.retrySave();
  expect(a.state.saveFailed).toBe(true);
  db.fail = null;
  await a.retrySave();
  expect(a.state.saveFailed).toBe(false);
  same(a, await device());
});

it('replaces the whole journal, dropping what is not in the new one', async () => {
  const a = await device();
  a.putHabits(habit({ start: '2026-05-01' }), habit({ id: 'old', start: '2026-05-01' }));
  a.tap(a.state.habits[0]!, '2026-05-02');
  await a.settled();
  expect(await a.replaceAll({ habits: [habit({ id: 'new' })], entries: new Map(), sleep: new Map(), settings: a.state.settings })).toBe(true);
  expect([...db.docs.keys()].sort()).toEqual(['habit-new', 'settings']);
});

it('says nothing will be kept when there is no private storage', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const s = new Store(now);
  await s.start(() => AccountRepo.open({ use: async () => null }));
  expect(s.state.mode).toBe('memory');
});

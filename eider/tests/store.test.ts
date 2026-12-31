import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
import { exampleJournal } from '../src/data/example';
import { Repo } from '../src/data/repo';
import { Store } from '../src/data/store';
import { buildInsights } from '../src/domain/insights';
import { habit, night } from './helpers';

let name: string, clock: Date;
let n = 0;
const open = () => Repo.open(name);
const fresh = async () => { const s = new Store(() => clock); await s.start(open); return s; };
beforeEach(() => { name = `t${n++}`; clock = new Date(2026, 5, 10, 9); });

it('keeps everything across a restart', async () => {
  const a = await fresh();
  a.putHabits(habit({ start: '2026-06-01' }), habit({ id: 'h2', start: '2026-06-01', target: 6, step: 2, order: 1 }));
  a.tap(a.state.habits[0]!, '2026-06-10');
  a.tap(a.state.habits[1]!, '2026-06-10');
  a.tap(a.state.habits[1]!, '2026-06-10');
  a.putSleep(night('2026-06-10', -60, 420));
  a.setSettings({ onboarded: true, sleepGoal: 450 });
  await a.settled();
  const b = await fresh();
  for (const k of ['habits', 'entries', 'sleep', 'settings'] as const) expect(b.state[k]).toEqual(a.state[k]);
  expect(b.state.entries.get('h2|2026-06-10')?.value).toBe(4);
});

it('undoes ticks, skips, nights and new habits, in memory and on disk', async () => {
  const s = await fresh();
  const h = habit({ start: '2026-06-01' });
  const undoHabit = s.putHabits(h);
  const undoTap = s.tap(h, '2026-06-10');
  undoTap();
  expect(s.state.entries.size).toBe(0);
  s.toggleSkip(h, '2026-06-10');
  expect(s.state.entries.get('h1|2026-06-10')?.skipped).toBe(true);
  s.tap(h, '2026-06-10');
  expect(s.state.entries.get('h1|2026-06-10')).toMatchObject({ value: 1, skipped: false });
  s.putSleep(night('2026-06-10', -60, 420));
  const undoEdit = s.putSleep(night('2026-06-10', -30, 420));
  undoEdit();
  expect(s.state.sleep.get('2026-06-10')?.bed).toBe(-60);
  s.deleteSleep('2026-06-10')();
  expect(s.state.sleep.size).toBe(1);
  undoHabit();
  await s.settled();
  expect((await fresh()).state.habits).toEqual([]);
});

it('deletes a habit with its history', async () => {
  const s = await fresh();
  s.putHabits(habit({ start: '2026-06-01' }), habit({ id: 'h2', start: '2026-06-01' }));
  for (const h of s.state.habits) s.tap(h, '2026-06-09');
  s.setSettings({ focus: { week: '2026-06-08', habitId: 'h1' } });
  s.deleteHabit('h1');
  await s.settled();
  const b = await fresh();
  expect([...b.state.entries.keys()]).toEqual(['h2|2026-06-09']);
  expect(b.state.settings.focus).toBeNull();
});

it('says when a save fails, and a retry writes everything', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const s = new Store(() => clock);
  let repo!: Repo;
  await s.start(async () => (repo = await open()));
  const save = vi.spyOn(repo, 'save').mockRejectedValueOnce(new Error('disk full'));
  s.putHabits(habit());
  await s.settled();
  expect(s.state.saveFailed).toBe(true);
  expect(s.state.habits).toHaveLength(1);
  save.mockRestore();
  await s.retrySave();
  expect(s.state.saveFailed).toBe(false);
  expect((await fresh()).state.habits).toHaveLength(1);
});

it('still runs, and says so, when storage is blocked', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const s = new Store(() => clock);
  await s.start(() => Promise.reject(new Error('blocked')));
  expect(s.state).toMatchObject({ phase: 'ready', mode: 'memory' });
  s.putHabits(habit());
  expect(s.state.habits).toHaveLength(1);
});

it('keeps the example apart from real records', async () => {
  const s = await fresh();
  s.putHabits(habit());
  await s.settled();
  s.showExample(exampleJournal(s.state.today));
  s.tap(s.state.habits[0]!, s.state.today);
  s.deleteHabit('exread');
  await s.settled();
  s.leaveExample();
  expect(s.state).toMatchObject({ mode: 'saved' });
  expect(s.state.habits.map((h) => h.id)).toEqual(['h1']);
  expect(s.state.entries.size).toBe(0);
});

it('moves to the new day at midnight', async () => {
  const s = await fresh();
  clock = new Date(2026, 5, 11, 0, 1);
  s.tick();
  expect(s.state.today).toBe('2026-06-11');
});

it('has an example with enough in it to show insights', () => {
  const j = exampleJournal('2026-06-10');
  const got = buildInsights(j, '2026-06-10');
  console.log(got.map((i) => `${i.kind}: ${i.title} — ${i.detail}`).join('\n'));
  expect(got.filter((i) => i.kind === 'connection').length).toBeGreaterThan(0);
});

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const NOW = new Date('2026-12-30T09:20:00Z'); // a Wednesday
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => { throw e; });
  await page.clock.install({ time: NOW });
  await page.goto('/');
});
async function setUp2(page: Page) {
  await page.getByRole('button', { name: 'Set up in a minute' }).click();
  await page.getByRole('button', { name: /^Read a few pages/ }).click();
  await page.getByRole('button', { name: /^Drink water/ }).click();
  await page.getByRole('button', { name: 'Continue with 2 habits' }).click();
  await page.getByRole('button', { name: 'Open my journal' }).click();
}
async function setUp(page: Page) {
  await setUp2(page);
  await expect(page.getByRole('heading', { name: 'Wednesday' })).toBeVisible();
}
const go = (page: Page, name: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click();
const example = (page: Page) => page.getByRole('button', { name: 'Look around an example' }).click();
const saved = (page: Page) => page.waitForTimeout(150);

test('ticks, counts and undoes, and remembers after a reload', async ({ page }) => {
  await setUp(page);
  const read = page.getByRole('button', { name: /^Read a few pages/ }), water = page.getByRole('button', { name: /^Drink water/ });
  await read.click();
  await expect(read).toHaveAttribute('aria-pressed', 'true');
  await water.click(); await water.click();
  await expect(water).toContainText('2 of 6');
  await expect(page.getByText('30 December, 1 of 2 kept')).toBeVisible();
  await saved(page); await page.reload();
  await expect(read).toHaveAttribute('aria-pressed', 'true');
  await expect(water).toContainText('2 of 6');
  await read.click();
  await expect(read).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(read).toHaveAttribute('aria-pressed', 'true');
  for (let i = 0; i < 4; i++) await water.click();
  await expect(page.getByText('That’s everything for today.')).toBeVisible();
});

test('adds, checks, edits, pauses, archives, restores and deletes a habit', async ({ page }) => {
  await setUp(page);
  await go(page, 'Habits');
  await page.getByRole('button', { name: 'New habit' }).click();
  await page.getByRole('button', { name: 'Add habit' }).click();
  await expect(page.getByText('Give the habit a name.')).toBeVisible();
  await page.getByLabel('Name').fill('drink WATER');
  await expect(page.getByText('You already have a habit with this name.')).toBeVisible();
  await page.getByLabel('Name').fill('Piano');
  await page.getByLabel('Set days').check();
  for (const d of ['Monday', 'Wednesday', 'Friday']) await page.getByLabel(d, { exact: true }).uncheck();
  await expect(page.getByText('Choose at least one day.')).toBeVisible();
  await page.getByLabel('Tuesday').check(); await page.getByLabel('Thursday').check();
  await page.getByText('Look, category and reminder').click();
  await page.getByLabel('Rose').check(); await page.getByLabel('Music').check();
  await page.getByLabel('Starts').fill('2026-12-01');
  await page.getByRole('button', { name: 'Add habit' }).click();
  await page.getByRole('link', { name: /^Piano/ }).click();
  await expect(page.getByText('Tue, Thu')).toBeVisible();

  // Mark two past days in its calendar: 24 and 29 December were a Thursday and a Tuesday.
  await page.getByRole('button', { name: /^Thursday 24 December, not kept/ }).click();
  await page.getByRole('button', { name: /^Tuesday 29 December, not kept/ }).click();
  await expect(page.getByRole('definition').first()).toHaveText('2 days');
  await expect(page.getByText('2 of 9')).toBeVisible();

  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Weekly').check();
  await expect(page.getByText('Earlier days keep the goal they had.')).toBeVisible();
  await page.getByLabel('Name').fill('Piano practice');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Piano practice', exact: true })).toBeVisible();
  await expect(page.getByText('3 times a week')).toBeVisible();

  await page.getByRole('button', { name: 'Pause' }).click();
  await go(page, 'Today');
  await expect(page.getByRole('button', { name: /^Piano practice/ })).toHaveCount(0);
  await go(page, 'Habits');
  await page.getByRole('link', { name: /^Piano practice/ }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('button', { name: 'Restore' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete habit' }).click();
  await expect(page.getByRole('link', { name: /^Piano practice/ })).toHaveCount(0);
  await saved(page); await page.reload();
  await expect(page.getByRole('link', { name: /^Drink water/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Piano practice/ })).toHaveCount(0);
});

test('skips a day without counting it', async ({ page }) => {
  await setUp(page);
  await page.getByRole('button', { name: 'More for Read a few pages' }).click();
  await page.getByRole('button', { name: /^Skip this day/ }).click();
  await expect(page.getByText('1 planned')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('2 planned')).toBeVisible();
});

test('records a night in one tap, then edits, validates and deletes it', async ({ page }) => {
  await setUp(page);
  await page.getByLabel('Good').click({ force: true });
  await expect(page.locator('.night-figure')).toHaveText('8h');
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Bedtime').last().fill('00:40');
  await page.getByLabel('Woke up', { exact: true }).fill('07:10');
  await expect(page.locator('.big-duration')).toHaveText('6h 30m');
  await page.getByLabel('Woke up', { exact: true }).fill('10:10');
  await expect(page.getByText('That wake-up time hasn’t happened yet today.')).toBeVisible();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByLabel('Woke up', { exact: true }).fill('07:10');
  // The ends of the bar move with the keyboard, five minutes at a time.
  await page.getByRole('slider', { name: 'Wake-up' }).press('ArrowRight');
  await expect(page.locator('.big-duration')).toHaveText('6h 35m');
  await page.getByLabel('Note').fill('Late train');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('.night-figure')).toHaveText('6h 35m');
  await saved(page); await page.reload();
  await expect(page.locator('.night-figure')).toHaveText('6h 35m');
  await go(page, 'Sleep');
  await expect(page.locator('.nights-figure')).toHaveText('6h 35m');
  await page.getByRole('button', { name: /^Wed 30 Dec , edit$/ }).click();
  await page.getByRole('button', { name: 'Delete night' }).click();
  await expect(page.getByText('No nights recorded yet')).toBeVisible();
});

test('drags the night on the track', async ({ page }) => {
  await setUp(page);
  await page.getByRole('button', { name: 'Change times' }).click();
  await page.waitForTimeout(300);
  const box = (await page.getByRole('slider', { name: 'Bedtime' }).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 30, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByLabel('Bedtime').last()).not.toHaveValue('23:00');
  await expect(page.getByLabel('Woke up', { exact: true })).toHaveValue('07:00');
});

test('sleep charts match the table, for every range and filter', async ({ page }) => {
  await example(page);
  await go(page, 'Sleep');
  for (const range of ['7 days', '30 days', '90 days']) {
    await page.getByLabel(range).check();
    for (const which of ['all', 'weekdays', 'weekends']) {
      await page.getByRole('combobox').selectOption(which);
      while (await page.getByRole('button', { name: 'Show more' }).isVisible()) await page.getByRole('button', { name: 'Show more' }).click();
      const rows = await page.locator('.nights-table tbody tr').evaluateAll((trs) => trs.map((r) => [...r.children].map((c) => c.textContent!)));
      const mins = rows.map((r) => { const m = /(?:(\d+)h)?\s?(?:(\d+)m)?/.exec(r[1]!)!; return +(m[1] ?? 0) * 60 + +(m[2] ?? 0); });
      const avg = Math.round(mins.reduce((a, b) => a + b, 0) / mins.length);
      await expect(page.locator('.nights-figure')).toHaveText(`${Math.floor(avg / 60)}h${avg % 60 ? ` ${avg % 60}m` : ''}`);
      await expect(page.locator('.mark-night')).toHaveCount(rows.length);
      await expect(page.locator('.chart-block path.mark-sleep')).toHaveCount(rows.length + 8);
      // Bar heights are in proportion to the hours slept.
      const hs = await page.locator('.mark-night').evaluateAll((e) => e.map((x) => +x.getAttribute('height')!));
      const perMin = hs[0]! / mins[mins.length - 1]!;
      // The bars show clock times, so the night the clocks go back (25 October) is an hour shorter than the sleep.
      const off = hs.map((h, i) => Math.round(mins[mins.length - 1 - i]! - h / perMin)).filter((d) => Math.abs(d) > 1);
      expect(off).toEqual(range === '90 days' && which !== 'weekdays' ? [60] : []);
    }
  }
  await page.getByLabel('Custom').check();
  await page.getByLabel('From').fill('2026-12-29'); await page.getByLabel('To', { exact: true }).fill('2026-12-01');
  await expect(page.getByText('The first date is after the last.')).toBeVisible();
  await page.getByLabel('From').fill('2026-11-01');
  await expect(page.getByText(/1 Nov – 1 Dec/)).toBeVisible();
  // Tooltips open with the keyboard as well.
  const chart = page.getByRole('group', { name: /^Sleep duration/ });
  await chart.focus(); await chart.press('ArrowRight');
  await expect(page.locator('.tip')).toBeVisible();
});

test('reviews open, change period, and their suggestions work', async ({ page }) => {
  await example(page);
  await page.getByRole('link', { name: 'Read it' }).click();
  await expect(page.locator('.period')).toContainText('21–27 Dec');
  await page.getByRole('button', { name: 'Make it this week’s focus' }).click();
  await expect(page.getByText('This is your focus this week.')).toBeVisible();
  await page.getByLabel('Month', { exact: true }).check();
  await expect(page.locator('.period')).toContainText('December 2026');
  await page.getByRole('button', { name: 'Month before' }).click();
  await expect(page.locator('.period')).toContainText('November 2026');
  await page.getByLabel('Patterns').check();
  await expect(page.getByText(/isn’t proof that one causes the other/)).toBeVisible();
  await go(page, 'Today');
  await expect(page.getByText(/This week’s focus/)).toBeVisible();
  await expect(page.getByText('Last week’s review is ready')).toHaveCount(0);
  await page.getByRole('button', { name: 'Close the example' }).click();
  await expect(page.getByRole('button', { name: 'Set up in a minute' })).toBeVisible();
});

test('backs up, erases and restores; refuses a bad file; makes reminders', async ({ page }) => {
  await setUp(page);
  await page.getByRole('button', { name: /^Read a few pages/ }).click();
  await go(page, 'Preferences');
  const get = async (name: RegExp | string) => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    return { name: d.suggestedFilename(), text: readFileSync(await d.path(), 'utf8') };
  };
  const backup = await get('Save a backup');
  expect(backup.name).toBe('habits-and-sleep-backup-2026-12-30.json');
  await expect(page.getByText('Last backup today.')).toBeVisible();
  expect((await get('Export habits as CSV')).text).toContain('Read a few pages,Mind,1');
  expect((await get(/Get calendar file/)).text).toContain('SUMMARY:Wind down for bed');
  const pick = (text: string) => page.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await pick('{"app":"eider","version":1}');
  await expect(page.getByText(/This backup is damaged/)).toBeVisible();
  await page.getByRole('button', { name: 'Erase everything' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Erase everything' }).click();
  await expect(page.getByRole('button', { name: 'Set up in a minute' })).toBeVisible();
  await pick(backup.text);
  await expect(page.getByRole('button', { name: /^Read a few pages/ })).toHaveAttribute('aria-pressed', 'true');
});

test('warns when nothing can be saved', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { value: { open() { throw new Error('blocked'); } } }); });
  await page.reload();
  await setUp(page);
  await expect(page.getByRole('alert')).toContainText('can’t reach its storage');
});

for (const scheme of ['light', 'dark'] as const) {
  test(`every screen fits and passes accessibility checks, ${scheme}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const check = async (where: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${where} is too wide`).toBeLessThanOrEqual(0);
      const r = await new AxeBuilder({ page }).analyze();
      expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
    };
    await check('welcome');
    await example(page);
    for (const s of ['today', 'sleep', 'habits', 'habit-exwater', 'review-last', 'review-month', 'review-patterns', 'preferences']) {
      await page.evaluate((h) => { location.hash = `#${h}`; }, s);
      await page.waitForTimeout(80);
      await check(s);
    }
    await page.evaluate(() => { location.hash = '#habits'; });
    await page.getByRole('button', { name: 'New habit' }).click();
    await page.getByText('Look, category and reminder').click();
    await check('new habit');
  });
}

test('on claude.ai: saves to the account, shows on a second device, falls back to a warning', async ({ browser }) => {
  const docs = new Map<string, object>();
  const device = async (allowed = true) => {
    const page = await (await browser.newContext()).newPage();
    await page.exposeFunction('__db', (op: string, path = '', d: object = {}) => {
      if (op === 'all') return [...docs];
      if (op === 'delete') docs.delete(path);
      else docs.set(path, op === 'update' ? { ...docs.get(path), ...d } : d);
    });
    await page.addInitScript((ok) => {
      const call = (window as unknown as { __db: (...a: unknown[]) => Promise<[string, object][]> }).__db;
      const collection = (p: string) => ({
        doc: (id: string) => Object.fromEntries(['set', 'update', 'delete'].map((op) => [op, (d?: object) => call(op, `${p}/${id}`, d)])),
        onSnapshot(next: (s: unknown) => void) {
          const send = async () => next({ metadata: { fromCache: false, hasPendingWrites: false }, docs: (await call('all')).map(([k, d]) => ({ id: k.split('/').pop(), exists: true, data: () => d })) });
          void send(); setInterval(send, 200);
          return () => {};
        },
      });
      Object.assign(window, { claude: { use: async (n: string) => !ok ? null : n === 'db' ? { collection } : n === 'user' ? { id: async () => 'u_me' } : null } });
    }, allowed);
    await page.goto('/');
    return page;
  };
  const a = await device();
  await setUp2(a);
  await a.getByRole('button', { name: /^Read a few pages/ }).click();
  await expect.poll(() => [...docs.keys()].some((k) => k.startsWith('data/users/u_me/days-'))).toBe(true);
  const b = await device();
  const read = (p: Page) => p.getByRole('button', { name: /^Read a few pages/ });
  await expect(read(b)).toHaveAttribute('aria-pressed', 'true');
  await read(b).click();
  await expect(read(a)).toHaveAttribute('aria-pressed', 'false', { timeout: 15_000 });
  await go(b, 'Preferences');
  await expect(b.getByText(/an area only you can open/)).toBeVisible();
  const c = await device(false);
  await setUp2(c);
  await expect(c.getByRole('alert')).toContainText('can’t reach its storage');
});

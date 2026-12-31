import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

const executablePath = process.env.CHROMIUM ?? (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const at = (width: number, height: number, hasTouch: boolean) => ({ viewport: { width, height }, hasTouch, launchOptions: { executablePath } });
export default defineConfig({
  testDir: 'e2e', fullyParallel: true, workers: 3, timeout: 20_000,
  use: { baseURL: 'http://localhost:4180', locale: 'en-GB', timezoneId: 'Europe/London', actionTimeout: 5000 },
  projects: [{ name: 'phone', use: at(390, 844, true) }, { name: 'ipad', use: at(820, 1180, true) }, { name: 'desktop', use: at(1360, 900, false) }],
  webServer: { command: 'npx vite preview --port 4180 --strictPort', url: 'http://localhost:4180', reuseExistingServer: true },
});

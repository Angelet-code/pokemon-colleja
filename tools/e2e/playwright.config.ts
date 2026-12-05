/**
 * E2E tests of the web app (`npm run e2e`), not part of `npm run check`. Two projects:
 *
 *   - `chromium`: the production build served by the real server, with saved teams, opponents
 *     and replays in a temporary folder.
 *   - `static`: the static web (`npm run build:static`, ADR-0030) served by `vite preview`, with
 *     everything in the browser. It runs the flows that do not need the server.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 3101);
const STATIC_PORT = Number(process.env.E2E_STATIC_PORT ?? 3102);
/** Specs that also run against the static web. */
const STATIC_SPECS = /(flows|calculator|animations|static)\.spec\.ts$/;
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
// The config is loaded again by every worker: keep one storage folder for the run.
process.env.E2E_STORAGE_DIR ??= mkdtempSync(join(tmpdir(), 'colleja-e2e-'));

export default defineConfig({
  testDir: './specs',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
    : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'es-ES',
    trace: 'retain-on-failure',
    storageState: animationsOff(`http://127.0.0.1:${PORT}`),
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /static\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'static',
      testMatch: STATIC_SPECS,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: `http://127.0.0.1:${STATIC_PORT}`,
        storageState: animationsOff(`http://127.0.0.1:${STATIC_PORT}`),
      },
    },
  ],
  webServer: [
    {
      command: 'npx tsx apps/server/src/main.ts',
      cwd: ROOT,
      url: `http://127.0.0.1:${PORT}/api/meta`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        SERVER_PORT: String(PORT),
        STORAGE_DIR: process.env.E2E_STORAGE_DIR,
        METAGAME_LATEST: 'off',
        LOG_LEVEL: 'warn',
      },
    },
    {
      command: `npx vite preview --mode static --host 127.0.0.1 --port ${STATIC_PORT} --strictPort`,
      cwd: join(ROOT, 'apps/web'),
      url: `http://127.0.0.1:${STATIC_PORT}/`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});

/** Battle animations off: the flows do not depend on timings (animations.spec.ts turns them on). */
function animationsOff(origin: string) {
  return {
    cookies: [],
    origins: [
      {
        origin,
        localStorage: [
          {
            name: 'colleja:settings',
            value: JSON.stringify({ state: { animations: 'off' }, version: 0 }),
          },
        ],
      },
    ],
  };
}

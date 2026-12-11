import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { cardanPlaywrightConfig } from '../config/playwright';

/**
 * The browser suite (`pnpm test:browser`, through run.mjs): what happy-dom
 * cannot show, in Chromium against the built, server-rendered playground. serve.mjs builds
 * it next to `pnpm dev` and serves it on its own port. The shared parts are
 * in test/config/playwright.ts, which the projects use too.
 *
 * The specs in static/ run against test/fixtures/static-app, a static SPA
 * that static/serve.mjs serves without a server, on `STATIC_PORT` (3018).
 */
const config = cardanPlaywrightConfig({
  dir: import.meta.dirname,
  name: 'cardan-ui',
  port: 3013,
  locale: 'en-GB',
});

const staticPort = process.env.STATIC_PORT ?? '3018';
const staticOrigin = `http://localhost:${staticPort}`;

export default defineConfig({
  ...config,
  use: { ...devices['Desktop Chrome'], ...config.use },
  projects: [
    { name: 'chromium', testIgnore: 'static/**' },
    {
      name: 'static',
      testDir: join(import.meta.dirname, 'static'),
      use: { baseURL: staticOrigin },
    },
  ],
  webServer: [
    config.webServer,
    {
      ...config.webServer,
      cwd: join(import.meta.dirname, 'static'),
      env: { PORT: staticPort },
      url: staticOrigin,
    },
  ],
});

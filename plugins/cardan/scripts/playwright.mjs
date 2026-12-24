/**
 * What the browser scripts share: Playwright from the `@playwright/mcp` pinned in `.mcp.json`, so they
 * use the MCP server's browsers, and one sign-in.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const mcpArgs = JSON.parse(readFileSync(join(PLUGIN_ROOT, '.mcp.json'), 'utf8'))
  .mcpServers.playwright.args;
export const MCP_PACKAGE = mcpArgs.find((arg) =>
  arg.startsWith('@playwright/mcp@'),
);

function findPlaywright() {
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    const core = resolve(dir, '..', 'playwright-core');
    if (
      dir.endsWith(join('node_modules', '.bin')) &&
      existsSync(join(core, 'package.json'))
    ) {
      const mcp = resolve(dir, '..', '@playwright', 'mcp', 'package.json');
      const version =
        existsSync(mcp) && JSON.parse(readFileSync(mcp, 'utf8')).version;
      if (MCP_PACKAGE === `@playwright/mcp@${version}`)
        return createRequire(import.meta.url)(core);
    }
  }
  return undefined;
}

/** Playwright, or the running script once more under `npx` with the package, and then its exit */
export function loadPlaywright() {
  const playwright = findPlaywright();
  if (playwright) return playwright;
  if (process.env.CARDAN_PLAYWRIGHT_NPX) {
    console.error(`Could not load playwright-core from ${MCP_PACKAGE}.`);
    process.exit(1);
  }
  const quoted = process.argv
    .slice(1)
    .map((arg) => `'${arg.replaceAll("'", "'\\''")}'`)
    .join(' ');
  const result = spawnSync(
    'npx',
    ['-y', '-p', MCP_PACKAGE, '-c', `node ${quoted}`],
    {
      stdio: ['ignore', 'inherit', 'inherit'],
      env: {
        ...process.env,
        CARDAN_PLAYWRIGHT_NPX: '1',
        npm_config_loglevel: 'error',
      },
    },
  );
  process.exit(result.status ?? 1);
}

async function signIn(page, target, login) {
  const separator = login.indexOf(':');
  const email = login.slice(0, separator);
  const password = login.slice(separator + 1);
  const left = (current) => current.pathname !== target.pathname;

  await page
    .goto(target.href, { waitUntil: 'networkidle', timeout: 30_000 })
    .catch(() => page.waitForLoadState('load'));
  // An SPA may still reset its form after load, clearing what was typed
  for (let attempt = 0; attempt < 2 && !left(new URL(page.url())); attempt++) {
    const emailField = page
      .locator('input[type="email"], input[name="email"]')
      .first();
    const passwordField = page.locator('input[type="password"]').first();
    await emailField.waitFor({ state: 'visible', timeout: 10_000 });
    await page.waitForTimeout(300);
    await emailField.fill(email);
    await passwordField.fill(password);
    await passwordField.press('Enter');
    await page.waitForURL(left, { timeout: 10_000 }).catch(() => {});
  }
  if (!left(new URL(page.url()))) {
    throw new Error(
      `--login did not leave ${target.pathname}: wrong account, or a second factor`,
    );
  }
}

/**
 * The storage state of one sign-in in Chrome, shared by all browsers and scripts (Fortify throttles five a
 * minute). A saved one is checked on the login page, which sends a signed-in user on; a public target page
 * would not.
 */
export async function session(launchChrome, { url, login, loginUrl }) {
  const out = join(tmpdir(), 'cardan-cross-browser');
  mkdirSync(out, { recursive: true });
  const target = new URL(loginUrl ?? '/login', url);
  const file = join(
    out,
    `session-${createHash('sha256').update(`${target.origin} ${login}`).digest('hex').slice(0, 12)}.json`,
  );
  const browser = await launchChrome();
  try {
    const saved = existsSync(file);
    const context = await browser.newContext(
      saved ? { storageState: file } : {},
    );
    const page = await context.newPage();
    let signedIn = false;
    if (saved) {
      await page.goto(target.href, { waitUntil: 'load', timeout: 30_000 });
      signedIn = await page
        .waitForURL((current) => current.pathname !== target.pathname, {
          timeout: 5_000,
        })
        .then(
          () => true,
          () => false,
        );
    }
    if (!signedIn) {
      await signIn(page, target, login);
      await context.storageState({ path: file });
    }
    return file;
  } finally {
    await browser.close();
  }
}

import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../test';

/**
 * test/fixtures/static-app under `script-src 'self'` plus the hashes of the
 * inline scripts its build wrote (README, "A static SPA under a strict CSP").
 */

const output = join(
  import.meta.dirname,
  '../../../node_modules/.cache/cardan-ui-static-browser/.output/public',
);

/** The inline scripts that run, in every HTML file of the build */
function inlineScripts() {
  return globSync('**/*.html', { cwd: output }).flatMap((file) =>
    [
      ...readFileSync(join(output, file), 'utf8').matchAll(
        /<script\b([^>]*)>([\s\S]*?)<\/script>/g,
      ),
    ]
      .filter(([, attrs]) => !/\bsrc=|type="application\/json"/.test(attrs!))
      .map(([, , body]) => body!),
  );
}

const hashOf = (script: string) =>
  `'sha256-${createHash('sha256').update(script).digest('base64')}'`;

const policy = (scriptSrc: string[]) =>
  [
    "default-src 'self'",
    "base-uri 'none'",
    "connect-src 'self'",
    "font-src 'self'",
    "img-src 'self' data:",
    "object-src 'none'",
    `script-src 'self' ${scriptSrc.join(' ')}`.trim(),
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
  ].join('; ');

/** Serves every page with the policy, enforced; returns what it blocked */
async function withPolicy(page: Page, csp: string) {
  const violations: string[] = [];
  await page.exposeFunction('reportViolation', (v: string) =>
    violations.push(v),
  );
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (e) =>
      (
        window as unknown as { reportViolation(v: string): void }
      ).reportViolation(`${e.violatedDirective} ${e.blockedURI}`),
    ),
  );
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback();
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), 'content-security-policy': csp },
    });
  });
  return violations;
}

test('the build inlines two scripts that run, the same in every page: color mode and the config', () => {
  const scripts = new Set(inlineScripts());

  expect([...scripts]).toEqual([
    expect.stringContaining('__NUXT_COLOR_MODE__'),
    expect.stringMatching(/^window\.__NUXT__=\{\};window\.__NUXT__\.config=/),
  ]);
  // A new id in every build, so the config's hash too
  expect([...scripts][1]).toMatch(/buildId:"[\da-f-]{36}"/);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`boots under the policy with the hashes, without a violation, in ${scheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    const hashes = [...new Set(inlineScripts())].map(hashOf);
    const violations = await withPolicy(page, policy(hashes));

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Icons on a static host' }),
    ).toBeVisible();
    await expect(page.locator('html')).toHaveClass(`${scheme}-mode`);
    expect(violations).toEqual([]);
  });
}

test('does not boot without the hashes', async ({ page, pageErrors }) => {
  pageErrors.expect(/violates the following Content Security Policy/);
  pageErrors.expect(/Cannot read properties of undefined/);
  const violations = await withPolicy(page, policy([]));
  await page.goto('/');

  await expect.poll(() => violations).toContain('script-src-elem inline');
  await expect(page.getByRole('heading')).toHaveCount(0);
});

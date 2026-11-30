import type { Locator } from '@playwright/test';
import { expect, test } from '../test';

/**
 * Icons in a static SPA with the provider 'none' (README, "Icons in an SPA"):
 * test/fixtures/static-app, served without a server. The guard in
 * ../network.ts fails a test on any request to another origin.
 */

const width = async (icon: Locator) => (await icon.boundingBox())?.width ?? 0;

test('shows the bundled and scanned icons and asks no host for an icon', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('/');

  const bundled = page
    .getByRole('button', { name: 'Search' })
    .locator('svg, .iconify');
  await expect.poll(() => width(bundled)).toBeGreaterThan(0);
  await expect
    .poll(() => width(page.getByTestId('scanned')))
    .toBeGreaterThan(0);

  const origin = new URL(page.url()).origin;
  expect(
    requests.filter(
      (url) =>
        new URL(url).origin !== origin ||
        !/^\/(_nuxt\/.*)?$/.test(new URL(url).pathname),
    ),
  ).toEqual([]);
});

test('leaves an icon outside the bundle empty, with a warning the console guard lets through', async ({
  page,
  pageErrors,
}) => {
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning') warnings.push(message.text());
  });
  await page.goto('/');

  await expect
    .poll(() => warnings)
    .toContain(
      '[Icon] failed to load icon `material-symbols:pets-outline-rounded`',
    );
  expect(await width(page.getByTestId('missing'))).toBe(0);
  expect(pageErrors.take()).toEqual([]);
});

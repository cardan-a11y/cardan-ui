import type { Page } from '@playwright/test';
import { expect, test } from '../test';

/**
 * A page whose middleware refuses it, opened by its address in a client-only
 * app: test/fixtures/static-app, in Dutch, the layer's default language.
 */

const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const wayOn = (page: Page) => page.locator('.error-page-content a');

/** Nuxt logs an error of the first navigation as one of the app's start */
const refusedAtStart = /NUXT_E1005/;

for (const [how, path] of [
  ['on a direct load', '/refused'],
  ['that its address redirects to', '/redirect-to-refused'],
] as const) {
  test(`a refused page ${how} links home, not to itself`, async ({
    page,
    pageErrors,
  }) => {
    pageErrors.expect(refusedAtStart);
    await page.goto(path);
    await expect(heading(page)).toHaveText('Geen toegang');

    await expect(wayOn(page)).toHaveText('Naar de homepagina');
    await wayOn(page).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(heading(page)).toHaveText('Icons on a static host');
  });
}

test('a refused page that another page of the site loaded links back to that page', async ({
  page,
  pageErrors,
}) => {
  pageErrors.expect(refusedAtStart);
  await page.goto('/');
  await expect(heading(page)).toHaveText('Icons on a static host');
  await page.evaluate(() => window.location.assign('/refused'));
  await expect(heading(page)).toHaveText('Geen toegang');

  await expect(wayOn(page)).toHaveText('Terug naar de vorige pagina');
  await wayOn(page).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(heading(page)).toHaveText('Icons on a static host');
});

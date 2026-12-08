import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated } from './helpers';
import mismatch from '../fixtures/api-errors/academy-fortify-csrf-mismatch.json' with { type: 'json' };

const isSignIn = (url: string) => new URL(url).pathname === '/api/login';

async function submitSignIn(page: Page) {
  await gotoHydrated(page, '/login');
  await page.getByRole('textbox', { name: 'Email' }).fill('demo@example.com');
  await page.locator('input[name="password"]').fill('secret');
  await page.locator('input[name="password"]').press('Enter');
}

test('Sign-in: the request carries the XSRF-TOKEN cookie in X-XSRF-TOKEN, and the mock API accepts it', async ({
  page,
}) => {
  const sent = page.waitForRequest((request) => isSignIn(request.url()));

  await submitSignIn(page);
  await page.waitForURL('**/two-factor-authentication');

  const request = await sent;
  const cookies = await page.context().cookies();
  const token = cookies.find((cookie) => cookie.name === 'XSRF-TOKEN')?.value;
  expect(token).toBeTruthy();
  expect(await request.headerValue('x-xsrf-token')).toBe(token);
  expect((await request.response())?.status()).toBe(200);
});

for (const [name, header] of [
  ['without the header', undefined],
  ['with a token that is not the cookie', 'not-the-cookie'],
] as const) {
  test(`Sign-in ${name}: the mock API refuses it with a 419, and the form shows its message`, async ({
    page,
    pageErrors,
  }) => {
    pageErrors.expect(/status of 419 .*\/api\/login/);
    await page.route(
      (url) => isSignIn(url.href),
      async (route) => {
        const { 'x-xsrf-token': _, ...headers } = route.request().headers();
        if (header) headers['x-xsrf-token'] = header;
        await route.continue({ headers });
      },
    );
    const answered = page.waitForResponse((response) =>
      isSignIn(response.url()),
    );

    await submitSignIn(page);

    const response = await answered;
    expect(response.status()).toBe(mismatch.status);
    expect(await response.json()).toEqual(mismatch.body);
    await expect(
      page.getByRole('alert').filter({ hasText: mismatch.body.message }),
    ).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/login');
  });
}

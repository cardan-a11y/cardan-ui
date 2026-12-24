import type { Page } from '@playwright/test';
import { expect, test } from './test';
import {
  focusRingContrast,
  gotoHydrated,
  runAxe,
  settled,
  sideScroll,
  tabKey,
} from './helpers';
import { DEMO_SESSION_COOKIE } from '../../.playground/server/utils/demoSession';
import { switchToDutch } from './routes';

/**
 * A signed-in user on a page for signed-in users of the playground, while its
 * mock API does not say who they are.
 */

const PRIVATE = '/auth/private?tab=mine#list';
const TITLE = "The app can't be reached right now";
const TEXT =
  "This isn't a problem with your account. Try again in a few minutes.";
const OFFLINE = 'You are offline. Check your connection and try again.';

const BAD_GATEWAY = /status of 502 .*\/api\/user/;

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { level: 1, name });
const retry = (page: Page) => page.getByRole('button', { name: /Try again$/ });
const said = (page: Page) =>
  page.locator('.auth-page-copy').getByRole('status');

/** The API's gateway answers 502 for the user, until `answers()` */
async function brokenIdentity(page: Page) {
  let broken = true;
  let requests = 0;
  await page.route('**/api/user', async (route) => {
    requests++;
    await (broken
      ? route.fulfill({ status: 502, body: 'Bad Gateway' })
      : route.continue());
  });
  return { answers: () => (broken = false), requests: () => requests };
}

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([
    { name: DEMO_SESSION_COOKIE, value: '1', url: baseURL! },
  ]);
});

test('the profile answers 502: the page says so, and its button loads the page asked for once the API answers', async ({
  page,
  pageErrors,
}) => {
  pageErrors.expect(BAD_GATEWAY);
  // Every heading the page has had, for a flash of the login page or the private one
  await page.addInitScript(() => {
    const headings: string[] = [];
    Object.assign(window, { headings });
    new MutationObserver(() => {
      const text = document.querySelector('h1')?.textContent;
      if (text && headings.at(-1) !== text) headings.push(text);
    }).observe(document, { subtree: true, childList: true });
  });
  const api = await brokenIdentity(page);

  await gotoHydrated(page, PRIVATE);

  await expect(heading(page, TITLE)).toBeVisible();
  await expect(page).toHaveTitle(new RegExp(`^${TITLE}`));
  await expect(page.locator('.auth-page').getByText(TEXT)).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  expect(
    await page.evaluate(
      () => (window as unknown as { headings: string[] }).headings,
    ),
  ).toEqual([TITLE]);

  // It does not try again by itself
  await page.waitForTimeout(500);
  expect(api.requests()).toBe(1);

  api.answers();
  await retry(page).click();

  await expect(heading(page, 'A page for signed-in users')).toBeVisible();
  await expect(page).toHaveURL(PRIVATE);
});

test('a press that fails again is announced, and focus stays on the button', async ({
  page,
  pageErrors,
}) => {
  pageErrors.expect(BAD_GATEWAY);
  const api = await brokenIdentity(page);
  await gotoHydrated(page, PRIVATE);
  await expect(said(page)).toBeEmpty();

  await retry(page).focus();
  for (const requests of [2, 3]) {
    // The status is empty between two failures, so the second is announced too
    await said(page).evaluate((status) => {
      const texts: string[] = [];
      Object.assign(window, { texts });
      new MutationObserver(() =>
        texts.push(status.textContent!.trim()),
      ).observe(status, { subtree: true, childList: true });
    });
    await page.keyboard.press('Enter');

    await expect.poll(api.requests).toBe(requests);
    await expect(said(page)).toContainText(TITLE);
    await expect(said(page)).toContainText(TEXT);
    await expect(retry(page)).toBeFocused();
    if (requests === 3) {
      expect(
        await page.evaluate(
          () => (window as unknown as { texts: string[] }).texts,
        ),
      ).toEqual(['', expect.stringContaining(TITLE)]);
    }
  }
});

test('a guest once the API answers: the login page, which leads back', async ({
  page,
  context,
  pageErrors,
}) => {
  pageErrors.expect(BAD_GATEWAY);
  await context.clearCookies();
  const api = await brokenIdentity(page);
  await gotoHydrated(page, PRIVATE);
  await expect(heading(page, TITLE)).toBeVisible();

  api.answers();
  await retry(page).click();

  await expect(page).toHaveURL(
    (url) =>
      url.pathname === '/login' && url.searchParams.get('redirect') === PRIVATE,
  );
  await expect(page.locator('input[type="password"]')).toBeVisible();
});

test('offline: the layer’s offline text, until the connection is back', async ({
  page,
  context,
  pageErrors,
}) => {
  pageErrors.expect(BAD_GATEWAY);
  pageErrors.expect(/ERR_INTERNET_DISCONNECTED/);
  const api = await brokenIdentity(page);
  await gotoHydrated(page, PRIVATE);
  api.answers();
  await page.unroute('**/api/user');

  await context.setOffline(true);
  await retry(page).click();
  await expect(page.locator('.auth-page').getByText(OFFLINE)).toHaveCount(2);
  await expect(said(page)).toContainText(OFFLINE);

  await context.setOffline(false);
  await retry(page).click();
  await expect(page).toHaveURL(PRIVATE);
});

test('from a page for everyone: a click asks again, in the interface’s language', async ({
  page,
  pageErrors,
}) => {
  pageErrors.expect(BAD_GATEWAY);
  const api = await brokenIdentity(page);
  await gotoHydrated(page, '/auth');
  await switchToDutch(page);
  expect(api.requests()).toBe(1);

  await page.getByRole('link', { name: 'A page for signed-in users' }).click();
  await expect(heading(page, 'De app is nu niet bereikbaar')).toBeVisible();
  await expect(
    page
      .locator('.auth-page')
      .getByText(
        'Dit ligt niet aan je account. Probeer het over een paar minuten opnieuw.',
      ),
  ).toBeVisible();
  expect(api.requests()).toBe(2);

  api.answers();
  await page.getByRole('button', { name: 'Opnieuw proberen' }).click();
  await expect(page).toHaveURL('/auth/private');
});

for (const secondFactor of [true, false]) {
  test(`a sign-in ${secondFactor ? 'with a code' : 'with the password alone'} whose user the API does not say: the page says so, and its button goes on to where it was headed`, async ({
    page,
    context,
    baseURL,
    pageErrors,
  }) => {
    pageErrors.expect(BAD_GATEWAY);
    await context.clearCookies({ name: DEMO_SESSION_COOKIE });
    await gotoHydrated(page, `/login?redirect=${encodeURIComponent(PRIVATE)}`);
    const api = await brokenIdentity(page);
    if (!secondFactor) {
      await page.route('**/api/login', async (route) => {
        await context.addCookies([
          { name: DEMO_SESSION_COOKIE, value: '1', url: baseURL! },
        ]);
        await route.fulfill({ json: { two_factor: false } });
      });
    }

    await page.getByRole('textbox', { name: 'Email' }).fill('demo@example.com');
    await page.locator('input[name="password"]').fill('secret');
    await page.locator('input[name="password"]').press('Enter');
    if (secondFactor) {
      const code = page.locator('input[autocomplete="one-time-code"]');
      await code.fill('123456');
      await code.press('Enter');
    }

    await expect(heading(page, TITLE)).toBeVisible();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === '/unreachable' &&
        url.searchParams.get('redirect') === PRIVATE,
    );

    api.answers();
    await retry(page).click();
    if (!secondFactor) {
      // The sign-in is completed only now: its reminder to set up MFA comes first
      await expect(page).toHaveURL(
        (url) =>
          url.pathname === '/mfa-setup' &&
          url.searchParams.get('redirect') === PRIVATE,
      );
      await page.getByRole('button', { name: 'Skip for now' }).click();
    }
    await expect(page).toHaveURL(PRIVATE);
    await expect(heading(page, 'A page for signed-in users')).toBeVisible();
  });
}

test('the login page itself, opened directly, stays the login page', async ({
  page,
  pageErrors,
}) => {
  pageErrors.expect(BAD_GATEWAY);
  await brokenIdentity(page);

  await gotoHydrated(page, '/login');

  await expect(page).toHaveURL('/login');
  await expect(page.locator('input[type="password"]')).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`in ${colorScheme} mode the button has a visible focus and the page fits 320px`, async ({
    page,
    pageErrors,
  }) => {
    pageErrors.expect(BAD_GATEWAY);
    await page.emulateMedia({ colorScheme });
    await brokenIdentity(page);
    await gotoHydrated(page, PRIVATE);

    await page.locator('.auth-page').focus();
    await page.keyboard.press(tabKey(page));
    await expect(retry(page)).toBeFocused();
    expect(await focusRingContrast(retry(page))).toBeGreaterThanOrEqual(3);

    await page.setViewportSize({ width: 320, height: 640 });
    expect(await sideScroll(page)).toBeLessThanOrEqual(0);
    await settled(page);
    expect(await runAxe(page)).toEqual([]);
  });
}

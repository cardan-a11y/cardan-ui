import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated, loginPage } from './helpers';

/**
 * Two tabs of one browser on the playground's mock API: what the first shows
 * and sends once the session's user changed in the second.
 */

const IDENTITY = '**/api/user';

/** Chromium under Playwright keeps every page visible and focused: the events of a tab switch are the test's */
async function switchTab(page: Page, to: 'away' | 'back') {
  await page.evaluate((state) => {
    const away = state === 'away';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: away ? 'hidden' : 'visible',
    });
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: away,
    });
    if (away) window.dispatchEvent(new Event('blur'));
    document.dispatchEvent(new Event('visibilitychange'));
    if (!away) window.dispatchEvent(new Event('focus'));
  }, to);
}

async function signIn(page: Page, email: string) {
  await gotoHydrated(page, '/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.locator('input[name="password"]').fill('secret');
  await page.locator('input[name="password"]').press('Enter');
  await page.waitForURL('**/two-factor-authentication');
  await page.locator('input[autocomplete="one-time-code"]').fill('123456');
  await page.locator('input[autocomplete="one-time-code"]').press('Enter');
  await page.waitForURL('**/auth/account');
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page
    .getByRole('alertdialog', { name: 'Sign out' })
    .getByRole('button', { name: 'Sign out' })
    .click();
  await page.waitForURL((url) => url.pathname === '/');
}

const firstName = (page: Page) =>
  page.getByRole('textbox', { name: 'First name' });

const saveProfile = (page: Page) =>
  page
    .locator('form')
    .filter({ has: firstName(page) })
    .locator('button[type="submit"]');

/** The writes a page sends, as `METHOD /path`, and its identity requests */
function requestsOf(page: Page) {
  const writes: string[] = [];
  const identity: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (request.method() !== 'GET') {
      writes.push(`${request.method()} ${pathname}`);
    } else if (pathname === '/api/user') {
      identity.push(pathname);
    }
  });
  return { writes, identity };
}

/** The page's identity request waits until the test lets it go */
async function holdIdentity(page: Page) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(IDENTITY, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

/** The first tab signed in with input in its profile form, and a second one beside it */
async function twoTabs(page: Page) {
  await signIn(page, 'demo@example.com');
  await gotoHydrated(page, '/auth/account');
  await expect(firstName(page)).toHaveValue('Demo');
  await firstName(page).fill('Typed');

  const second = await page.context().newPage();
  await gotoHydrated(second, '/auth/account');
  await switchTab(page, 'away');
  return second;
}

test('another user signed in in another tab: on return nothing of the previous user is left, and a save does not go out', async ({
  page,
}) => {
  const second = await twoTabs(page);
  await signOut(second);
  await signIn(second, 'other@example.com');
  const { writes } = requestsOf(page);
  const release = await holdIdentity(page);

  await switchTab(page, 'back');
  await saveProfile(page).click();
  // Long enough for the save to have gone out, were it not held
  await page.waitForTimeout(500);
  expect(writes).toEqual([]);
  release();

  await expect(firstName(page)).toHaveValue('Other');
  expect(
    await page
      .locator('input')
      .evaluateAll((inputs) =>
        inputs.map((input) => (input as HTMLInputElement).value),
      ),
  ).not.toContain('demo@example.com');
  await expect(page).toHaveURL('/auth/account');
  expect(writes).toEqual([]);
});

test('another user on return: the start page instead of the previous user’s address, which Back does not reach either', async ({
  page,
}) => {
  await signIn(page, 'demo@example.com');
  await gotoHydrated(page, '/auth/private?of=demo');
  await switchTab(page, 'away');
  const second = await page.context().newPage();
  await gotoHydrated(second, '/auth/account');
  await signOut(second);
  await signIn(second, 'other@example.com');

  await switchTab(page, 'back');

  await expect(page).toHaveURL('/auth/account');
  await expect(firstName(page)).toHaveValue('Other');
  await page.goBack();
  await expect(page).not.toHaveURL(/of=demo/);
});

test('the same user on return: one request, what was typed and an open dialog stay, and a save waits for the answer', async ({
  page,
}) => {
  const second = await twoTabs(page);
  await second.close();
  const { writes, identity } = requestsOf(page);
  let loads = 0;
  page.on('load', () => loads++);

  await switchTab(page, 'back');
  await expect.poll(() => identity.length).toBe(1);
  await expect(firstName(page)).toHaveValue('Typed');

  await page.getByRole('button', { name: 'Sign out' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Sign out' });
  await expect(dialog).toBeVisible();
  const release = await holdIdentity(page);
  await switchTab(page, 'away');
  await switchTab(page, 'back');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');

  await saveProfile(page).click();
  expect(writes).toEqual([]);
  release();
  await expect.poll(() => writes).toEqual(['PUT /api/v1/profile']);
  await expect(page.getByText('Your profile was updated.')).toBeVisible();
  expect(identity).toHaveLength(2);
  expect(loads).toBe(0);
});

test('a sign-out in another tab: on return the session has ended, with no request for the previous user', async ({
  page,
}) => {
  const second = await twoTabs(page);
  await signOut(second);
  const { writes } = requestsOf(page);
  const release = await holdIdentity(page);

  await switchTab(page, 'back');
  await saveProfile(page).click();
  release();

  await page.waitForURL(loginPage('/auth/account', 'en'));
  await expect(
    page.getByText('You have been signed out: your session has ended.'),
  ).toBeVisible();
  expect(writes).toEqual([]);
});

test('a login tab left open while another tab signs in: on return the home page, and the sign-in is not sent', async ({
  page,
}) => {
  await gotoHydrated(page, '/login');
  await switchTab(page, 'away');
  const second = await page.context().newPage();
  await signIn(second, 'demo@example.com');
  const { writes } = requestsOf(page);
  const release = await holdIdentity(page);

  await switchTab(page, 'back');
  await page.getByRole('textbox', { name: 'Email' }).fill('other@example.com');
  await page.locator('input[name="password"]').fill('anything');
  await page.locator('input[name="password"]').press('Enter');
  release();

  await expect(page).toHaveURL('/auth/account');
  await expect(firstName(page)).toHaveValue('Demo');
  expect(writes).toEqual([]);
});

test('a visitor’s tab on a page for everyone asks nothing on return', async ({
  page,
}) => {
  await gotoHydrated(page, '/buttons');
  await switchTab(page, 'away');
  const { identity } = requestsOf(page);

  await switchTab(page, 'back');
  await page.waitForTimeout(500);

  expect(identity).toEqual([]);
});

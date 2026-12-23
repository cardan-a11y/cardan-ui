import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated, loginPage } from './helpers';

const ENDED_NL =
  'Je bent uitgelogd: je sessie is afgelopen. Log opnieuw in om verder te gaan waar je was.';

const ENDED =
  'You have been signed out: your session has ended. Sign in again to continue where you were.';

async function signIn(page: Page, email = 'demo@example.com') {
  await gotoHydrated(page, '/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.locator('input[name="password"]').fill('secret');
  await page.locator('input[name="password"]').press('Enter');
  await page.waitForURL('**/two-factor-authentication');
  await page.locator('input[autocomplete="one-time-code"]').fill('123456');
  await page.locator('input[autocomplete="one-time-code"]').press('Enter');
  await page.waitForURL('**/auth/account');
}

test('a 401 during use: the login page says the session ended, and leads back after signing in', async ({
  page,
  pageErrors,
}) => {
  pageErrors.expect(/status of 401 .*\/api\/v1\/profile\/password/);
  await signIn(page);
  const SKIPPED = 'cardan-auth:organization-onboarding-skipped';
  await page.evaluate((key) => sessionStorage.setItem(key, 'org-1'), SKIPPED);
  await page.context().clearCookies({ name: 'demo-session' });

  const form = page.locator('.auth-demo-form');
  await form
    .locator('input[name="current_password"]')
    .fill('old password 1234');
  await form.locator('input[name="password"]').fill('a new password 5678');
  await form
    .locator('input[name="password_confirmation"]')
    .fill('a new password 5678');
  await form.getByRole('button', { name: 'Save password' }).click();

  await page.waitForURL(loginPage('/auth/account', 'en'));
  await expect(page.getByText(ENDED)).toBeVisible();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem('cardan-auth:session-ended'),
    ),
  ).toBeNull();
  // Cleared for the next user of the tab, as after a sign-out
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), SKIPPED),
  ).toBeNull();

  await page.getByRole('textbox', { name: 'Email' }).fill('demo@example.com');
  await page.locator('input[name="password"]').fill('secret');
  await page.locator('input[name="password"]').press('Enter');
  await page.waitForURL('**/two-factor-authentication**');
  await page.locator('input[autocomplete="one-time-code"]').fill('123456');
  await page.locator('input[autocomplete="one-time-code"]').press('Enter');
  await page.waitForURL((url) => url.pathname === '/auth/account');
});

test('a 401 during use keeps the language: Dutch before the end, Dutch on the login page', async ({
  page,
  pageErrors,
}) => {
  pageErrors.expect(/status of 401 .*\/api\/v1\/profile\/password/);
  await signIn(page);
  await page
    .getByRole('banner')
    .getByRole('button', { name: 'User menu C', exact: true })
    .click();
  await page.locator('.user-menu-popover').getByText('Nederlands').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await page.keyboard.press('Escape');
  await page.context().clearCookies({ name: 'demo-session' });

  const form = page.locator('.auth-demo-form');
  await form
    .locator('input[name="current_password"]')
    .fill('old password 1234');
  await form.locator('input[name="password"]').fill('a new password 5678');
  await form
    .locator('input[name="password_confirmation"]')
    .fill('a new password 5678');
  await form.locator('button[type="submit"]').click();

  await page.waitForURL(loginPage('/auth/account', 'nl'));
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await expect(page.getByText(ENDED_NL)).toBeVisible();
});

const SKIPPED_STEP = 'cardan-auth:organization-onboarding-skipped';
const keepSkip = (page: Page) =>
  page.evaluate((key) => sessionStorage.setItem(key, 'org-1'), SKIPPED_STEP);
const keptSkip = (page: Page) =>
  page.evaluate((key) => sessionStorage.getItem(key), SKIPPED_STEP);

test('a session that ended before a reload: what the tab kept of the user is gone, without a message or another page', async ({
  page,
}) => {
  await signIn(page);
  await keepSkip(page);
  await page.reload({ waitUntil: 'networkidle' });
  expect(await keptSkip(page)).toBe('org-1');

  await page.context().clearCookies({ name: 'demo-session' });
  await page.goto('/auth', { waitUntil: 'networkidle' });

  await expect.poll(() => keptSkip(page)).toBeNull();
  await expect(page).toHaveURL('/auth');
  await expect(page.getByText(ENDED)).toHaveCount(0);

  // From here on a visitor's tab: what it keeps stays
  await keepSkip(page);
  await page.reload({ waitUntil: 'networkidle' });
  expect(await keptSkip(page)).toBe('org-1');
});

test('another user in the session at a reload: what the tab kept of the first one is gone', async ({
  page,
}) => {
  await signIn(page);
  await keepSkip(page);
  await page.context().clearCookies();
  const second = await page.context().newPage();
  await signIn(second, 'other@example.com');

  await page.reload({ waitUntil: 'networkidle' });

  await expect(page.getByRole('textbox', { name: 'First name' })).toHaveValue(
    'Other',
  );
  expect(await keptSkip(page)).toBeNull();
});

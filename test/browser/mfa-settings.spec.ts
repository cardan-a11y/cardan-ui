import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated } from './helpers';

/**
 * MfaSettings on the playground's /auth/account page, signed in to its mock
 * API, which turns `mfa_enabled` on and off: where focus goes when a dialog
 * closes and the button that opened it is gone (WCAG 2.4.3).
 */

test.beforeEach(async ({ page, baseURL }) => {
  // The session the sign-in challenge sets
  await page
    .context()
    .addCookies([{ name: 'demo-session', value: '1', url: baseURL! }]);
  await gotoHydrated(page, '/auth/account');
});

const settings = (page: Page) =>
  page.getByRole('region', { name: 'MFA settings' });
const status = (page: Page, text: string) =>
  settings(page).getByText(text, { exact: true });
const ENABLED = 'Multi-factor authentication is enabled.';
const DISABLED = 'Multi-factor authentication is not enabled.';

/** Presses a button by keyboard */
async function press(page: Page, scope: Locator, name: string) {
  const button = scope.getByRole('button', { name, exact: true });
  await button.focus();
  await page.keyboard.press('Enter');
}

async function confirmPassword(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Confirm your password' });
  await dialog.getByRole('textbox', { name: 'Password' }).fill('secret');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
}

async function enable(page: Page) {
  await press(page, settings(page), 'Enable MFA');
  const dialog = page.getByRole('dialog', {
    name: 'Multi-factor authentication',
    exact: true,
  });
  await press(page, dialog, 'Enable MFA');
  await confirmPassword(page);

  const setup = page.getByRole('dialog', { name: 'Set up authentication app' });
  await press(page, setup, 'Continue');
  await setup.locator('input[autocomplete="one-time-code"]').fill('123456');
  await page.keyboard.press('Enter');

  const done = page.getByRole('dialog', {
    name: 'Multi-factor authentication enabled',
  });
  await press(page, done, 'Done');
  await expect(done).toBeHidden();
}

test('after enabling, focus is on the status that says MFA is on', async ({
  page,
}) => {
  await expect(status(page, DISABLED)).toBeVisible();
  await enable(page);

  await expect(status(page, ENABLED)).toBeFocused();
  await expect(
    settings(page).getByRole('button', { name: 'Disable MFA' }),
  ).toBeVisible();
});

test('after disabling, focus is on the status that says MFA is off', async ({
  page,
}) => {
  await enable(page);

  await press(page, settings(page), 'Disable MFA');
  await confirmPassword(page);
  const dialog = page.getByRole('dialog', {
    name: 'Multi-factor authentication',
    exact: true,
  });
  await press(page, dialog, 'Disable MFA');
  await press(page, dialog, 'Done');
  await expect(dialog).toBeHidden();

  await expect(status(page, DISABLED)).toBeFocused();
  await expect(
    settings(page).getByRole('button', { name: 'Enable MFA' }),
  ).toBeVisible();
});

test('a dialog whose button stays gives focus back to that button', async ({
  page,
}) => {
  await enable(page);

  await press(page, settings(page), 'Regenerate recovery codes');
  await confirmPassword(page);
  const dialog = page.getByRole('dialog', {
    name: 'Regenerate recovery codes',
  });
  await press(page, dialog, 'Generate new codes');
  await press(page, dialog, "I've stored my recovery codes");
  await expect(dialog).toBeHidden();

  await expect(
    settings(page).getByRole('button', { name: 'Regenerate recovery codes' }),
  ).toBeFocused();
});

test('closing the enable dialog unchanged gives focus back to Enable MFA', async ({
  page,
}) => {
  await press(page, settings(page), 'Enable MFA');
  const dialog = page.getByRole('dialog', {
    name: 'Multi-factor authentication',
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await expect(
    settings(page).getByRole('button', { name: 'Enable MFA' }),
  ).toBeFocused();
});

test('moving to another app walks the setup steps and gives focus back to its button', async ({
  page,
}) => {
  await gotoHydrated(page, '/auth');
  const demo = page.getByRole('region', { name: 'MFA dialogs' });

  await press(page, demo, 'Use another app');
  const intro = page.getByRole('dialog', {
    name: 'Multi-factor authentication',
    exact: true,
  });
  await expect(intro).toContainText('keep working until you confirm');
  await press(page, intro, 'Use another app');
  await confirmPassword(page);

  const setup = page.getByRole('dialog', { name: 'Set up authentication app' });
  await press(page, setup, 'Continue');
  await setup.locator('input[autocomplete="one-time-code"]').fill('123456');
  await page.keyboard.press('Enter');

  const done = page.getByRole('dialog', { name: 'Authenticator app replaced' });
  await press(page, done, 'Done');
  await expect(done).toBeHidden();

  await expect(
    demo.getByRole('button', { name: 'Use another app' }),
  ).toBeFocused();
});

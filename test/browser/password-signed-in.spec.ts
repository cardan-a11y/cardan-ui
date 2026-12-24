import type { Page } from '@playwright/test';
import { expect, test } from './test';
import {
  focusRingContrast,
  gotoHydrated,
  runAxe,
  settled,
  sideScroll,
} from './helpers';
import { layoutFaults } from './layout';
import { DEMO_SESSION_COOKIE } from '../../.playground/server/utils/demoSession';

/**
 * The password pages for a visitor who is signed in: the API answers their
 * requests with a redirect, so the pages show who is signed in, not the form.
 */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([
    { name: DEMO_SESSION_COOKIE, value: '1', url: baseURL! },
  ]);
});

const notice = (page: Page) =>
  page.getByText('You are signed in as Demo User (demo@example.com).');

for (const { path, field, sent } of [
  { path: '/forgot-password', field: 'Email', sent: /auth\/forgot-password$/ },
  {
    path: '/reset-password?token=demo&email=demo@example.com',
    field: 'New password',
    sent: /auth\/reset-password$/,
  },
  {
    path: '/reset-password/demo?first_password=1',
    field: 'New password',
    sent: /auth\/reset-password$/,
  },
]) {
  test(`${path}: the notice and no form; signing out there shows the form, the address kept`, async ({
    page,
  }) => {
    await gotoHydrated(page, path);

    await expect(notice(page)).toBeVisible();
    await expect(page.getByRole('main').locator('form')).toHaveCount(0);

    await page.getByRole('button', { name: 'Sign out' }).press('Enter');

    const input = page.getByRole('textbox', { name: field }).first();
    await expect(input).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
    await expect(page).toHaveURL(path);
    await expect(page.locator('.auth-page')).toBeFocused();

    // The form works for the visitor there now is, with the link's token
    const request = page.waitForRequest(sent);
    if (field === 'Email') {
      await input.fill('demo@example.com');
    } else {
      const email = page.getByRole('textbox', { name: 'Email' });
      if (await email.count()) await email.fill('demo@example.com');
      for (const name of ['password', 'password_confirmation']) {
        await page
          .locator(`input[name="${name}"]`)
          .fill('correct horse battery');
      }
    }
    await page.locator('.auth-page button[type="submit"]').click();
    const { token } = (await request).postDataJSON();
    if (field !== 'Email') expect(token).toBe('demo');
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`in ${colorScheme} mode the notice fits 320px, its actions have a visible focus and axe finds nothing`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 320, height: 640 });
    await gotoHydrated(page, '/forgot-password');
    await expect(notice(page)).toBeVisible();

    await page.locator('.auth-page').focus();
    for (const action of [
      page.getByRole('button', { name: 'Sign out' }),
      page.getByRole('link', { name: 'Change your password' }),
    ]) {
      await page.keyboard.press('Tab');
      await expect(action).toBeFocused();
      expect(await focusRingContrast(action)).toBeGreaterThanOrEqual(3);
    }

    expect(await sideScroll(page)).toBeLessThanOrEqual(0);
    await settled(page);
    expect(await layoutFaults(page)).toEqual([]);
    expect(await runAxe(page)).toEqual([]);
  });
}

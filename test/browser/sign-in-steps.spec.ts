import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated, runAxe, settled } from './helpers';

/** The login page's form, without the page frame's own heading and link */
const form = (page: Page) => page.locator('.login-form');

async function expectNoAxe(page: Page, when: string) {
  await settled(page);
  const violations = await runAxe(page);
  expect
    .soft(
      violations.map((v) => `${v.rule} ${v.target}: ${v.summary}`),
      when,
    )
    .toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme });

    test('the sign-in in steps moves focus to each step and signs in', async ({
      page,
    }) => {
      await gotoHydrated(page, '/login?steps=on');
      const email = form(page).getByRole('textbox', { name: 'Email' });
      await expect(email).toBeFocused();
      await expectNoAxe(page, 'email step');

      await email.fill('first@example.com');
      await email.press('Enter');
      const heading = page.getByRole('heading', {
        name: 'Signing in for the first time',
      });
      await expect(heading).toBeFocused();
      await expectNoAxe(page, 'first-time step');

      await page.getByRole('button', { name: 'Send me the link' }).click();
      await expect(form(page).getByRole('status')).toContainText(
        'We have sent an email to fi•••@e•••e.com',
      );
      await expect(
        page.getByRole('button', { name: 'Send the link again' }),
      ).toBeFocused();

      await page
        .getByRole('button', { name: 'I already have a password' })
        .click();
      const password = page.getByRole('textbox', { name: 'Password' });
      await expect(password).toBeFocused();
      await expect(
        form(page).getByRole('textbox', { name: 'Email' }),
      ).toHaveValue('first@example.com');
      await expectNoAxe(page, 'password step');

      await page
        .getByRole('button', { name: 'Use a different email address' })
        .click();
      await expect(email).toBeFocused();

      await email.fill('demo@example.com');
      await email.press('Enter');
      await expect(password).toBeFocused();
      await password.fill('secret');
      await password.press('Enter');
      await page.waitForURL('**/two-factor-authentication');
    });

    test('a reload on the password step opens it again, in Dutch', async ({
      page,
    }) => {
      await gotoHydrated(page, '/login?steps=on&locale=nl');
      const email = form(page).getByRole('textbox', { name: 'E-mailadres' });
      await email.fill('demo@example.com');
      await email.press('Enter');
      await expect(
        page.getByRole('heading', { name: 'Wachtwoord invullen' }),
      ).toBeVisible();

      await gotoHydrated(page, '/login?locale=nl');
      await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
      await expect(
        page.getByRole('textbox', { name: 'Wachtwoord' }),
      ).toBeFocused();
      await expect(email).toHaveValue('demo@example.com');
      await expect(email).toHaveAttribute('readonly', '');
      await expectNoAxe(page, 'password step, Dutch');

      await page
        .getByRole('button', { name: 'Ander e-mailadres gebruiken' })
        .click();
      await email.fill('first@example.com');
      await email.press('Enter');
      await expect(
        page.getByRole('heading', { name: 'Voor de eerste keer inloggen' }),
      ).toBeFocused();
      await expectNoAxe(page, 'first-time step, Dutch');
    });
  });
}

test('after a link to the login page, focus starts at the top, not in a step', async ({
  page,
}) => {
  await gotoHydrated(page, '/auth');
  await page.getByRole('link', { name: 'Login in steps' }).click();
  await page.waitForURL('**/login?steps=on');
  await expect(
    form(page).getByRole('textbox', { name: 'Email' }),
  ).toBeVisible();

  await expect(page.locator('.auth-page')).toBeFocused();
});

test('the first-password link sets a password, the address asked on the page', async ({
  page,
}) => {
  await gotoHydrated(page, '/reset-password/demo?first_password=1');

  await expect(page).toHaveTitle(/Set your password/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Set your password' }),
  ).toBeVisible();
  await expect(page.getByRole('textbox', { name: /^Email/ })).toBeVisible();
  await expectNoAxe(page, 'first password');
});

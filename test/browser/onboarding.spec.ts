import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated } from './helpers';

/**
 * The auth layer's onboarding dialogs on the playground's /auth/account page, signed
 * in to its mock API: where focus goes in one step and in two.
 */

test.beforeEach(async ({ page, baseURL }) => {
  // The session the sign-in challenge sets
  await page
    .context()
    .addCookies([{ name: 'demo-session', value: '1', url: baseURL! }]);
  await gotoHydrated(page, '/auth/account');
});

const userStep = (page: Page) =>
  page.getByRole('dialog', { name: 'Set up your account' });
const organizationStep = (page: Page) =>
  page.getByRole('dialog', { name: 'Set up your organization' });
const heading = (page: Page) =>
  page.getByRole('heading', { level: 2, name: 'Onboarding' });

/** Opens a step from its button by keyboard, as a dashboard would on load */
async function open(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).focus();
  await page.keyboard.press('Enter');
}

test('one step: the profile saved by keyboard, focus on the heading and the confirmation after it', async ({
  page,
}) => {
  await open(page, 'Profile step');
  await expect(userStep(page)).toBeVisible();
  await expect(userStep(page)).not.toContainText('Step 1');
  // Focus is in the dialog
  await expect
    .poll(() =>
      page.evaluate(() => !!document.activeElement?.closest('dialog[open]')),
    )
    .toBe(true);

  await userStep(page)
    .getByRole('button', { name: 'Save and get started' })
    .focus();
  await page.keyboard.press('Enter');

  await expect(userStep(page)).toBeHidden();
  await expect(heading(page)).toBeFocused();
  await expect(page.getByText('Your account is set up.')).toBeVisible();
});

test('two steps: step 2 opens with focus in it, and Escape gives focus back to the button', async ({
  page,
}) => {
  await open(page, 'Both steps');
  await expect(userStep(page)).toContainText('Step 1 of 2');

  await userStep(page)
    .getByRole('button', { name: 'Save and continue' })
    .focus();
  await page.keyboard.press('Enter');

  await expect(userStep(page)).toBeHidden();
  await expect(organizationStep(page)).toBeVisible();
  await expect(organizationStep(page)).toContainText('Step 2 of 2');
  await expect(organizationStep(page)).toContainText(
    'As a manager of Demo Organization',
  );
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          !!document.activeElement?.closest(
            'dialog.organization-onboarding-dialog',
          ),
      ),
    )
    .toBe(true);

  await page.keyboard.press('Escape');

  await expect(organizationStep(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Both steps' })).toBeFocused();
  // The skipped step confirms the saved profile
  await expect(page.getByText('Your account is set up.')).toBeVisible();
});

test('the organisation step completed by keyboard: focus on the heading, then the confirmation', async ({
  page,
}) => {
  await open(page, 'Organization step');
  await expect(organizationStep(page)).not.toContainText('Step');

  await organizationStep(page)
    .getByRole('button', { name: 'Save and finish' })
    .focus();
  await page.keyboard.press('Enter');

  await expect(organizationStep(page)).toBeHidden();
  await expect(heading(page)).toBeFocused();
  await expect(page.getByText('Your organization is set up.')).toBeVisible();
});

test('focus stays on "Skip for now" when the organisation loads under it', async ({
  page,
}) => {
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route(/\/api\/v1\/organizations\/[^/]+$/, async (route) => {
    await held;
    await route.continue();
  });

  await open(page, 'Organization step');
  const skip = organizationStep(page).getByRole('button', {
    name: 'Skip for now',
  });
  await skip.focus();
  await expect(
    organizationStep(page).getByRole('button', { name: 'Save and finish' }),
  ).toBeHidden();

  answer();
  await expect(
    organizationStep(page).getByRole('button', { name: 'Save and finish' }),
  ).toBeVisible();
  await expect(skip).toBeFocused();
});

test('"Skip for now" closes the organisation step and gives focus back to the button', async ({
  page,
}) => {
  await open(page, 'Organization step');
  await organizationStep(page)
    .getByRole('button', { name: 'Skip for now' })
    .focus();
  await page.keyboard.press('Enter');

  await expect(organizationStep(page)).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Organization step' }),
  ).toBeFocused();
  await expect(page.getByText('Your organization is set up.')).toBeHidden();
});

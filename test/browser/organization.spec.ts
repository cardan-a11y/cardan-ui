import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated } from './helpers';

/**
 * The auth layer's organisation components on the playground's
 * /auth/organization page, signed in to its mock API: where focus goes.
 */

test.beforeEach(async ({ page, baseURL }) => {
  // The session the sign-in challenge sets
  await page
    .context()
    .addCookies([{ name: 'demo-session', value: '1', url: baseURL! }]);
  await gotoHydrated(page, '/auth/organization');
});

const inviteDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Invite users' });

test('the invite dialog takes focus, and Escape gives it back to the Invite button', async ({
  page,
}) => {
  const opener = page.getByRole('button', { name: 'Invite users' });
  await opener.focus();
  await page.keyboard.press('Enter');

  await expect(inviteDialog(page)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => !!document.activeElement?.closest('dialog[open]')),
    )
    .toBe(true);

  await page.keyboard.press('Escape');
  await expect(inviteDialog(page)).toBeHidden();
  await expect(opener).toBeFocused();
});

test('a refused address: the dialog stays open with focus on the reason', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Invite users' }).click();
  await inviteDialog(page)
    .getByRole('textbox', { name: 'Email addresses' })
    .fill('someone.new@example.com refused@example.com');
  await inviteDialog(page)
    .getByRole('button', { name: 'Send invitations' })
    .click();

  const refused = inviteDialog(page).getByText(
    'refused@example.com: This address cannot be invited.',
  );
  await expect(refused).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.textContent))
    .toContain('refused@example.com: This address cannot be invited.');
  await expect(
    inviteDialog(page).getByRole('textbox', { name: 'Email addresses' }),
  ).toHaveValue('refused@example.com');
});

test('a withdrawn invitation: its row leaves the open list and focus goes to the table', async ({
  page,
}) => {
  const table = page.getByRole('table', { name: 'Invitations' });
  const withdraw = table
    .getByRole('row', { name: /new\.colleague@example\.com/ })
    .getByRole('button', { name: 'Withdraw' });
  await withdraw.focus();
  await page.keyboard.press('Enter');

  await expect(
    page.getByText(
      'The invitation to new.colleague@example.com was withdrawn.',
    ),
  ).toBeVisible();
  await expect(table).not.toContainText('new.colleague@example.com');
  await expect
    .poll(() =>
      page.evaluate(
        () => document.activeElement?.querySelector('caption')?.textContent,
      ),
    )
    .toBe('Invitations');
});

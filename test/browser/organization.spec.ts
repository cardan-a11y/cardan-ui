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

test('a withdrawn invitation, from the row’s Actions menu: its row leaves the open list and focus goes to the table', async ({
  page,
}) => {
  const table = page.getByRole('table', { name: 'Invitations' });
  const actions = table
    .getByRole('row', { name: /new\.colleague@example\.com/ })
    .getByRole('button', { name: 'Actions' });
  await actions.focus();
  await page.keyboard.press('Enter');
  // The menu opens with focus on its first item
  await expect(page.getByRole('button', { name: 'Send again' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Withdraw' })).toBeFocused();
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

test('removing a member asks first, with focus on Cancel, and Escape gives focus back', async ({
  page,
}) => {
  const member = page.getByRole('region', { name: /^Member/ });
  const remove = member.getByRole('button', {
    name: 'Remove from organization',
  });
  await remove.focus();
  await page.keyboard.press('Enter');

  const dialog = page.getByRole('alertdialog', {
    name: /from the organization\?$/,
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(remove).toBeFocused();
});

test('the active switch saves at once from the keyboard', async ({ page }) => {
  const toggle = page
    .getByRole('region', { name: /^Member/ })
    .getByRole('switch', { name: 'Active account' });
  await expect(toggle).toHaveAttribute('aria-checked', 'true');

  await toggle.focus();
  await page.keyboard.press('Space');

  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByText('The user was updated.')).toBeVisible();
  await expect(toggle).toBeFocused();
});

test('a refused setting shows at its switch, which takes focus', async ({
  page,
  pageErrors,
}) => {
  pageErrors.expect(/status of 422 .*\/api\/v1\/organizations\/demo-org/);
  const settings = page.getByRole('region', { name: 'Settings' });
  const anonymize = settings.getByRole('switch', {
    name: 'Anonymize idle student profiles',
  });
  await anonymize.click();
  await settings.getByRole('button', { name: 'Save changes' }).click();

  await expect(anonymize).toBeFocused();
  await expect(anonymize).toHaveAccessibleDescription(
    /This organization does not anonymize idle profiles yet\./,
  );
});

test('an invitation link: the token leaves the address, and a new account accepts', async ({
  page,
}) => {
  await gotoHydrated(page, '/auth/invitation?invitation=demo-new#token=valid');

  await expect(page).not.toHaveURL(/token/);
  await page.getByLabel('First name').fill('Ada');
  await page.getByLabel('Last name').fill('Lovelace');
  await page.locator('input[name="password"]').fill('correct horse battery');
  await page
    .locator('input[name="password_confirmation"]')
    .fill('correct horse battery');
  await page.getByRole('button', { name: 'Accept invitation' }).click();

  await expect(
    page.getByRole('heading', { name: 'Invitation accepted' }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.textContent))
    .toContain('Your account is ready');
});

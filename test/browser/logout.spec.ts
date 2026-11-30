import { expect, test } from './test';
import { gotoHydrated } from './helpers';

test('LogoutDialog: closes on its own page before the sign-out leaves it', async ({
  page,
}) => {
  await gotoHydrated(page, '/login');
  await page.getByRole('textbox', { name: 'Email' }).fill('demo@example.com');
  await page.locator('input[name="password"]').fill('secret');
  await page.locator('input[name="password"]').press('Enter');
  await page.waitForURL('**/two-factor-authentication');
  await page.locator('input[autocomplete="one-time-code"]').fill('123456');
  await page.locator('input[autocomplete="one-time-code"]').press('Enter');
  await page.waitForURL('**/auth/account');

  await page.evaluate(() => {
    const frames: { path: string; open: boolean; closing: boolean }[] = [];
    (window as unknown as { frames_: typeof frames }).frames_ = frames;
    const record = () => {
      const dialogs = [
        ...document.querySelectorAll<HTMLDialogElement>('.logout-dialog'),
      ];
      frames.push({
        path: location.pathname,
        open: dialogs.some((dialog) => dialog.open),
        closing: dialogs.some((dialog) => dialog.hasAttribute('closing')),
      });
      requestAnimationFrame(record);
    };
    record();
  });

  await page.getByRole('button', { name: 'Sign out' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Sign out' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL((url) => url.pathname === '/');

  const frames = await page.evaluate(
    () =>
      (
        window as unknown as {
          frames_: { path: string; open: boolean; closing: boolean }[];
        }
      ).frames_,
  );
  const onAuth = frames.filter((frame) => frame.path === '/auth/account');

  expect(onAuth.some((frame) => frame.closing)).toBe(true);
  expect(onAuth.at(-1)).toMatchObject({ open: false });
  expect(
    frames.filter((frame) => frame.path !== '/auth/account' && frame.open),
  ).toEqual([]);
});

test('Sign-out: the next person finds the login form empty', async ({
  page,
}) => {
  await gotoHydrated(page, '/login');
  await page.getByRole('textbox', { name: 'Email' }).fill('demo@example.com');
  await page.locator('input[name="password"]').fill('secret');
  await page.locator('input[name="password"]').press('Enter');
  await page.waitForURL('**/two-factor-authentication');
  await page.locator('input[autocomplete="one-time-code"]').fill('123456');
  await page.locator('input[autocomplete="one-time-code"]').press('Enter');
  await page.waitForURL('**/auth/account');
  // As a sign-in without MFA leaves it
  await page.evaluate(() =>
    sessionStorage.setItem('mfa-setup-reminder', 'demo@example.com'),
  );

  await page.getByRole('button', { name: 'Sign out' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Sign out' });
  await dialog.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL((url) => url.pathname === '/');
  // Through links, not a reload, which would forget the address anyway
  await page
    .getByRole('link', { name: 'Sign-in and MFA', exact: true })
    .click();
  await page.waitForURL('**/auth');
  await page.getByRole('link', { name: 'Login', exact: true }).click();
  await page.waitForURL('**/login');

  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveValue('');
  expect(
    await page.evaluate(() => sessionStorage.getItem('mfa-setup-reminder')),
  ).toBeNull();
});

test('Sign-out of a session the API has already ended: out all the same, and the login form is empty', async ({
  page,
  pageErrors,
}) => {
  pageErrors.expect(/status of 401 .*\/api\/logout/);
  await gotoHydrated(page, '/login');
  await page.getByRole('textbox', { name: 'Email' }).fill('demo@example.com');
  await page.locator('input[name="password"]').fill('secret');
  await page.locator('input[name="password"]').press('Enter');
  await page.waitForURL('**/two-factor-authentication');
  await page.locator('input[autocomplete="one-time-code"]').fill('123456');
  await page.locator('input[autocomplete="one-time-code"]').press('Enter');
  await page.waitForURL('**/auth/account');
  await page.evaluate(() =>
    sessionStorage.setItem('mfa-setup-reminder', 'demo@example.com'),
  );
  await page.context().clearCookies({ name: 'demo-session' });

  await page.getByRole('button', { name: 'Sign out' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Sign out' });
  await dialog.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL((url) => url.pathname === '/');

  await expect(dialog).toBeHidden();
  await expect(page.getByText('Unauthenticated.')).toHaveCount(0);
  expect(
    await page.evaluate(() => sessionStorage.getItem('mfa-setup-reminder')),
  ).toBeNull();
  await page
    .getByRole('link', { name: 'Sign-in and MFA', exact: true })
    .click();
  await page.waitForURL('**/auth');
  await page.getByRole('link', { name: 'Login', exact: true }).click();
  await page.waitForURL('**/login');
  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveValue('');
});

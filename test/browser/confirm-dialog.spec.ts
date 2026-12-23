import type { Page } from '@playwright/test';
import { expect, test } from './test';
import {
  focusStop,
  focusWalk,
  gotoHydrated,
  inertElements,
  runAxe,
} from './helpers';
import { layoutFaults } from './layout';

/** The page's status line with a result; other components have a status too */
const result = (page: Page, text: string) =>
  page.getByRole('status').filter({ hasText: text });

/** Resolves once the open dialog has faded in: axe reads colours mid-fade */
const opened = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll('dialog[open]')].flatMap((dialog) =>
        dialog.getAnimations({ subtree: true }).map((a) => a.finished),
      ),
    ).then(() => undefined),
  );

test('ConfirmDialog: focus starts on Cancel, Tab stays inside, Cancel returns focus', async ({
  page,
}) => {
  await gotoHydrated(page, '/confirm-dialog');
  const trigger = page.getByRole('button', { name: 'Delete the report' });
  const dialog = page.getByRole('alertdialog', { name: 'Delete the report?' });

  await trigger.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();

  for (const reverse of [false, true]) {
    const stops = await focusWalk(page, 8, { reverse, within: dialog });
    expect(stops.filter((stop) => !stop.inside)).toEqual([]);
  }

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(result(page, 'Plain: cancelled')).toBeVisible();
  expect(await inertElements(page)).toEqual([]);
});

test('ConfirmDialog: Escape cancels and returns focus', async ({ page }) => {
  await gotoHydrated(page, '/confirm-dialog');
  const trigger = page.getByRole('button', { name: 'Delete the report' });
  const dialog = page.getByRole('alertdialog', { name: 'Delete the report?' });

  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(result(page, 'Plain: cancelled')).toBeVisible();
});

test('ConfirmDialog: a confirmed delete moves focus to the list heading, the other list untouched', async ({
  page,
}) => {
  await gotoHydrated(page, '/confirm-dialog');
  const fruit = page.getByRole('region', { name: 'Fruit' });
  const vegetables = page.getByRole('region', { name: 'Vegetables' });

  await fruit.getByRole('button', { name: 'Delete Pear' }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Delete Pear?' });
  await dialog.getByRole('button', { name: 'Delete' }).click();

  await expect(dialog).toBeHidden();
  await expect(fruit.getByRole('heading', { name: 'Fruit' })).toBeFocused();
  await expect(fruit.getByRole('listitem')).toHaveText(['Apple', 'Plum']);
  await expect(vegetables.getByRole('listitem')).toHaveText([
    'Leek',
    'Carrot',
    'Kale',
  ]);
});

test('ConfirmDialog: the challenge starts in its field with autofocus and waits for the digit', async ({
  page,
}) => {
  await gotoHydrated(page, '/confirm-dialog');
  await page.getByRole('switch', { name: 'Start focus in the field' }).click();
  await page.getByRole('button', { name: 'Delete the project' }).click();
  const dialog = page.getByRole('alertdialog', {
    name: 'Delete the project?',
  });
  const field = dialog.getByRole('spinbutton', { name: 'Confirm number' });
  const confirm = dialog.getByRole('button', { name: 'Delete' });

  await expect(field).toBeFocused();
  await expect(confirm).toBeDisabled();

  const digit = (await dialog.innerText()).match(/Type (\d)/)![1]!;
  await field.fill(digit === '9' ? '1' : '9');
  await expect(dialog.getByText(`is not ${digit}.`)).toBeVisible();
  await expect(confirm).toBeDisabled();
  await field.fill(digit);
  await expect(dialog.getByText(`is not ${digit}.`)).toBeHidden();
  await expect(confirm).toBeEnabled();
  await field.press('Enter');

  await expect(dialog).toBeHidden();
  await expect(result(page, 'Challenge: confirmed')).toBeVisible();
});

test('ConfirmDialog: over an open Dialog, focus returns into that dialog', async ({
  page,
}) => {
  await gotoHydrated(page, '/confirm-dialog');
  await page.getByRole('button', { name: 'Open the finding' }).click();
  const finding = page.getByRole('dialog', { name: 'Finding' });
  await expect(finding).toBeVisible();

  const trigger = finding.getByRole('button', { name: 'Delete report.pdf' });
  await trigger.click();
  const confirm = page.getByRole('alertdialog', {
    name: 'Delete report.pdf?',
  });
  await expect(confirm).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(confirm).toBeHidden();
  await expect(finding).toBeVisible();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expect(confirm).toBeHidden();
  await expect(finding).toBeVisible();
  await expect
    .poll(async () => (await focusStop(page, finding)).inside)
    .toBe(true);
  await expect(finding.getByRole('listitem')).toHaveText(['screenshot.png']);
});

test('ConfirmDialog: while the action runs there is no way out, at 320px too', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  // The demo's action is a timer of 2s: held here, so the test settles it
  await page.addInitScript(() => {
    const timeout = window.setTimeout.bind(window);
    window.setTimeout = ((run: TimerHandler, ms?: number) => {
      if (ms !== 2000) return timeout(run, ms);
      Object.assign(window, { settleAction: run });
      return 0;
    }) as typeof window.setTimeout;
  });
  await gotoHydrated(page, '/confirm-dialog');
  await page.getByRole('button', { name: 'Archive the course (slow)' }).click();
  const dialog = page.getByRole('alertdialog', {
    name: 'Archive the course?',
  });
  await page.evaluate(() => {
    document.addEventListener(
      'close',
      () => (document.body.dataset.closed = 'true'),
      true,
    );
  });
  await dialog.getByRole('button', { name: 'Archive' }).click();

  for (const name of ['Cancel', 'Close']) {
    const button = dialog.getByRole('button', { name });
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await button.focus();
    await expect(button).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    await button.click({ force: true });
  }
  await page.mouse.click(5, 5);
  expect(await layoutFaults(page)).toEqual([]);

  // Chrome closes a native dialog on the second Escape without a click or key between
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).toHaveAttribute('data-closed', 'true');
  await expect(dialog).toBeVisible();
  await expect
    .poll(async () => (await focusStop(page, dialog)).inside)
    .toBe(true);
  await expect(result(page, 'Slow:')).toBeHidden();

  await page.evaluate(() =>
    (window as unknown as { settleAction: () => void }).settleAction(),
  );
  await expect(result(page, 'Slow: confirmed')).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Archive the course (slow)' }),
  ).toBeFocused();
});

test('ConfirmDialog: a failed action keeps the dialog, focus on the error, then cancel or retry', async ({
  page,
}) => {
  await gotoHydrated(page, '/confirm-dialog');
  const trigger = page.getByRole('button', {
    name: 'Delete the client (fails once)',
  });
  const dialog = page.getByRole('alertdialog', { name: 'Delete the client?' });
  const confirm = dialog.getByRole('button', { name: 'Delete' });
  const cancel = dialog.getByRole('button', { name: 'Cancel' });
  const error = dialog.getByRole('alert');

  await trigger.click();
  await confirm.click();
  await expect(error).toHaveText('This client still has open audits.');
  await expect(error).toBeFocused();
  await expect(cancel).not.toHaveAttribute('aria-disabled');
  await expect(result(page, 'Failing:')).toBeHidden();
  await cancel.click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(result(page, 'Failing: cancelled')).toBeVisible();

  await trigger.click();
  await confirm.click();
  await expect(error).toBeFocused();
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(result(page, 'Failing: confirmed')).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme });

    test('ConfirmDialog: no axe violations while open, with the challenge and an error', async ({
      page,
    }) => {
      await gotoHydrated(page, '/confirm-dialog');

      await page.getByRole('button', { name: 'Delete the project' }).click();
      const challenge = page.getByRole('alertdialog', {
        name: 'Delete the project?',
      });
      await expect(challenge).toBeVisible();
      await challenge.getByRole('spinbutton').fill('0');
      await opened(page);
      expect(await runAxe(page)).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(challenge).toBeHidden();

      await page
        .getByRole('button', { name: 'Delete the client (fails once)' })
        .click();
      const failing = page.getByRole('alertdialog', {
        name: 'Delete the client?',
      });
      await failing.getByRole('button', { name: 'Delete' }).click();
      await expect(failing.getByRole('alert')).toHaveText(
        'This client still has open audits.',
      );
      await opened(page);
      expect(await runAxe(page)).toEqual([]);
    });
  });
}

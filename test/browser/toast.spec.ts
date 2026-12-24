// WCAG 2.2.1. The timer is a CSS animation, which page.clock does not drive:
// the tests move it on to just before its end.
import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { focusStop, gotoHydrated, tabKey } from './helpers';

test.use({ reducedMotion: 'reduce' });

const toasts = (page: Page) => page.locator('#teleports [aria-live] section');

async function addToast(page: Page) {
  await gotoHydrated(page, '/text');
  await page
    .getByRole('button', { name: 'Add Toast with a 5s timeout' })
    .click();
  await page.mouse.move(0, 0);
  await expect(toasts(page)).toHaveCount(1);
}

async function almostRunOut(page: Page, msLeft: number) {
  await page.evaluate((msLeft) => {
    const timer = document
      .getAnimations()
      .find(
        (animation) =>
          animation instanceof CSSAnimation &&
          animation.animationName === 'cardan-scale-x' &&
          animation.effect instanceof KeyframeEffect &&
          !!animation.effect.target?.closest('#teleports'),
      );
    if (!timer) throw new Error('The toast has no timer');
    timer.currentTime =
      Number(timer.effect!.getComputedTiming().endTime) - msLeft;
  }, msLeft);
}

async function expectToWait(page: Page) {
  // Only a wait shows that nothing happens
  await almostRunOut(page, 200);
  await page.waitForTimeout(1000);
  await expect(toasts(page)).toHaveCount(1);
}

test('a toast waits while the pointer is over it, and hides after it leaves', async ({
  page,
}) => {
  await addToast(page);

  await toasts(page).hover();
  await expectToWait(page);

  await page.mouse.move(0, 0);
  await expect(toasts(page)).toHaveCount(0);
});

test('a toast waits while focus is in it, and hides after focus leaves', async ({
  page,
}) => {
  await addToast(page);
  const close = toasts(page).getByRole('button', { name: 'Close' });

  await close.focus();
  await expectToWait(page);
  await expect(close).toBeFocused();

  await page.keyboard.press(tabKey(page, { reverse: true }));
  expect((await focusStop(page, toasts(page))).inside).toBe(false);
  await expect(toasts(page)).toHaveCount(0);
});

const keepClosedToastsForTheNextKeyPress = (page: Page) =>
  page.addStyleTag({ content: ':root { --duration-md: 3s; }' });

test.describe('with the leave transition playing', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('closing the focused toast moves focus to the next, the one before, then back where it came from', async ({
    page,
  }) => {
    await gotoHydrated(page, '/text');
    await keepClosedToastsForTheNextKeyPress(page);
    const origin = page.getByRole('button', { name: 'Add Toast that stays' });
    for (let count = 1; count <= 3; count++) {
      await origin.click();
      await expect(toasts(page)).toHaveCount(count);
    }
    const close = (index: number) =>
      toasts(page).nth(index).getByRole('button', { name: 'Close' });

    await origin.focus();
    await close(1).focus();
    await page.keyboard.press('Enter');
    await expect(close(2)).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(close(0)).toBeFocused();
    await expect(toasts(page)).toHaveCount(3);

    await page.keyboard.press('Enter');
    await expect(origin).toBeFocused();
    await expect(toasts(page)).toHaveCount(3);

    await expect(toasts(page)).toHaveCount(0);
    await expect(origin).toBeFocused();
  });
});

import type { Page } from '@playwright/test';
import { expect, test } from './test';
import {
  focusStop,
  gotoHydrated,
  inertElements,
  skipLinkLanding,
} from './helpers';

test('SkipLink: the first Tab stop, in view when focused, moves focus to main', async ({
  page,
}) => {
  await gotoHydrated(page, '/buttons');
  const skipLink = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skipLink).not.toBeInViewport();

  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport({ ratio: 1 });

  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});

const focusOutline = (page: Page) =>
  page.evaluate(() => {
    const style = getComputedStyle(document.activeElement!);
    return {
      id: document.activeElement!.id,
      style: style.outlineStyle,
      width: style.outlineWidth,
      color: style.outlineColor,
      bodyBackground: getComputedStyle(document.body).backgroundColor,
    };
  });

async function skipToMain(page: Page) {
  await gotoHydrated(page, '/buttons');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme });

    test('SkipLink: its target shows no focus ring, as the shell after a navigation', async ({
      page,
    }) => {
      await skipToMain(page);

      expect(await focusOutline(page)).toMatchObject({
        id: 'main',
        style: 'solid',
        width: '1px',
        color: 'rgba(0, 0, 0, 0)',
      });
    });
  });
}

test.describe('forced colors', () => {
  test.use({ forcedColors: 'active' });

  test('SkipLink: its target shows an outline', async ({ page }) => {
    await skipToMain(page);

    const outline = await focusOutline(page);
    expect(outline).toMatchObject({ id: 'main', style: 'solid' });
    expect(outline.color).not.toBe('rgba(0, 0, 0, 0)');
    expect(outline.color).not.toBe(outline.bodyBackground);
  });
});

test('a link in the page moves focus to the top of the new page, and its title is announced', async ({
  page,
}) => {
  await gotoHydrated(page, '/layout');

  await page
    .getByRole('main')
    .getByRole('link', { name: 'error page', exact: true })
    .focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/error-page$/);

  await expect(page.locator('.app-shell')).toBeFocused();
  await expect(page.locator('.nuxt-route-announcer')).toHaveText(
    'Error page | Cardan UI',
  );
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to main content' }),
  ).toBeFocused();
});

test('MobileMenu: after a link in it, focus is at the top of the new page, not on the Menu button', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await gotoHydrated(page, '/buttons');
  const menuButton = page
    .getByRole('banner')
    .getByRole('button', { name: 'Menu', exact: true });
  const menu = page.getByRole('dialog', { name: 'Mobile menu' });

  await menuButton.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toBeVisible();

  await menu.getByRole('link', { name: 'Colors', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/colors$/);
  await expect(menu).toBeHidden();

  await expect.poll(async () => (await focusStop(page)).onBody).toBe(false);
  await expect(menuButton).not.toBeFocused();
  expect(await inertElements(page)).toEqual([]);
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to main content' }),
  ).toBeFocused();
});

test("MobileMenu: the browser's Back button closes it, and focus is at the top of the page it returns to", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await gotoHydrated(page, '/buttons');
  const menuButton = page
    .getByRole('banner')
    .getByRole('button', { name: 'Menu', exact: true });
  const menu = page.getByRole('dialog', { name: 'Mobile menu' });

  await menuButton.click();
  await menu.getByRole('link', { name: 'Colors', exact: true }).click();
  await expect(page).toHaveURL(/\/colors$/);
  await expect(menu).toBeHidden();

  await menuButton.click();
  await expect(menu).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/buttons$/);
  await expect(menu).toBeHidden();

  await expect.poll(async () => (await focusStop(page)).onBody).toBe(false);
  await expect(menuButton).not.toBeFocused();
  expect(await inertElements(page)).toEqual([]);
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to main content' }),
  ).toBeFocused();
});

test('Dialog: after a link in it that closes it, focus is at the top of the new page, not on its opener', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  const trigger = page.getByRole('button', { name: 'Open search dialog' });
  const dialog = page.getByRole('dialog', { name: 'Search results' });

  await trigger.click();
  await expect(dialog).toBeVisible();

  await dialog.getByRole('link', { name: 'Search result' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/dialog\/results$/);
  await expect(dialog).toBeHidden();

  await expect
    .poll(() =>
      page.evaluate(() => {
        const active = document.activeElement;
        return (
          !!active &&
          active !== document.body &&
          active.contains(document.getElementById('main'))
        );
      }),
    )
    .toBe(true);
  await expect(trigger).not.toBeFocused();
  expect(await inertElements(page)).toEqual([]);
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to main content' }),
  ).toBeFocused();
});

test("AppMain: the skip link lands on it, and on a page's own target once claimed, without a ring", async ({
  page,
}) => {
  await gotoHydrated(page, '/layout');
  const skipLink = page.getByRole('link', { name: 'Skip to main content' });
  const main = page.getByRole('main', { name: 'Main content' });
  const box = page.getByText('lands here', { exact: false });

  await skipLink.focus();
  await page.keyboard.press('Enter');
  await expect(main).toBeFocused();
  expect(await focusOutline(page)).toMatchObject({
    id: 'main',
    color: 'rgba(0, 0, 0, 0)',
  });

  await page
    .getByRole('switch', { name: "The box below is the skip link's target" })
    .check();
  await expect(box).toBeVisible();
  await expect(page.locator('[id="main"]')).toHaveCount(1);
  await expect(main).not.toHaveAttribute('id');

  await skipLink.focus();
  await page.keyboard.press('Enter');
  const target = page.locator('[id="main"]');
  await expect(target).toBeFocused();
  await expect(target).toContainText('lands here');
  expect(await focusOutline(page)).toMatchObject({
    id: 'main',
    color: 'rgba(0, 0, 0, 0)',
  });
});

test('skipLinkLanding: names the repeated navigation the skip link did not pass', async ({
  page,
}) => {
  await gotoHydrated(page, '/layout');
  expect(await skipLinkLanding(page)).toEqual({ landed: true, notSkipped: [] });

  // A trail at the top of main, as a page that forgot its SkipTarget has it
  await page.evaluate(() => {
    const trail = document.createElement('nav');
    trail.setAttribute('aria-label', 'Breadcrumb');
    trail.setAttribute('data-skip-past', '');
    trail.textContent = 'Home';
    const own = document.createElement('p');
    own.className = 'own-trail';
    own.textContent = 'Docs';
    document.querySelector('main')!.prepend(trail, own);
  });
  expect(await skipLinkLanding(page, { repeated: '.own-trail' })).toEqual({
    landed: true,
    notSkipped: ['Breadcrumb', 'p'],
  });

  // Past it once the page's own content is the target
  await page
    .getByRole('switch', { name: "The box below is the skip link's target" })
    .check();
  expect(await skipLinkLanding(page, { repeated: '.own-trail' })).toEqual({
    landed: true,
    notSkipped: [],
  });
});

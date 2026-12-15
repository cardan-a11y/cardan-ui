import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated, sideScroll, skipLinkLanding, tabKey } from './helpers';

/** /nav-tabs: Overview (exact), Findings with a count, Report disabled */
const nav = (page: Page) => page.getByRole('navigation', { name: 'Audit' });
const link = (page: Page, name: string) =>
  nav(page).getByRole('link', { name });

test.describe('NavTabs', () => {
  test('the skip link lands past the row, on the page’s content', async ({
    page,
  }) => {
    await gotoHydrated(page, '/nav-tabs/findings');
    expect(await skipLinkLanding(page)).toEqual({
      landed: true,
      notSkipped: [],
    });

    // The next Tab stop is in the content, not in the row
    await page.keyboard.press(tabKey(page));
    await expect(
      page.getByRole('link', { name: 'Text contrast in the footer' }),
    ).toBeFocused();
  });

  test('every enabled link is a Tab stop, the disabled one is not, and the arrow keys move nothing', async ({
    page,
  }) => {
    await gotoHydrated(page, '/nav-tabs/findings');
    const overview = link(page, 'Overview');
    const findings = link(page, 'Findings 3');

    await overview.focus();
    await page.keyboard.press('ArrowRight');
    await expect(overview).toBeFocused();

    await page.keyboard.press(tabKey(page));
    await expect(findings).toBeFocused();
    await expect(findings).toHaveAttribute('aria-current', 'page');

    // Report is disabled: Tab leaves the row
    await page.keyboard.press(tabKey(page));
    await expect(nav(page).locator(':focus')).toHaveCount(0);
  });

  test('the current item stays marked on a page under it', async ({ page }) => {
    await gotoHydrated(page, '/nav-tabs/findings/contrast');

    await expect(link(page, 'Findings 3')).toHaveAttribute(
      'aria-current',
      'true',
    );
    await expect(link(page, 'Overview')).not.toHaveAttribute('aria-current');
  });

  test('the row wraps at 320px, and nothing overflows', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await gotoHydrated(page, '/nav-tabs');

    const navBox = (await nav(page).boundingBox())!;
    const tops = new Set<number>();
    for (const item of await nav(page).getByRole('link').all()) {
      const box = (await item.boundingBox())!;
      tops.add(Math.round(box.y));
      expect(box.x).toBeGreaterThanOrEqual(navBox.x - 0.5);
      expect(box.x + box.width).toBeLessThanOrEqual(
        navBox.x + navBox.width + 0.5,
      );
    }
    expect(tops.size).toBeGreaterThan(1);
    expect(await sideScroll(page)).toBe(0);
  });
});

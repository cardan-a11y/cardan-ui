import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated, lineContrast, sideScroll } from './helpers';

/**
 * Divider on /divider: with `collapse` a line that separates nothing is not
 * drawn (first or last of its parent, or after another Divider), a CSS rule
 * only a browser shows; without it every line shows. And `bleed` reaches the
 * card's edges without a side scroll. Divider draws its own line, without the
 * template's `:where(hr)`, and forced colors draw it, on AuthPage's frame too,
 * as they draw a bare `hr` with the template's rule.
 */
const region = (page: Page, name: string) =>
  page.getByRole('region', { name, exact: true });

/** Whether each of the region's two lines is drawn, in order */
const drawn = (page: Page, name: string) =>
  region(page, name)
    .locator('hr')
    .evaluateAll((lines) =>
      lines.map((line) => line.getBoundingClientRect().height > 0),
    );

const toggle = (page: Page, name: string) =>
  page.getByRole('checkbox', { name, exact: true }).click();

test.describe('Divider', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/divider');
  });

  test('with collapse: drawn between two sections', async ({ page }) => {
    expect(await drawn(page, 'With collapse')).toEqual([true, true]);
  });

  test('with collapse: not drawn as the first or the last element', async ({
    page,
  }) => {
    await toggle(page, 'Profile');
    await expect
      .poll(() => drawn(page, 'With collapse'))
      .toEqual([false, true]);

    await toggle(page, 'Profile');
    await toggle(page, 'Delete account');
    await expect
      .poll(() => drawn(page, 'With collapse'))
      .toEqual([true, false]);
  });

  test('with collapse: not drawn as the second of two in a row', async ({
    page,
  }) => {
    await toggle(page, 'Notifications');
    await expect
      .poll(() => drawn(page, 'With collapse'))
      .toEqual([true, false]);
  });

  test('with collapse: drawn again when the section next to it is', async ({
    page,
  }) => {
    await toggle(page, 'Profile');
    await toggle(page, 'Notifications');
    await expect
      .poll(() => drawn(page, 'With collapse'))
      .toEqual([false, false]);

    await toggle(page, 'Notifications');
    await expect
      .poll(() => drawn(page, 'With collapse'))
      .toEqual([false, true]);
    await toggle(page, 'Profile');
    await expect.poll(() => drawn(page, 'With collapse')).toEqual([true, true]);
  });

  test('without collapse: drawn first, last and twice in a row', async ({
    page,
  }) => {
    for (const section of ['Profile', 'Notifications', 'Delete account']) {
      await toggle(page, section);
      await expect
        .poll(() => drawn(page, 'Without collapse'))
        .toEqual([true, true]);
      await toggle(page, section);
    }
  });

  test('draws its own 1px line without the template’s hr rule', async ({
    page,
  }) => {
    // Takes the template's :where(hr) out of the page; the browser's own hr
    // would then be an inset border of 1px on each side, 2px high
    const removed = await page.evaluate(() => {
      let count = 0;
      for (const sheet of [...document.styleSheets]) {
        const rules = [...sheet.cssRules];
        for (let i = rules.length - 1; i >= 0; i--) {
          const rule = rules[i];
          if (
            rule instanceof CSSStyleRule &&
            rule.selectorText === ':where(hr)'
          ) {
            sheet.deleteRule(i);
            count++;
          }
        }
      }
      return count;
    });
    expect(removed).toBeGreaterThan(0);

    const line = await region(page, 'With collapse')
      .locator('hr')
      .first()
      .evaluate((hr) => {
        const style = getComputedStyle(hr);
        return {
          height: hr.getBoundingClientRect().height,
          top: style.borderTopStyle,
          bottom: parseFloat(style.borderBottomWidth),
        };
      });
    expect(line).toEqual({ height: 1, top: 'solid', bottom: 0 });
  });

  test('forced colors draw the line, also on AuthPage’s frame', async ({
    page,
  }) => {
    const dividers = page.locator('hr.cardan-divider');
    await page.emulateMedia({ forcedColors: 'active' });
    expect(await lineContrast(dividers)).toBeGreaterThanOrEqual(3);

    await gotoHydrated(page, '/forgot-password');
    expect(await lineContrast(dividers)).toBeGreaterThanOrEqual(3);
  });

  test('forced colors draw a bare hr, the main.css template’s', async ({
    page,
  }) => {
    await page.evaluate(() => {
      const hr = document.createElement('hr');
      hr.id = 'bare-hr';
      document.querySelector('main')!.prepend(hr);
    });
    await page.emulateMedia({ forcedColors: 'active' });
    expect(await lineContrast(page.locator('#bare-hr'))).toBeGreaterThanOrEqual(
      3,
    );
  });

  test('bleed: the line reaches the card’s edges, also at 320px without a side scroll', async ({
    page,
  }) => {
    const card = page.locator('.divider-demo-live');
    const line = card.locator('hr');
    const edges = () =>
      card.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const border = parseFloat(getComputedStyle(element).borderLeftWidth);
        const hr = element.querySelector('hr')!.getBoundingClientRect();
        return {
          start: Math.round(hr.left - (box.left + border)),
          end: Math.round(box.right - border - hr.right),
        };
      });

    // Without bleed the line stops at the padding
    expect((await edges()).start).toBeGreaterThan(0);

    await page.getByRole('checkbox', { name: 'bleed', exact: true }).click();
    await expect.poll(edges).toEqual({ start: 0, end: 0 });
    await expect(line).toBeVisible();

    await page.setViewportSize({ width: 320, height: 720 });
    await expect.poll(edges).toEqual({ start: 0, end: 0 });
    expect(await sideScroll(page)).toBe(0);
  });
});

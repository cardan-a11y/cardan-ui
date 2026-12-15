import type { Locator } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated, sideScroll, tabKey } from './helpers';

/** The header's edges, its container's content edge and the element after it */
function measure(heading: Locator, container: 'parent' | 'main') {
  return heading.evaluate((element, container) => {
    const header = element.closest(
      '.cardan-page-header, .cardan-section-header',
    )!;
    const box = (
      container === 'main' ? header.closest('main') : header.parentElement
    )!;
    const boxStyle = getComputedStyle(box);
    const next = header.nextElementSibling;

    return {
      headingTop: element.getBoundingClientRect().top,
      contentTop:
        box.getBoundingClientRect().top +
        parseFloat(boxStyle.borderTopWidth) +
        parseFloat(boxStyle.paddingTop),
      gap: next
        ? next.getBoundingClientRect().top -
          header.getBoundingClientRect().bottom
        : null,
    };
  }, container);
}

async function top(locator: Locator) {
  return (await locator.boundingBox())!.y;
}

test.describe('PageHeader', () => {
  test('its title and buttons share a top edge, with only the padding of main above', async ({
    page,
  }) => {
    await gotoHydrated(page, '/page-header/example');
    const title = page.getByRole('heading', {
      level: 1,
      name: 'Audit of example.com',
    });

    const { headingTop, contentTop } = await measure(title, 'main');
    expect(headingTop).toBeCloseTo(contentTop, 0);

    const buttons = page
      .getByRole('main')
      .getByRole('button', { name: /^(Download|Start the audit)$/ });
    await expect(buttons).toHaveCount(2);
    for (const button of await buttons.all()) {
      expect(await top(button)).toBeCloseTo(headingTop, 0);
    }
  });

  test('keeps the same space above a MarkdownPreview, an EmptyMessage and a list', async ({
    page,
  }) => {
    const gaps = [];
    for (const follows of ['markdown', 'empty', 'list']) {
      await gotoHydrated(page, `/page-header/example?follows=${follows}`);
      const title = page.getByRole('heading', { level: 1 });
      gaps.push((await measure(title, 'main')).gap!);
    }

    expect(gaps[0]).toBeGreaterThan(0);
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]!, 0);
  });

  test('puts its buttons under the title at 320px, and nothing overflows', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    for (const route of ['/page-header/example', '/page-header']) {
      await gotoHydrated(page, route);
      const title = (await page
        .getByRole('heading', { level: 1 })
        .boundingBox())!;
      const firstAction = page
        .getByRole('main')
        .getByRole('button')
        .or(page.getByRole('main').getByRole('link'))
        .first();
      const action = (await firstAction.boundingBox())!;

      expect(action.y, route).toBeGreaterThanOrEqual(title.y + title.height);
      expect(action.x, route).toBeCloseTo(title.x, 0);
      expect(await sideScroll(page), route).toBe(0);
    }
  });
});

test.describe('SectionHeader', () => {
  test('its heading and buttons share a top edge', async ({ page }) => {
    await gotoHydrated(page, '/page-header');
    const heading = page.getByRole('heading', { name: 'Report of 12 March' });
    const card = page.locator('section', { has: heading });
    const headingTop = await top(heading);

    const buttons = card.getByRole('button', { name: /^(Props|Download)$/ });
    await expect(buttons).toHaveCount(2);
    for (const button of await buttons.all()) {
      expect(await top(button)).toBeCloseTo(headingTop, 0);
    }
  });

  test('keeps the same space above a MarkdownPreview, an EmptyMessage and a list, with only the padding of its box above', async ({
    page,
  }) => {
    await gotoHydrated(page, '/page-header');

    const gaps = [];
    for (const name of [
      'Above a MarkdownPreview',
      'Above an EmptyMessage',
      'Above a list',
    ]) {
      const { headingTop, contentTop, gap } = await measure(
        page.getByRole('heading', { level: 3, name }),
        'parent',
      );
      expect(headingTop, name).toBeCloseTo(contentTop, 0);
      gaps.push(gap!);
    }

    expect(gaps[0]).toBeGreaterThan(0);
    for (const gap of gaps) expect(gap).toBeCloseTo(gaps[0]!, 0);
  });

  test('puts its buttons under the heading at 320px, and nothing overflows', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await gotoHydrated(page, '/page-header');
    const heading = page.getByRole('heading', { name: 'Report of 12 March' });
    const box = (await heading.boundingBox())!;
    const download = (await page
      .getByRole('button', { name: 'Download' })
      .boundingBox())!;

    expect(download.y).toBeGreaterThanOrEqual(box.y + box.height);
    expect(await sideScroll(page)).toBe(0);
  });

  test('with align-items center, centres its buttons on the heading', async ({
    page,
  }) => {
    await gotoHydrated(page, '/page-header');
    const heading = page.getByRole('heading', { name: 'Report of 12 March' });
    const card = page.locator('section', { has: heading });
    await card.getByRole('button', { name: 'Props' }).click();
    await page.getByLabel('align-items').selectOption('center');
    await page.keyboard.press('Escape');

    const box = (await heading.boundingBox())!;
    const download = (await card
      .getByRole('button', { name: 'Download' })
      .boundingBox())!;
    expect(download.y + download.height / 2).toBeCloseTo(
      box.y + box.height / 2,
      0,
    );
  });

  test('focus() moves focus to a focusable heading, after its before slot in the Tab order', async ({
    page,
  }) => {
    await gotoHydrated(page, '/page-header');
    const heading = page.getByRole('heading', { name: 'Report of 12 March' });
    await page
      .getByRole('button', { name: 'Move focus to the report' })
      .click();
    await expect(heading).toBeFocused();

    await page.keyboard.press(tabKey(page, { reverse: true }));
    await expect(
      page.getByRole('link', { name: 'Link to the report of 12 March' }),
    ).toBeFocused();
    await page.keyboard.press(tabKey(page));
    await expect(
      page
        .locator('section', { has: heading })
        .getByRole('button', { name: 'Props' }),
    ).toBeFocused();
  });
});

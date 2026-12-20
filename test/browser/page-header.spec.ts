import type { Locator, Page } from '@playwright/test';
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

/** A select of the open props popover; each header's popover has its own */
function prop(page: Page, label: string) {
  return page.getByLabel(label, { exact: true }).filter({ visible: true });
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

  test('with align-items center, centres its buttons on the title and its description', async ({
    page,
  }) => {
    await gotoHydrated(page, '/page-header');
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Props' })
      .first()
      .click();
    await prop(page, 'align-items').selectOption('center');
    await page.keyboard.press('Escape');

    const title = (await page
      .getByRole('heading', { level: 1 })
      .boundingBox())!;
    const description = (await page
      .getByText('PageHeader is the title row of a page')
      .boundingBox())!;
    const action = (await page
      .getByRole('link', { name: 'The example page' })
      .boundingBox())!;
    expect(action.y + action.height / 2).toBeCloseTo(
      (title.y + description.y + description.height) / 2,
      0,
    );
  });

  test('with an icon-size taller than the title, centres the title’s first line on the icon', async ({
    page,
  }) => {
    await gotoHydrated(page, '/page-header');
    await page
      .getByRole('main')
      .getByRole('button', { name: 'Props' })
      .first()
      .click();
    await page.getByRole('checkbox', { name: 'icon', exact: true }).check();
    await prop(page, 'font-size').selectOption('lg');
    await prop(page, 'icon-size').selectOption('xxxl');
    await page.keyboard.press('Escape');

    const heading = page.getByRole('heading', { level: 1 });
    const title = (await heading.boundingBox())!;
    const icon = (await heading
      .locator('xpath=preceding-sibling::*[1]')
      .boundingBox())!;
    const lineHeight = await heading.evaluate((element) =>
      parseFloat(getComputedStyle(element).lineHeight),
    );

    expect(icon.height).toBeGreaterThan(lineHeight);
    expect(title.height).toBeCloseTo(lineHeight, 0);
    expect(title.y + title.height / 2).toBeCloseTo(icon.y + icon.height / 2, 0);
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

  test('leaves more space under a description than under a heading alone, and more than above the description', async ({
    page,
  }) => {
    await gotoHydrated(page, '/page-header');
    const described = page.getByRole('heading', { name: 'Report of 12 March' });
    const plain = page.getByRole('heading', { level: 3, name: 'Above a list' });
    const plainGap = (await measure(plain, 'parent')).gap!;
    const describedGap = (await measure(described, 'parent')).gap!;

    expect(describedGap).toBeGreaterThan(plainGap);

    const aboveDescription = await described.evaluate((element) => {
      const description = element
        .closest('.cardan-section-header')!
        .querySelector('.cardan-section-header-description')!;
      return (
        description.getBoundingClientRect().top -
        element.getBoundingClientRect().bottom
      );
    });
    expect(describedGap).toBeGreaterThan(aboveDescription);

    // A slot whose only child is a false v-if leaves the description empty
    await described.evaluate((element) =>
      element
        .closest('.cardan-section-header')!
        .querySelector('.cardan-section-header-description')!
        .replaceChildren(document.createComment('v-if')),
    );
    expect((await measure(described, 'parent')).gap).toBeCloseTo(plainGap, 0);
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

  test('with align-items center, centres its buttons on the heading and its description together', async ({
    page,
  }) => {
    await gotoHydrated(page, '/page-header');
    const heading = page.getByRole('heading', { name: 'Report of 12 March' });
    const card = page.locator('section', { has: heading });
    await card.getByRole('button', { name: 'Props' }).click();
    await prop(page, 'align-items').selectOption('center');
    await page.keyboard.press('Escape');

    const title = (await heading.boundingBox())!;
    const description = (await card
      .getByText('Twelve findings, three of them new since the last report.', {
        exact: true,
      })
      .boundingBox())!;
    const download = (await card
      .getByRole('button', { name: 'Download' })
      .boundingBox())!;
    const offCentre =
      download.y +
      download.height / 2 -
      (title.y + description.y + description.height) / 2;
    expect(Math.abs(offCentre)).toBeLessThanOrEqual(1);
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

  test('in a narrow box, keeps a short heading beside its button only with --section-header-title-basis auto', async ({
    page,
  }) => {
    await gotoHydrated(page, '/page-header');
    const headings = page.getByRole('heading', { name: 'Attachments' });
    const buttons = page.getByRole('button', { name: 'Upload file' });

    const stacked = (await headings.nth(0).boundingBox())!;
    expect(await top(buttons.nth(0))).toBeGreaterThan(
      stacked.y + stacked.height,
    );

    const row = (await headings.nth(1).boundingBox())!;
    expect(await top(buttons.nth(1))).toBeLessThan(row.y + row.height);
  });
});

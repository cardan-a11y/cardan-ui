import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated, sideScroll } from './helpers';

/** Where the list's lines are drawn, and the edges of its first and last row's content */
function linesOf(list: Locator) {
  return list.evaluate((element) => {
    const width = (el: Element, side: 'top' | 'bottom') =>
      parseFloat(getComputedStyle(el).getPropertyValue(`border-${side}-width`));
    const rows = [...element.children];
    const content = (row: Element) => {
      const range = document.createRange();
      range.selectNodeContents(row);
      return range.getBoundingClientRect();
    };
    const lineAbove = (row: Element, i: number) =>
      i === 0 ? width(element, 'top') : width(row, 'top');
    const box = element.getBoundingClientRect();
    return {
      above: rows.map(lineAbove),
      under: width(element, 'bottom') + width(rows.at(-1)!, 'bottom'),
      spaceAbove: content(rows[0]!).top - box.top - width(element, 'top'),
      spaceUnder:
        box.bottom - width(element, 'bottom') - content(rows.at(-1)!).bottom,
    };
  });
}

const section = (page: Page, name: string) =>
  page.getByRole('region', { name });

test.describe('RowList', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/row-list');
  });

  test('between: a line between the rows only, and nothing around them', async ({
    page,
  }) => {
    const list = section(page, 'In a card').getByRole('list').first();
    await expect(list.getByRole('listitem')).toHaveCount(3);
    const lines = await linesOf(list);

    expect(lines.above).toEqual([0, 1, 1]);
    expect(lines.under).toBe(0);
    expect(lines.spaceAbove).toBeLessThan(1);
    expect(lines.spaceUnder).toBeLessThan(1);
  });

  test('all: a line above every row and under the last, with space inside them', async ({
    page,
  }) => {
    const list = section(page, 'On its own').getByRole('list').first();
    await expect(list.getByRole('listitem')).toHaveCount(3);
    const lines = await linesOf(list);

    expect(lines.above).toEqual([1, 1, 1]);
    expect(lines.under).toBe(1);
    expect(lines.spaceAbove).toBeGreaterThan(4);
    expect(lines.spaceUnder).toBeGreaterThan(4);
  });

  test('between, in a Card with a coloured border: the same lines', async ({
    page,
  }) => {
    const list = section(page, 'In a card')
      .getByRole('list')
      .filter({ hasText: 'Form fields have a label' });
    await expect(list.getByRole('listitem')).toHaveCount(3);
    const lines = await linesOf(list);

    expect(lines.above).toEqual([0, 1, 1]);
    expect(lines.under).toBe(0);
  });

  test('a row wraps at 320px, its button under the title, and nothing overflows', async ({
    page,
  }) => {
    const list = section(page, 'In a card').getByRole('list').first();
    const row = list.getByRole('listitem').first();
    const link = row.getByRole('link', { name: 'Web shop and checkout' });
    const button = row.getByRole('button', { name: 'Report' });

    const wide = {
      link: (await link.boundingBox())!,
      button: (await button.boundingBox())!,
    };
    expect(wide.button.y).toBeLessThan(wide.link.y + wide.link.height);
    expect(wide.button.x).toBeGreaterThan(wide.link.x + wide.link.width);

    await page.setViewportSize({ width: 320, height: 720 });
    await expect
      .poll(async () => (await button.boundingBox())!.y)
      .toBeGreaterThan(
        (await link.boundingBox())!.y + (await link.boundingBox())!.height,
      );

    const rowBox = (await row.boundingBox())!;
    for (const item of await list.getByRole('listitem').all()) {
      const box = (await item.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(rowBox.x - 0.5);
      expect(box.x + box.width).toBeLessThanOrEqual(
        rowBox.x + rowBox.width + 0.5,
      );
      for (const part of await item.locator(':scope > *').all()) {
        const partBox = (await part.boundingBox())!;
        expect(partBox.x + partBox.width).toBeLessThanOrEqual(
          box.x + box.width + 0.5,
        );
      }
    }
    expect(await sideScroll(page)).toBe(0);
  });
});

import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { axNode, gotoHydrated, sideScroll } from './helpers';

const FONT_SIZES = [
  'xxs',
  'xs',
  'sm',
  'md',
  'lg',
  'xl',
  'xxl',
  'xxxl',
  'xxxxl',
] as const;

/** The boxes of each term and its value in a region's list */
async function pairBoxes(region: Locator) {
  const terms = region.getByRole('term');
  const values = region.getByRole('definition');
  const count = await terms.count();
  expect(count).toBeGreaterThan(0);
  await expect(values).toHaveCount(count);

  const boxes = [];
  for (let i = 0; i < count; i++) {
    boxes.push({
      term: (await terms.nth(i).boundingBox())!,
      value: (await values.nth(i).boundingBox())!,
    });
  }
  return boxes;
}

const widthRegion = (page: Page, width: 'narrow' | 'wide') =>
  page.getByRole('region', { name: `In a ${width} container` });

test.describe('DetailsList', () => {
  test('is stacked in a narrow container and in columns in a wide one', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/details-list');

    for (const { term, value } of await pairBoxes(
      widthRegion(page, 'narrow'),
    )) {
      expect(value.y).toBeGreaterThanOrEqual(term.y + term.height);
      expect(value.x).toBeCloseTo(term.x, 0);
    }

    const wide = await pairBoxes(widthRegion(page, 'wide'));
    for (const { term, value } of wide) {
      expect(value.x).toBeGreaterThan(term.x + term.width);
      expect(value.y).toBeLessThan(term.y + term.height);
    }
    for (const { term, value } of wide.slice(1)) {
      expect(term.x).toBeCloseTo(wide[0]!.term.x, 0);
      expect(value.x).toBeCloseTo(wide[0]!.value.x, 0);
    }
  });

  test('overflows nothing at 320px with a long term and a long value, at every font-size', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await gotoHydrated(page, '/details-list');
    const fontSize = page.getByRole('combobox', { name: 'font-size' });

    for (const size of FONT_SIZES) {
      await fontSize.selectOption(size);
      for (const width of ['narrow', 'wide'] as const) {
        const region = widthRegion(page, width);
        const list = (await region
          .getByRole('term')
          .first()
          .evaluate((term) => {
            const box = term.closest('dl')!.getBoundingClientRect();
            return { left: box.left, right: box.right };
          }))!;
        for (const { term, value } of await pairBoxes(region)) {
          for (const box of [term, value]) {
            expect(box.x, `${size}, ${width}`).toBeGreaterThanOrEqual(
              list.left - 0.5,
            );
            expect(box.x + box.width, `${size}, ${width}`).toBeLessThanOrEqual(
              list.right + 0.5,
            );
          }
        }
      }
      expect(await sideScroll(page), size).toBe(0);
    }
  });

  test('reads a hidden term beside its icon', async ({ page }) => {
    await gotoHydrated(page, '/details-list');
    const contact = page
      .getByRole('heading', { name: 'Contact' })
      .locator('xpath=ancestor::*[.//dl][1]');

    const terms = contact.getByRole('term');
    await expect(terms).toHaveCount(2);
    for (const [i, name] of ['Phone', 'Email'].entries()) {
      const node = await axNode(terms.nth(i));
      expect(node.ignored).toBe(false);
      expect(node.name).toBe(name);
    }
  });
});

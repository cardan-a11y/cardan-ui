import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated } from './helpers';

/** What a pointer at each corner of a box (6px inside, within a card's rounded corner) and its centre hits, as the link's name or the element */
async function hits(box: Locator) {
  await box.scrollIntoViewIfNeeded();
  return box.evaluate((element) => {
    const r = element.getBoundingClientRect();
    return [
      [r.left + 6, r.top + 6],
      [r.right - 6, r.top + 6],
      [r.left + 6, r.bottom - 6],
      [r.right - 6, r.bottom - 6],
      [r.left + r.width / 2, r.top + r.height / 2],
    ].map(([x, y]) => {
      const hit = document.elementFromPoint(x!, y!);
      return hit?.closest('a')?.textContent?.trim() ?? hit?.localName;
    });
  });
}

/** The ring the focused link draws: its own outline and that of its ::after, with the ::after's box */
function ringOf(link: Locator) {
  return link.evaluate((element) => {
    const own = getComputedStyle(element);
    const after = getComputedStyle(element, '::after');
    return {
      own: own.outlineStyle,
      style: after.outlineStyle,
      width: parseFloat(after.outlineWidth),
      offset: parseFloat(after.outlineOffset),
      box: [parseFloat(after.width), parseFloat(after.height)],
    };
  });
}

/** The border box of the element, in whole pixels */
const sizeOf = (locator: Locator) =>
  locator.evaluate((element) => {
    const r = element.getBoundingClientRect();
    return [Math.round(r.width), Math.round(r.height)];
  });

const round = ([width, height]: number[]) => [
  Math.round(width!),
  Math.round(height!),
];

test.describe('A card that is one link', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await gotoHydrated(page, '/cards');
  });

  const cards = (page: Page) =>
    page.getByRole('region', { name: 'A card that is one link' });

  test('a click anywhere on the card follows the link in its heading', async ({
    page,
  }) => {
    const card = cards(page).getByRole('listitem').first();
    const heading = card.getByRole('heading', { level: 3 });
    await expect(heading.getByRole('link')).toHaveAccessibleName(
      'Details list',
    );
    await expect(card.getByRole('link')).toHaveCount(1);
    expect(await hits(card)).toEqual(Array(5).fill('Details list'));

    const box = (await card.boundingBox())!;
    await page.mouse.click(box.x + box.width - 6, box.y + box.height - 6);
    await expect(page).toHaveURL(/\/details-list$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Details list',
    );
  });

  test('another control in the card gets its own click', async ({ page }) => {
    const card = cards(page).getByRole('listitem').nth(2);
    const save = card.getByRole('button', { name: 'Save' });
    await save.click();

    await expect(card.getByRole('button', { name: 'Saved' })).toBeVisible();
    await expect(cards(page).getByRole('status')).toHaveText(
      'Page header is saved.',
    );
    await expect(page).toHaveURL(/\/cards$/);
  });

  for (const forcedColors of ['none', 'active'] as const) {
    test(`the focus ring goes around the whole card, forced colors ${forcedColors}`, async ({
      page,
    }) => {
      await page.emulateMedia({ forcedColors });
      const card = cards(page).getByRole('listitem').nth(1);
      const link = card.getByRole('link', { name: 'Row list' });

      expect((await ringOf(link)).style).toBe('none');

      await cards(page).getByRole('link', { name: 'Details list' }).focus();
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();

      const ring = await ringOf(link);
      expect(ring.own).toBe('none');
      expect(ring.style).toBe('solid');
      expect(ring.width).toBe(2);
      expect(ring.offset).toBeGreaterThanOrEqual(0);
      expect(round(ring.box)).toEqual(await sizeOf(card));
    });
  }

  test('an icon after the link lets the click through to it', async ({
    page,
  }) => {
    const card = cards(page).getByRole('listitem').nth(3);
    await expect(card.getByRole('link')).toHaveAccessibleName('Divider');
    // @nuxt/icon's output, in the playground's CSS mask mode: a stacking context
    const icon = card.locator('.iconify');
    await icon.scrollIntoViewIfNeeded();
    expect(await hits(icon)).toContain('Divider');

    const box = (await icon.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page).toHaveURL(/\/divider$/);
  });

  test('text in the card cannot be selected with the pointer: a drag on it is a drag on the link', async ({
    page,
  }) => {
    const text = cards(page)
      .getByRole('listitem')
      .first()
      .getByText('Labels with their values');
    await text.scrollIntoViewIfNeeded();
    const box = (await text.boundingBox())!;
    await page.mouse.move(box.x + 2, box.y + 4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 4, box.y + box.height - 4, {
      steps: 10,
    });
    await page.mouse.up();

    expect(await page.evaluate(() => String(getSelection()))).toBe('');
    await expect(page).toHaveURL(/\/cards$/);
  });
});

test.describe('Card padding', () => {
  /** Where the box starts inside the card's border box, in whole pixels */
  const inset = async (card: Locator, box: Locator) =>
    box.evaluate(
      (element, cardElement) => {
        const outer = cardElement.getBoundingClientRect();
        const inner = element.getBoundingClientRect();
        return {
          start: Math.round(inner.left - outer.left),
          end: Math.round(outer.right - inner.right),
          top: Math.round(inner.top - outer.top),
        };
      },
      await card.elementHandle(),
    );

  for (const width of [320, 1280]) {
    test(`a padding prop holds at ${width}px, the default sides are 1rem under 480px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoHydrated(page, '/cards');
      const items = page
        .getByRole('region', { name: 'A card that is one link' })
        .getByRole('listitem');

      // padding 0: the picture meets the 1px border on three sides
      const imageCard = items.nth(3);
      const picture = imageCard.locator('.cards-link-art');
      await picture.scrollIntoViewIfNeeded();
      expect(await inset(imageCard, picture)).toEqual({
        start: 1,
        end: 1,
        top: 1,
      });

      // No props: 1.25rem above, 1rem at the sides under 480px, 1.5rem wider
      const plainCard = items.first();
      const heading = plainCard.getByRole('heading', { level: 3 });
      const { start, top } = await inset(plainCard, heading);
      expect(top).toBe(21);
      expect(start).toBe(width < 480 ? 17 : 25);
    });
  }
});

test.describe('A table cell that is one link', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await gotoHydrated(page, '/table');
  });

  const table = (page: Page) =>
    page
      .getByRole('region', { name: 'A cell that is one link' })
      .getByRole('table', { name: 'Components' });

  test('the link covers its cell, not the row', async ({ page }) => {
    const row = table(page).getByRole('row').nth(2);
    const cell = row.getByRole('rowheader');
    await expect(cell.getByRole('link')).toHaveAccessibleName('Row list');

    expect(await hits(cell)).toEqual(Array(5).fill('Row list'));
    expect(await hits(row.getByRole('cell'))).toEqual(Array(5).fill('td'));

    const box = (await cell.boundingBox())!;
    await page.mouse.click(box.x + box.width - 4, box.y + box.height - 4);
    await expect(page).toHaveURL(/\/row-list$/);
  });

  test('the focus ring is drawn inside the cell', async ({ page }) => {
    const cell = table(page).getByRole('row').nth(2).getByRole('rowheader');
    const link = cell.getByRole('link');
    await table(page).getByRole('link', { name: 'Details list' }).focus();
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();

    const ring = await ringOf(link);
    expect(ring.style).toBe('solid');
    expect(ring.offset).toBeLessThanOrEqual(-ring.width);
    const [width, height] = await sizeOf(cell);
    const [ringWidth, ringHeight] = round(ring.box);
    expect(ringWidth).toBe(width);
    expect(Math.abs(ringHeight! - height!)).toBeLessThanOrEqual(1);
  });
});

test.describe('A link without stretched', () => {
  test('answers the pointer on itself only, and keeps its own focus ring', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await gotoHydrated(page, '/buttons');
    const links = page
      .getByRole('region', { name: 'The current page, disabled' })
      .getByRole('link');
    const link = links.filter({ hasText: 'Cardan UI' });
    await link.scrollIntoViewIfNeeded();

    const pointer = await link.evaluate((element) => {
      const r = element.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const hit = (left: number, top: number) =>
        element.contains(document.elementFromPoint(left, top));
      return {
        onIt: hit(x, y),
        beside: [
          hit(r.left - 4, y),
          hit(r.right + 4, y),
          hit(x, r.top - 4),
          hit(x, r.bottom + 4),
        ],
      };
    });
    expect(pointer).toEqual({ onIt: true, beside: Array(4).fill(false) });

    await links.first().focus();
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    expect((await ringOf(link)).own).toBe('solid');
  });
});

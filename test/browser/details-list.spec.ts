import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { axNode, gotoHydrated, sideScroll } from './helpers';

const FONT_SIZES = ['xxs', 'xs', 'sm', 'md', 'lg', 'xl'] as const;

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

/** The list of the demo with `columns-from="20em"` */
const twentyEmList = (page: Page) =>
  page
    .getByRole('term')
    .filter({ hasText: 'Audit type' })
    .locator('xpath=ancestor::dl[1]');

/** A list's width in ems of its own font size */
const widthInEm = (list: Locator) =>
  list.evaluate(
    (dl) =>
      dl.getBoundingClientRect().width /
      parseFloat(getComputedStyle(dl).fontSize),
  );

/** Whether a list's first term stands beside its value, at a width in its own ems (`undefined`: as it is) */
async function inColumnsAt(list: Locator, em?: number) {
  await list.evaluate((dl: HTMLElement, em) => {
    dl.style.inlineSize = em === undefined ? '' : `${em}em`;
  }, em);
  const term = (await list.getByRole('term').first().boundingBox())!;
  const value = (await list.getByRole('definition').first().boundingBox())!;
  if (value.y >= term.y + term.height) {
    expect(value.x).toBeCloseTo(term.x, 0);
    return false;
  }
  expect(value.x).toBeGreaterThan(term.x + term.width);
  return true;
}

/** The font size, weight and colour of a list's first term and first value */
async function textStyles(list: Locator) {
  const styleOf = (element: Locator) =>
    element.evaluate((node) => {
      const { color, fontSize, fontWeight } = getComputedStyle(node);
      return {
        color,
        size: parseFloat(fontSize),
        weight: Number(fontWeight),
      };
    });
  return {
    term: await styleOf(list.getByRole('term').first()),
    value: await styleOf(list.getByRole('definition').first()),
  };
}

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

  test('is in columns from 24em of its own font size', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/details-list');
    const list = widthRegion(page, 'wide').locator('dl');

    expect(await inColumnsAt(list, 23.9)).toBe(false);
    expect(await inColumnsAt(list, 24)).toBe(true);
  });

  test('is in columns from 20em with columns-from="20em"', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/details-list');
    const list = twentyEmList(page);

    const em = await widthInEm(list);
    expect(em).toBeGreaterThanOrEqual(20);
    expect(em).toBeLessThan(24);
    expect(await inColumnsAt(list)).toBe(true);
    expect(await inColumnsAt(list, 19.9)).toBe(false);
    expect(await inColumnsAt(list, 20)).toBe(true);
  });

  test('keeps its terms on one line and two lists on one value edge with --details-list-term-column', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/details-list');
    const region = page.getByRole('region', {
      name: 'Subscription',
      exact: true,
    });
    const lists = region.locator('dl');
    await expect(lists).toHaveCount(2);
    const terms = region.getByRole('term');
    const short = terms.filter({ hasText: 'Subscription type' });
    const long = terms.filter({ hasText: 'calendar year' });
    const height = async (term: Locator) => (await term.boundingBox())!.height;
    const valueEdges = async () =>
      (await pairBoxes(region)).map(({ value }) => value.x);

    // The demo's `65%`: the longest term on one line, one value edge
    expect(await height(long)).toBeCloseTo(await height(short), 0);
    const [edge, ...edges] = await valueEdges();
    for (const x of edges) expect(x).toBeCloseTo(edge!, 0);

    // The default `fit-content(40%)`: it wraps, and each list sizes its own column
    for (const list of await lists.all()) {
      await list.evaluate((dl: HTMLElement) =>
        dl.style.setProperty('--details-list-term-column', 'initial'),
      );
    }
    expect(await height(long)).toBeGreaterThan((await height(short)) * 1.5);
    const fitted = await valueEdges();
    expect(fitted[2]!).toBeLessThan(fitted[0]! - 1);
  });

  test('gives its terms the look of the values in columns, grey, smaller and heavier when stacked', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/details-list');

    for (const list of [
      widthRegion(page, 'wide').locator('dl'),
      twentyEmList(page),
    ]) {
      expect(await inColumnsAt(list)).toBe(true);
      const { term, value } = await textStyles(list);
      expect(term).toEqual(value);
    }

    const stacked = await textStyles(widthRegion(page, 'narrow').locator('dl'));
    expect(stacked.term.size).toBeLessThan(stacked.value.size);
    expect(stacked.term.weight).toBeGreaterThan(stacked.value.weight);
    expect(stacked.term.color).not.toBe(stacked.value.color);
  });

  test('changes only the colour of its terms in columns with term-color="grey"', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/details-list');
    const list = page
      .getByRole('term')
      .filter({ hasText: 'Reviewer' })
      .locator('xpath=ancestor::dl[1]');

    expect(await inColumnsAt(list)).toBe(true);
    const { term, value } = await textStyles(list);
    expect(term.color).not.toBe(value.color);
    expect({ ...term, color: value.color }).toEqual(value);
  });

  test('puts its items in two halves with --details-list-columns and --details-item-column', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/details-list');
    const list = page
      .getByRole('term')
      .filter({ hasText: 'Due date' })
      .locator('xpath=ancestor::dl[1]');
    const [type, , auditor, start, due, description] = await pairBoxes(list);
    const edge = await list.evaluate((dl) => dl.getBoundingClientRect().right);

    expect(start!.term.y).toBeCloseTo(type!.term.y, 0);
    expect(start!.term.x).toBeGreaterThan(type!.value.x);
    expect(due!.term.x).toBeCloseTo(start!.term.x, 0);
    expect(description!.term.x).toBeCloseTo(type!.term.x, 0);
    expect(description!.term.y).toBeGreaterThan(
      auditor!.value.y + auditor!.value.height,
    );
    expect(description!.value.x).toBeCloseTo(type!.value.x, 0);
    expect(description!.value.x + description!.value.width).toBeCloseTo(
      edge,
      0,
    );

    await page.setViewportSize({ width: 320, height: 800 });
    const narrow = await pairBoxes(list);
    for (const { term } of narrow) {
      expect(term.x).toBeCloseTo(narrow[0]!.term.x, 0);
    }
    expect(await sideScroll(page)).toBe(0);
  });

  test('overflows nothing at 320px with a long term and a long value, at the font sizes from xxs to xl', async ({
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

  for (const width of [1280, 320]) {
    test(`with fit is as wide as its longest value, each value on one line, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoHydrated(page, '/details-list');
      const region = page.getByRole('region', { name: 'Provided by' });
      const list = region.locator('dl');
      const email = region.getByRole('link', {
        name: 'accessibility-audits@example.com',
      });

      expect(
        await email.evaluate((link) => link.getClientRects().length),
        'the lines the address takes',
      ).toBe(1);
      const [listBox, emailBox] = [
        (await list.boundingBox())!,
        (await email.boundingBox())!,
      ];
      expect(listBox.x + listBox.width).toBeCloseTo(
        emailBox.x + emailBox.width,
        0,
      );
      expect(await sideScroll(page)).toBeLessThanOrEqual(0);
    });
  }

  test('reads a hidden term beside its icon', async ({ page }) => {
    await gotoHydrated(page, '/details-list');
    const contact = page
      .getByRole('heading', { name: 'Contact', exact: true })
      .locator('xpath=ancestor::*[.//dl][1]');

    const terms = contact.getByRole('term');
    await expect(terms).toHaveCount(2);
    for (const [i, name] of ['Phone', 'Email'].entries()) {
      const node = await axNode(terms.nth(i));
      expect(node.ignored).toBe(false);
      expect(node.name).toBe(name);
    }
  });

  test('keeps an icon-only term beside its value where the other pairs stack', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/details-list');
    const region = page.getByRole('region', { name: 'Team contact' });
    const [team, ...icons] = await pairBoxes(region);

    expect(team!.value.y).toBeGreaterThanOrEqual(
      team!.term.y + team!.term.height,
    );
    expect(icons).toHaveLength(2);
    for (const { term, value } of icons) {
      expect(value.x).toBeGreaterThan(term.x + term.width);
      expect(value.y).toBeLessThan(term.y + term.height);
      expect(term.x).toBeCloseTo(team!.term.x, 0);
    }
    expect(icons[1]!.value.x).toBeCloseTo(icons[0]!.value.x, 0);
  });

  for (const width of [320, 1280]) {
    test(`lists several values of one term under each other at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoHydrated(page, '/details-list');
      const item = page
        .getByRole('heading', { name: 'Monitor', exact: true })
        .locator('xpath=ancestor::*[.//dl][1]')
        .getByRole('term')
        .filter({ hasText: 'Start URLs' })
        .locator('xpath=..');
      const term = (await item.getByRole('term').boundingBox())!;
      const values = item.getByRole('definition');
      await expect(values).toHaveCount(3);
      const boxes = await Promise.all(
        [0, 1, 2].map(async (i) => (await values.nth(i).boundingBox())!),
      );

      const [first, ...rest] = boxes;
      if (width === 320) {
        expect(first!.y).toBeGreaterThanOrEqual(term.y + term.height);
      } else {
        expect(first!.x).toBeGreaterThan(term.x + term.width);
        expect(first!.y).toBeLessThan(term.y + term.height);
      }
      let above = first!;
      for (const box of rest) {
        expect(box.x).toBeCloseTo(first!.x, 0);
        expect(box.y).toBeGreaterThan(above.y + above.height);
        above = box;
      }
    });
  }
});

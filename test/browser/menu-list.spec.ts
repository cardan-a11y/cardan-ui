import type { Locator } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated, lineContrast, settled } from './helpers';

/**
 * MenuList's lines between its groups: forced colors draw them, in a Popover
 * (/tooltip, the `menu` variant) and in the sidebar (/layout's AppSidebar).
 */
test('forced colors draw the lines of a MenuList in a Popover', async ({
  page,
}) => {
  await gotoHydrated(page, '/tooltip');
  await page.emulateMedia({ forcedColors: 'active' });
  await page.getByRole('button', { name: 'Grouped actions' }).click();
  const list = page.getByRole('navigation', { name: 'Grouped actions' });
  await expect(list).toBeVisible();

  expect(await lineContrast(list.locator('li > hr'))).toBeGreaterThanOrEqual(3);
});

test('forced colors draw the lines of a MenuList in the sidebar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoHydrated(page, '/layout');
  await page.emulateMedia({ forcedColors: 'active' });
  const list = page.getByRole('navigation', { name: 'Demo navigation' });

  expect(await lineContrast(list.locator('li > hr'))).toBeGreaterThanOrEqual(3);
});

/** Where a focus ring 2px outside the element is cut off by a clipping ancestor */
async function ringCuts(link: Locator) {
  return link.evaluate((el) => {
    const style = getComputedStyle(el);
    const grow =
      parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth);
    const r = el.getBoundingClientRect();
    const ring = {
      left: r.left - grow,
      top: r.top - grow,
      right: r.right + grow,
      bottom: r.bottom + grow,
    };
    // Float noise of the slide-in's last frame (1e-5px), not a cut
    const E = 0.01;
    const cuts: string[] = [];
    for (
      let a = el.parentElement;
      a && a !== document.body;
      a = a.parentElement
    ) {
      const s = getComputedStyle(a);
      const b = a.getBoundingClientRect();
      const left = b.left + parseFloat(s.borderLeftWidth);
      const top = b.top + parseFloat(s.borderTopWidth);
      if (s.overflowX !== 'visible') {
        if (ring.left < left - E) cuts.push(`start by ${left - ring.left}`);
        if (ring.right > left + a.clientWidth + E)
          cuts.push(`end by ${ring.right - left - a.clientWidth}`);
      }
      if (s.overflowY !== 'visible') {
        if (ring.top < top - E) cuts.push('top');
        if (ring.bottom > top + a.clientHeight + E) cuts.push('bottom');
      }
    }
    return cuts;
  });
}

/**
 * A `sidebar` item's focus ring lies outside it: AppSidebar's scroll container
 * keeps room for it at the start, also without padding of its own (Support).
 */
test('the focus ring of a sidebar item is not cut off by the sidebar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoHydrated(page, '/shell/sidebar');
  await page.addStyleTag({
    content: '.app-sidebar { --app-sidebar-padding-inline: 0px; }',
  });
  const links = page
    .getByRole('navigation', { name: 'Arrangements' })
    .getByRole('link');
  await page.keyboard.press('Shift');

  for (const link of await links.all()) {
    await link.focus();
    expect(await ringCuts(link), (await link.textContent()) ?? '').toEqual([]);
  }
});

/**
 * In the collapsed rail an item is no wider than the rail, though its hidden
 * label runs on: its ring fits inside the rail, which clips the rest.
 */
for (const width of [320, 1280]) {
  test(`the focus ring of an item in the collapsed rail is not cut off at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await gotoHydrated(page, '/layout');
    const sidebar = page.getByRole('complementary', { name: 'Demo sidebar' });
    await sidebar.getByRole('button', { name: 'Demo sidebar' }).click();
    await expect
      .poll(async () => (await sidebar.boundingBox())?.width)
      .toBe(56);
    const items = page
      .getByRole('navigation', { name: 'Demo navigation' })
      .getByRole('button');
    await page.keyboard.press('Shift');

    for (const item of await items.all()) {
      await item.focus();
      expect(await ringCuts(item), (await item.textContent()) ?? '').toEqual(
        [],
      );
    }
    // The hidden label stays the name
    await expect(items.first()).toHaveAccessibleName('Dashboard');
  });
}

/**
 * MobileMenu pads one side only: a link that runs to the dialog's other edge
 * (All-Access's nav in its slot) keeps room for its ring there, which the
 * dialog would cut off. The demos on /dialog have MobileMenu's own padding.
 */
for (const dir of ['ltr', 'rtl'])
  for (const side of ['left', 'right'])
    test(`the focus ring of an item in the ${side} MobileMenu is not cut off at 320px, ${dir}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await gotoHydrated(page, '/dialog');
      await page.evaluate((d) => (document.documentElement.dir = d), dir);
      await page.getByRole('button', { name: `Open ${side} menu` }).click();
      const menu = page
        .getByRole('dialog', { name: 'Mobile menu' })
        .and(page.locator(':visible'));
      const links = menu.getByRole('navigation').getByRole('link');
      await expect(links.first()).toBeVisible();
      await page.keyboard.press('Shift');

      for (const link of await links.all()) {
        await link.focus();
        expect(await ringCuts(link), (await link.textContent()) ?? '').toEqual(
          [],
        );
      }
      // The ring's room, not a scrollbar
      expect(await menu.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
        0,
      );
    });

test("a project's one class on a MobileMenu sets its padding, also from a stylesheet before the layer's", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoHydrated(page, '/dialog');
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.textContent = '.project-menu { --mobile-menu-padding-inline: 0px; }';
    document.head.prepend(style);
  });
  await page.getByRole('button', { name: 'Open left menu' }).click();
  const menu = page
    .getByRole('dialog', { name: 'Mobile menu' })
    .and(page.locator(':visible'));
  const link = menu.getByRole('navigation').getByRole('link').first();
  await expect(link).toBeVisible();
  await settled(page);
  const menuLeft = (await menu.boundingBox())!.x;
  const linkLeft = async () => (await link.boundingBox())!.x - menuLeft;
  const padded = await linkLeft();

  await menu.evaluate((el) => el.classList.add('project-menu'));

  expect(await linkLeft()).toBeLessThan(padded);
});

test("a project's class on a MobileMenu sets the padding at the dialog's edge, above the content and between its parts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await gotoHydrated(page, '/dialog');
  await page.addStyleTag({
    content: `.project-menu {
      --mobile-menu-padding-inline: 24px;
      --mobile-menu-padding-inline-inner: 24px;
      --mobile-menu-padding-block: 16px 48px;
      --mobile-menu-gap: 40px;
    }`,
  });
  await page.getByRole('button', { name: 'Open left menu' }).click();
  const menu = page
    .getByRole('dialog', { name: 'Mobile menu' })
    .and(page.locator(':visible'));
  const nav = menu.getByRole('navigation').first();
  await expect(nav).toBeVisible();
  await settled(page);
  const spaces = () =>
    nav.evaluate((el) => {
      const dialog = el.closest('dialog')!;
      const d = dialog.getBoundingClientRect();
      const n = el.getBoundingClientRect();
      const next = el.nextElementSibling!.getBoundingClientRect();
      return {
        start: n.left - d.left,
        end:
          d.right -
          parseFloat(getComputedStyle(dialog).borderRightWidth) -
          n.right,
        top: n.top - d.top,
        between: next.top - n.bottom,
      };
    });
  const own = await spaces();

  await menu.evaluate((el) => el.classList.add('project-menu'));
  const set = await spaces();

  expect(set.start).toBeCloseTo(24, 0);
  expect(set.end).toBeCloseTo(24, 0);
  expect(set.top).toBeCloseTo(16, 0);
  expect(set.between - own.between).toBeCloseTo(40, 0);
});

test("an inline topbar list's items stand the same distance apart, a Popover's too", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoHydrated(page, '/shell/stacked');
  const nav = page
    .getByRole('banner')
    .getByRole('navigation', { name: 'Arrangements' });
  await expect(nav.getByRole('button', { name: 'More' })).toBeVisible();

  const gaps = await nav.evaluate((el) => {
    const items = [...el.querySelectorAll(':scope > ul > li')];
    const ink = items.map((li) => {
      const root = li.querySelector('button') ?? li;
      const rects = [...root.querySelectorAll('svg, .iconify')].map((i) =>
        i.getBoundingClientRect(),
      );
      const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let t = texts.nextNode(); t; t = texts.nextNode()) {
        if (!t.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(t);
        rects.push(range.getBoundingClientRect());
      }
      const shown = rects.filter((r) => r.width > 0);
      return {
        left: Math.min(...shown.map((r) => r.left)),
        right: Math.max(...shown.map((r) => r.right)),
      };
    });
    return ink.slice(1).map((box, i) => box.left - ink[i]!.right);
  });

  expect(gaps).toHaveLength(2);
  expect(gaps[1]!).toBeCloseTo(gaps[0]!, 0);
});

/** A sidebar item has no transition: its icon takes the hover colour with its text */
test("a sidebar item's icon changes colour with its text on hover", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoHydrated(page, '/shell/sidebar');
  const link = page
    .getByRole('complementary', { name: 'Demo sidebar' })
    .getByRole('link', { name: 'Stacked' });

  await link.hover();

  expect(
    await link.evaluate((el) => {
      const icon = el.querySelector('svg, .iconify')!;
      return {
        transitions: icon.getAnimations().length,
        same: getComputedStyle(icon).color === getComputedStyle(el).color,
      };
    }),
  ).toEqual({ transitions: 0, same: true });
});

/**
 * Tab from the first focusable in `area` to the last and Shift+Tab back: each
 * one's ring is in view when it gets focus, also where Tab scrolled the area.
 */
async function walkRings(area: Locator) {
  const page = area.page();
  const items = await area
    .locator('a, button, input, select, textarea, [tabindex="0"]')
    .filter({ visible: true })
    .all();
  const cuts: string[] = [];
  const check = async (key?: string) => {
    if (key) await page.keyboard.press(key);
    const name = await page.evaluate(() => document.activeElement?.textContent);
    for (const cut of await ringCuts(page.locator(':focus')))
      cuts.push(`${key ?? 'focus'} ${name?.trim()}: ${cut}`);
  };

  await items[0]!.focus();
  await check();
  for (let i = 1; i < items.length; i++) await check('Tab');
  for (let i = items.length - 2; i >= 0; i--) await check('Shift+Tab');
  return cuts;
}

/**
 * Tab scrolls a link into view in AppSidebar's scroll area, and its ring
 * (2px outside) with it: the area keeps `scroll-padding-block`. A short
 * sidebar (Support's long nav, here four items in 9rem) scrolls.
 */
test('Tab scrolls a sidebar item into view with its focus ring', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  await gotoHydrated(page, '/shell/sidebar');
  await page.addStyleTag({
    content: `.app-sidebar { --app-sidebar-padding-inline: 0px; }
      .app-sidebar-content { max-block-size: 9rem; }`,
  });
  const area = page.locator('.app-sidebar-content');
  expect(await area.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(
    true,
  );
  await page.keyboard.press('Shift');

  expect(await walkRings(area)).toEqual([]);
});

/**
 * MobileMenu's dialog scrolls on a short screen (a phone held sideways): Tab
 * brings its links and the slot's Buttons into view with their rings.
 */
test('Tab scrolls a MobileMenu item into view with its focus ring', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 240 });
  await gotoHydrated(page, '/dialog');
  await page.getByRole('button', { name: 'Open left menu' }).click();
  const menu = page
    .getByRole('dialog', { name: 'Mobile menu' })
    .and(page.locator(':visible'));
  await expect(menu.getByRole('navigation')).toBeVisible();
  expect(await menu.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(
    true,
  );
  await page.keyboard.press('Shift');

  expect(await walkRings(menu)).toEqual([]);
});

/** Dialog scrolls the same way: a field or Button Tab reaches keeps its ring */
test('Tab scrolls a field in a Dialog into view with its focus ring', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 400 });
  await gotoHydrated(page, '/dialog');
  await page.getByRole('button', { name: 'Open dialog center' }).click();
  const dialog = page.locator('dialog.dialog[open]');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(
    true,
  );
  await page.keyboard.press('Shift');

  expect(await walkRings(dialog)).toEqual([]);
});

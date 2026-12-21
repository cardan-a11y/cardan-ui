import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated, inertElements, sideScroll } from './helpers';

/**
 * AppShell's `layout`, on the playground's `/shell/*` pages (the
 * `shell-demo` layout): where each arrangement puts its parts, AppBand,
 * AppMain's content box (`contained`) and PageContainer, and the outline of a
 * focused `main` in forced colors.
 */

type Box = { left: number; top: number; right: number; bottom: number };

const box = (locator: Locator): Promise<Box> =>
  locator.evaluate((el) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return { left, top, right, bottom };
  });

const parts = (page: Page) => ({
  header: page.getByRole('banner'),
  band: page.getByRole('region', { name: 'Demo band' }),
  sidebar: page.getByRole('complementary', { name: 'Demo sidebar' }),
  main: page.getByRole('main'),
  footer: page.getByRole('contentinfo'),
});

const viewportWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.clientWidth);

const pageHeight = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollHeight);

/** The template's --app-padding-inline at this width */
const paddingInline = (width: number) => (width >= 480 ? 24 : 12);

/** Header, band, main and footer follow each other without a gap, from `left` to `right` */
async function expectStack(page: Page, left: number, right: number) {
  const { header, band, main, footer } = parts(page);
  const [h, b, m, f] = await Promise.all([header, band, main, footer].map(box));
  for (const part of [h, b, m, f]) {
    expect(part!.left).toBeCloseTo(left, 0);
    expect(part!.right).toBeCloseTo(right, 0);
  }
  expect(h!.top).toBeCloseTo(0, 0);
  expect(b!.top).toBeCloseTo(h!.bottom, 0);
  expect(m!.top).toBeCloseTo(b!.bottom, 0);
  expect(f!.top).toBeCloseTo(m!.bottom, 0);
  // Nothing else takes a row after the footer
  expect(f!.bottom).toBeCloseTo(await pageHeight(page), 0);
}

test.describe('AppShell layout', () => {
  test('sidebar: the sidebar runs the full height beside the rest from 768px, hidden below', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/shell/sidebar');
    const { sidebar } = parts(page);

    const s = await box(sidebar);
    expect(s.left).toBe(0);
    expect(s.top).toBe(0);
    expect(s.bottom).toBe(800);
    await expectStack(page, s.right, await viewportWidth(page));

    await page.setViewportSize({ width: 767, height: 800 });
    await expect(sidebar).toBeHidden();
    await expectStack(page, 0, await viewportWidth(page));
  });

  test("sidebar: the shell's menu button shows below 768px only, and an open menu closes there", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 767, height: 800 });
    await gotoHydrated(page, '/shell/sidebar');
    const { sidebar } = parts(page);
    const trigger = page.getByRole('button', { name: 'Arrangements' });
    const menu = page.getByRole('dialog', { name: 'Arrangements menu' });

    await trigger.click();
    await expect(menu).toBeVisible();

    await page.setViewportSize({ width: 768, height: 800 });
    await expect(menu).toBeHidden();
    expect(await inertElements(page)).toEqual([]);
    await expect(trigger).toBeHidden();
    await expect(sidebar).toBeVisible();

    await page.setViewportSize({ width: 767, height: 800 });
    await expect(trigger).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(sidebar).toBeHidden();
  });

  test('sidebar: after the menu closes because its button went, the first Tab reaches the skip link', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 767, height: 800 });
    await gotoHydrated(page, '/shell/sidebar');
    const menu = page.getByRole('dialog', { name: 'Arrangements menu' });

    await page.getByRole('button', { name: 'Arrangements' }).click();
    await expect(menu).toBeVisible();

    await page.setViewportSize({ width: 768, height: 800 });
    await expect(menu).toBeHidden();
    await expect(page.locator('.app-shell')).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('link', { name: 'Skip to main content' }),
    ).toBeFocused();
  });

  test("stacked: the header's navigation shows from 1024px, where the menu button goes, and an open menu closes there", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1023, height: 800 });
    await gotoHydrated(page, '/shell/stacked');
    const headerNav = page
      .getByRole('banner')
      .getByRole('navigation', { name: 'Arrangements' });
    const trigger = page.getByRole('button', { name: 'Arrangements' });
    const menu = page.getByRole('dialog', { name: 'Arrangements menu' });

    await expect(headerNav).toBeHidden();
    await trigger.click();
    await expect(menu).toBeVisible();

    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(menu).toBeHidden();
    expect(await inertElements(page)).toEqual([]);
    await expect(trigger).toBeHidden();
    await expect(headerNav).toBeVisible();
  });

  test('sidebar: --app-sidebar-padding-block-start and -end pad its top and its end apart', async ({
    page,
  }) => {
    // Short, so the navigation scrolls and its end padding shows at the end
    await page.setViewportSize({ width: 1280, height: 200 });
    await gotoHydrated(page, '/shell/sidebar');
    const nav = parts(page).sidebar.getByRole('navigation', {
      name: 'Arrangements',
    });
    const measure = () =>
      nav.evaluate((el) => {
        const aside = el.closest('aside')!;
        const area = el.parentElement!;
        area.scrollTop = area.scrollHeight;
        const logo = aside.querySelector('svg')!.getBoundingClientRect();
        return {
          top: logo.top - aside.getBoundingClientRect().top,
          end:
            area.getBoundingClientRect().bottom -
            el.getBoundingClientRect().bottom,
        };
      });
    const shared = await measure();

    await page.addStyleTag({
      content: `.shell-demo {
        --app-sidebar-padding-block-start: 36px;
        --app-sidebar-padding-block-end: 60px;
      }`,
    });
    const apart = await measure();

    // From the demo's --app-sidebar-padding-block, 12px at both
    expect(apart.top - shared.top).toBeCloseTo(24, 0);
    expect(apart.end - shared.end).toBeCloseTo(48, 0);
  });

  test("centered: an app's own width on the shell moves the sidebar and the menu button together", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1139, height: 800 });
    await gotoHydrated(page, '/shell/centered');
    await page.addStyleTag({
      content: `.shell-demo { --app-sidebar-display: none; --app-menu-display: block; }
        @media (min-width: 1140px) {
          .shell-demo { --app-sidebar-display: grid; --app-menu-display: none; }
        }`,
    });
    const { sidebar } = parts(page);
    const trigger = page.getByRole('button', { name: 'Arrangements' });
    const menu = page.getByRole('dialog', { name: 'Arrangements menu' });

    await expect(sidebar).toBeHidden();
    await trigger.click();
    await expect(menu).toBeVisible();

    await page.setViewportSize({ width: 1140, height: 800 });
    await expect(menu).toBeHidden();
    expect(await inertElements(page)).toEqual([]);
    await expect(trigger).toBeHidden();
    await expect(sidebar).toBeVisible();
  });

  test('centered: header and band across, the sidebar beside main in a box of --app-max-width from 1024px, hidden below', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    await gotoHydrated(page, '/shell/centered');
    const { header, band, sidebar, main, footer } = parts(page);
    const width = await viewportWidth(page);
    const edge = (width - 1280) / 2 + paddingInline(width);

    for (const across of [header, band, footer]) {
      const b = await box(across);
      expect(b.left).toBe(0);
      expect(b.right).toBe(width);
    }
    const [s, m, h, bd] = await Promise.all(
      [sidebar, main, header, band].map(box),
    );
    expect(bd!.top).toBeCloseTo(h!.bottom, 0);
    expect(s!.left).toBeCloseTo(edge, 0);
    expect(s!.top).toBeCloseTo(bd!.bottom, 0);
    expect(m!.top).toBeCloseTo(bd!.bottom, 0);
    // --app-shell-sidebar-gap, 2rem
    expect(m!.left).toBeCloseTo(s!.right + 32, 0);
    expect(m!.right).toBeCloseTo(width - edge, 0);

    await page.setViewportSize({ width: 1023, height: 800 });
    await expect(sidebar).toBeHidden();
    const narrow = await viewportWidth(page);
    const m2 = await box(main);
    expect(m2.left).toBeCloseTo(paddingInline(narrow), 0);
    expect(m2.right).toBeCloseTo(narrow - paddingInline(narrow), 0);
  });

  for (const width of [1280, 320]) {
    test(`stacked at ${width}px: header, band, main and footer across, one under the other`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoHydrated(page, '/shell/stacked');
      await expect(parts(page).sidebar).toHaveCount(0);
      await expectStack(page, 0, await viewportWidth(page));
    });
  }

  for (const path of ['/shell/sidebar', '/shell/stacked']) {
    test(`${path}: main takes the height that is left, the footer ends at the bottom of a short page`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 4000 });
      await gotoHydrated(page, path);
      expect((await box(parts(page).footer)).bottom).toBeCloseTo(4000, 0);
      expect(await pageHeight(page)).toBe(4000);
    });
  }

  for (const path of ['/shell/sidebar', '/shell/centered']) {
    test(`${path}: on a screen under 480px high the sidebar stays in view and scrolls its navigation to the last link`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 200 });
      await gotoHydrated(page, path);
      const { sidebar } = parts(page);
      const lastLink = sidebar.getByRole('link').last();

      await page.evaluate(() => window.scrollTo(0, 400));
      const s = await box(sidebar);
      expect(s.top).toBeCloseTo(0, 0);
      expect(s.bottom).toBeCloseTo(200, 0);
      await expect(lastLink).not.toBeInViewport();

      await sidebar.hover();
      await page.mouse.wheel(0, 1000);
      await expect(lastLink).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => window.scrollY)).toBe(400);
    });
  }

  // AppSidebar is as tall as the viewport under the header and the band, and
  // that height holds main's row: a footer under it adds its own height
  test.fixme('/shell/centered: main takes the height that is left, the footer ends at the bottom of a short page', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 4000 });
    await gotoHydrated(page, '/shell/centered');
    expect((await box(parts(page).footer)).bottom).toBeCloseTo(4000, 0);
    expect(await pageHeight(page)).toBe(4000);
  });

  test('without layout: the parts follow each other as blocks, and the shell is as tall as they are', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 4000 });
    await gotoHydrated(page, '/shell/none');
    const { header, band, main, footer } = parts(page);
    const [h, b, m, f] = await Promise.all(
      [header, band, main, footer].map(box),
    );

    expect(h!.left).toBe(0);
    expect(h!.right).toBe(1280);
    expect(b!.top).toBeCloseTo(h!.bottom, 0);
    expect(m!.top).toBeCloseTo(b!.bottom, 0);
    expect(f!.top).toBeCloseTo(m!.bottom, 0);
    expect(f!.bottom).toBeLessThan(4000 - 100);
  });

  for (const path of [
    '/shell/sidebar',
    '/shell/centered',
    '/shell/stacked',
    '/shell/full-width',
    '/buttons',
  ]) {
    test(`${path}: fits 320px without a horizontal scrollbar, and the skip link lands on main`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await gotoHydrated(page, path);
      expect(await sideScroll(page)).toBe(0);

      await page.keyboard.press('Tab');
      await expect(
        page.getByRole('link', { name: 'Skip to main content' }),
      ).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('main')).toBeFocused();
    });
  }
});

/** The template's --content-max-width, and the shell-demo layout's --main-padding-block */
const CONTENT_MAX = 1280;
const PADDING_TOP = 40;
const PADDING_BOTTOM = 80;

/** The page's content: main's first element, which spans its content box */
const content = (page: Page) =>
  page.getByRole('main').locator(':scope > *').first();

test.describe('AppMain contained', () => {
  for (const width of [1440, 1280]) {
    test(`stacked at ${width}px: the content is centred, at most --content-max-width wide, with the block padding inside main`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoHydrated(page, '/shell/stacked');
      const viewport = await viewportWidth(page);
      const [m, c] = await Promise.all(
        [parts(page).main, content(page)].map(box),
      );
      const side = Math.max(
        paddingInline(viewport),
        (viewport - CONTENT_MAX) / 2,
      );

      expect(c!.left).toBeCloseTo(side, 0);
      expect(c!.right).toBeCloseTo(viewport - side, 0);
      expect(c!.right - c!.left).toBeLessThanOrEqual(CONTENT_MAX);
      expect(c!.top - m!.top).toBeCloseTo(PADDING_TOP, 0);
      expect(m!.bottom - c!.bottom).toBeCloseTo(PADDING_BOTTOM, 0);
    });
  }

  test('stacked at 320px: the content reflows within --main-padding-inline, without a horizontal scrollbar', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await gotoHydrated(page, '/shell/stacked');
    const c = await box(content(page));

    expect(c.left).toBeCloseTo(12, 0);
    expect(c.right).toBeCloseTo(308, 0);
    expect(await sideScroll(page)).toBe(0);
  });

  test('sidebar: the content keeps --main-padding-inline beside the sidebar while main is narrower than the box', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 800 });
    await gotoHydrated(page, '/shell/sidebar');
    const [m, c] = await Promise.all(
      [parts(page).main, content(page)].map(box),
    );

    expect(m!.right - m!.left).toBeLessThan(CONTENT_MAX + 48);
    expect(c!.left).toBeCloseTo(m!.left + 24, 0);
    expect(c!.right).toBeCloseTo(m!.right - 24, 0);
  });

  for (const width of [1440, 600]) {
    test(`centered at ${width}px: no inline padding on top of the shell's edges`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoHydrated(page, '/shell/centered');
      const [m, c] = await Promise.all(
        [parts(page).main, content(page)].map(box),
      );

      expect(c!.left).toBeCloseTo(m!.left, 0);
      expect(c!.right).toBeCloseTo(m!.right, 0);
      expect(c!.top - m!.top).toBeCloseTo(PADDING_TOP, 0);
    });
  }

  for (const width of [1440, 320]) {
    test(`full width at ${width}px: without contained the parts run from edge to edge, and each PageContainer sits where a contained page's content does`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await gotoHydrated(page, '/shell/stacked');
      const contained = await box(
        page.getByRole('heading', { level: 1 }).first(),
      );

      await gotoHydrated(page, '/shell/full-width');
      const viewport = await viewportWidth(page);
      const [m, c] = await Promise.all(
        [parts(page).main, content(page)].map(box),
      );
      expect(m!.left).toBe(0);
      expect(m!.right).toBe(viewport);
      expect(c!.top).toBeCloseTo(m!.top, 0);
      const hero = await box(content(page).locator(':scope > *').first());
      expect(hero.left).toBe(0);
      expect(hero.right).toBe(viewport);

      for (const heading of [
        page.getByRole('heading', { level: 1 }),
        page.getByRole('heading', { name: 'Principles' }),
      ]) {
        const b = await box(heading);
        expect(b.left).toBeCloseTo(contained.left, 0);
        expect(b.right).toBeCloseTo(contained.right, 0);
      }
      expect(await sideScroll(page)).toBe(0);
    });
  }

  test('an error on a page with full-width parts keeps the content box (usePageContained)', async ({
    page,
    pageErrors,
  }) => {
    pageErrors.expect(/status of 404 .*\/shell\/full-width/);
    await page.setViewportSize({ width: 1440, height: 800 });
    await gotoHydrated(page, '/shell/stacked');
    const contained = await box(content(page));

    await gotoHydrated(page, '/shell/full-width?status=404');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Page not found',
    );
    const error = await box(content(page));
    expect(error.left).toBeCloseTo(contained.left, 0);
    expect(error.right).toBeCloseTo(contained.right, 0);
    expect(error.top).toBeCloseTo(contained.top, 0);
  });
});

const stickyBelow = (page: Page) =>
  page.evaluate(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue('--app-header-sticky-below')
      .trim(),
  );

test.describe('AppBand', () => {
  for (const path of ['/shell/sidebar', '/shell/centered', '/shell/stacked']) {
    test(`${path}: sticks under the header, its height in --app-header-sticky-below, gone with its content`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await gotoHydrated(page, path);
      const { header, band } = parts(page);

      await page.mouse.wheel(0, 600);
      await expect
        .poll(async () => (await box(header)).bottom)
        .toBeGreaterThan(0);
      await expect
        .poll(async () => (await box(band)).top - (await box(header)).bottom)
        .toBeCloseTo(0, 0);
      const height = await band.evaluate(
        (el) => el.getBoundingClientRect().height,
      );
      await expect
        .poll(async () => parseFloat(await stickyBelow(page)))
        .toBeCloseTo(height, 1);

      await page.getByRole('switch', { name: 'Show the band' }).uncheck();
      await expect(band).toHaveCount(0);
      await expect.poll(() => stickyBelow(page)).toBe('');

      await page.getByRole('switch', { name: 'Show the band' }).check();
      await expect
        .poll(async () => parseFloat(await stickyBelow(page)))
        .toBeCloseTo(height, 1);
    });
  }

  test('scrolls along below 480px high, without the property, and takes it away when its page goes', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoHydrated(page, '/shell/stacked');
    await expect.poll(() => stickyBelow(page)).not.toBe('');

    await page.setViewportSize({ width: 1280, height: 479 });
    await expect.poll(() => stickyBelow(page)).toBe('');
    await page.mouse.wheel(0, 600);
    await expect
      .poll(async () => (await box(parts(page).band)).bottom)
      .toBeLessThan(0);

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect.poll(() => stickyBelow(page)).not.toBe('');
    await page.getByRole('link', { name: 'App layout' }).first().click();
    await expect(page).toHaveURL(/\/layout$/);
    await expect.poll(() => stickyBelow(page)).toBe('');
  });
});

/**
 * Per edge of the focused `main`: whether its outline's line (from its offset
 * and width) lies in the viewport, clear of the shell's other parts.
 */
const outlineEdges = (page: Page) =>
  page.evaluate(() => {
    const main = document.activeElement as HTMLElement;
    const style = getComputedStyle(main);
    const offset = parseFloat(style.outlineOffset);
    const line = parseFloat(style.outlineWidth);
    const r = main.getBoundingClientRect();
    const grown = (grow: number) => ({
      left: r.left - grow,
      top: r.top - grow,
      right: r.right + grow,
      bottom: r.bottom + grow,
    });
    const outer = grown(offset + line);
    const inner = grown(offset);
    const others = [
      ...document.querySelectorAll(
        'header, aside, footer, [aria-label="Demo band"]',
      ),
    ].map((el) => el.getBoundingClientRect());
    const viewport = {
      left: 0,
      top: 0,
      right: document.documentElement.clientWidth,
      bottom: window.innerHeight,
    };
    type Rect = typeof viewport;
    const overlaps = (a: Rect, b: Rect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;
    const within = (a: Rect) =>
      a.left >= viewport.left &&
      a.right <= viewport.right &&
      a.top >= viewport.top &&
      a.bottom <= viewport.bottom;
    // The part of the line in view along the edge
    const inView = {
      top: Math.max(outer.top, 0),
      bottom: Math.min(outer.bottom, viewport.bottom),
    };
    const drawn = (strip: Rect) =>
      within(strip) && !others.some((other) => overlaps(strip, other));
    return {
      top: drawn({ ...outer, bottom: inner.top }),
      start: drawn({ ...outer, ...inView, right: inner.left }),
      end: drawn({ ...outer, ...inView, left: inner.right }),
      bottom: drawn({ ...outer, top: inner.bottom }),
    };
  });

test.describe('forced colors', () => {
  test.use({ forcedColors: 'active' });

  for (const path of ['/shell/sidebar', '/shell/centered', '/shell/stacked']) {
    for (const width of [1280, 320]) {
      test(`${path} at ${width}px: the outline of a focused main is drawn on all four edges; the shell's only while it has focus`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await gotoHydrated(page, path);
        const shell = page.locator('.app-shell');
        await expect(shell).not.toBeFocused();
        expect(
          await shell.evaluate((el) => getComputedStyle(el).outlineStyle),
        ).toBe('none');

        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        const main = page.getByRole('main');
        await expect(main).toBeFocused();
        expect(
          await main.evaluate((el) => getComputedStyle(el).outlineStyle),
        ).toBe('solid');

        await page.evaluate(() => window.scrollTo(0, 0));
        const atTop = await outlineEdges(page);
        expect(atTop).toMatchObject({ top: true, start: true, end: true });

        await page.evaluate(() =>
          window.scrollTo(0, document.documentElement.scrollHeight),
        );
        expect((await outlineEdges(page)).bottom).toBe(true);

        await shell.focus();
        expect(
          await shell.evaluate((el) => getComputedStyle(el).outlineStyle),
        ).toBe('solid');
      });
    }
  }
});

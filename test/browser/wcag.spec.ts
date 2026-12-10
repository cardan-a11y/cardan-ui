import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import {
  cutOffAfter,
  focusObscuredBy,
  focusStop,
  gotoHydrated,
  setTextSpacing,
  settled,
  sideScroll,
  tabKey,
} from './helpers';
import {
  AUTH_PAGES,
  OPEN_STATES,
  authRoutes,
  closeDialogOnLoad,
  gotoAuthPage,
  routes,
  switchToDutch,
} from './routes';

type Check = 'focus not obscured' | 'text spacing' | 'resize to 200%';

// Known defects, each with its cause; an entry fails once its finding is gone
const KNOWN_FINDINGS: {
  check: Check;
  route: string;
  /** An OPEN_STATES name: the entry applies to that state only */
  open?: string;
  finding: RegExp;
}[] = [];

/** A page of the sweep: a playground route, or an address of an auth page */
const targets = [
  ...routes.map((route) => ({ route, path: route, auth: false })),
  ...authRoutes.flatMap((route) =>
    (AUTH_PAGES[route]?.paths ?? []).map((path) => ({
      route,
      path,
      auth: true,
    })),
  ),
];

async function visit(page: Page, target: (typeof targets)[number]) {
  if (target.auth) await gotoAuthPage(page, target.route, target.path);
  else await gotoHydrated(page, target.path);
}

/** Fails softly on a finding not in the list, and on a listed one that is gone. */
function expectFindings(
  found: string[],
  where: { check: Check; route: string; open?: string },
  when: string,
) {
  const known = KNOWN_FINDINGS.filter(
    (k) =>
      k.check === where.check &&
      k.route === where.route &&
      k.open === where.open,
  );

  expect
    .soft(
      found.filter((finding) => !known.some((k) => k.finding.test(finding))),
      `${where.check} (${when})`,
    )
    .toEqual([]);
  expect
    .soft(
      known
        .filter((k) => !found.some((finding) => k.finding.test(finding)))
        .map((k) => String(k.finding)),
      `known findings that are gone (${when}): take them out of the list`,
    )
    .toEqual([]);
}

const MAX_STOPS = 400;

/**
 * Tabs from where focus is and returns the stops nothing shows of. It ends at
 * a stop it had before, or with `within` once focus has left that element.
 */
async function obscuredStops(
  page: Page,
  { reverse = false, within }: { reverse?: boolean; within?: Locator } = {},
) {
  const obscured = new Set<string>();
  const seen = new Set<string>();
  const key = tabKey(page, { reverse });
  let previous = '';

  for (let presses = 0; presses < MAX_STOPS; presses++) {
    await page.keyboard.press(key);
    let stop = await focusStop(page, within);
    if (stop.key && stop.key === previous) {
      // A code editor keeps Tab for itself until Escape (md-editor-v3's CodeMirror)
      await page.keyboard.press('Escape');
      await page.keyboard.press(key);
      stop = await focusStop(page, within);
    }
    if (within && !stop.inside) break;
    // The browser's own controls, between the last stop and the first
    if (stop.onBody) continue;
    if (seen.has(stop.key)) break;
    seen.add(stop.key);
    previous = stop.key;

    const cover = await focusObscuredBy(page);
    if (cover) obscured.add(`${stop.label} under ${cover}`);
  }

  return [...obscured];
}

/**
 * Walks the page forwards and backwards. With `shell: false` only what the
 * skip link's target holds: the header and the navigation are the same on
 * every page and walked once, on SHELL_ROUTE. A dialog open on load keeps
 * focus from that target: it is walked first, then closed with Escape.
 */
async function expectFocusNotObscured(
  page: Page,
  where: { route: string; open?: string },
  when: string,
  { shell = true } = {},
) {
  const main = page.locator('[id="main"]');
  const takesFocus = async () => {
    if ((await main.count()) !== 1) return false;
    await main.focus();
    return main.evaluate((el) => el === document.activeElement);
  };
  const walk = async (within?: Locator) => {
    for (const reverse of [false, true]) {
      expectFindings(
        await obscuredStops(page, { reverse, within }),
        { check: 'focus not obscured', ...where },
        `${when}, ${reverse ? 'Shift+Tab' : 'Tab'}${within ? '' : ', the whole page'}`,
      );
    }
  };

  if (shell) return walk();
  if (await takesFocus()) return walk(main);
  await walk();
  await page.keyboard.press('Escape');
  if (await takesFocus()) await walk(main);
}

const SHELL_ROUTE = '/';

// AppHeader is sticky from 360px wide and 480px high: 320px meets no sticky header
const FOCUS_SIZES = [
  { width: 1280, height: 720 },
  { width: 360, height: 640 },
];

const DESKTOP = { width: 1280, height: 720 };
const ZOOMED_TO_200 = { width: DESKTOP.width / 2, height: DESKTOP.height / 2 };

const fixture = (body: string) =>
  `<!doctype html><html lang="en"><head><title>Fixture</title></head><body style="margin: 0">${body}</body></html>`;

test.describe('the checks, on a fixture', () => {
  const bar = (height: string) =>
    `<div id="bar" style="position: fixed; inset: 0 0 auto; block-size: ${height}; background: white"></div>`;

  test('focusObscuredBy() names what covers the whole focused element', async ({
    page,
  }) => {
    await page.setContent(
      fixture(`${bar('3rem')}<button style="margin: 0.5rem">Covered</button>`),
    );
    await page.getByRole('button').focus();

    expect(await focusObscuredBy(page)).toBe('div#bar');
  });

  test('focusObscuredBy() passes a cover that goes within a second, as a closing popup', async ({
    page,
  }) => {
    await page.setContent(
      fixture(
        `${bar('3rem')}<button style="margin: 0.5rem">Uncovered</button>`,
      ),
    );
    await page.getByRole('button').focus();
    await page.evaluate(() =>
      setTimeout(() => document.getElementById('bar')?.remove(), 300),
    );

    expect(await focusObscuredBy(page)).toBeNull();
  });

  test('focusObscuredBy() passes an element that shows in part, with or without pointer events', async ({
    page,
  }) => {
    await page.setContent(
      fixture(
        `${bar('1rem')}<button style="margin: 0.5rem; block-size: 3rem">Half</button>
         <button style="margin-block-start: 4rem; pointer-events: none">Busy</button>`,
      ),
    );

    for (const name of ['Half', 'Busy']) {
      await page.getByRole('button', { name }).focus();
      expect(await focusObscuredBy(page), name).toBeNull();
    }
  });

  test('cutOffAfter() names the text that no longer fits a box that clips', async ({
    page,
  }) => {
    const box = (overflow: string, text: string) =>
      `<div style="inline-size: 12ch; block-size: 1.3em; font: 16px monospace; white-space: nowrap; overflow: ${overflow}">${text}</div>`;
    await page.setContent(
      fixture(
        box('hidden', 'Fits before') +
          box('hidden; text-overflow: ellipsis', 'Cut off by design, before') +
          box('auto', 'Scrolls now') +
          box('visible', 'Overflows'),
      ),
    );

    expect(await cutOffAfter(page, () => setTextSpacing(page))).toEqual([
      'div "Fits before"',
    ]);
  });
});

for (const target of targets) {
  const title = target.auth ? `auth ${target.path}` : target.path;

  test.describe(title, () => {
    test.use({ colorScheme: 'light' });

    test('focus not obscured (2.4.11)', async ({ page }) => {
      for (const size of FOCUS_SIZES) {
        await page.setViewportSize(size);
        await visit(page, target);
        await expectFocusNotObscured(
          page,
          { route: target.route },
          `${size.width} by ${size.height}`,
          { shell: target.path === SHELL_ROUTE },
        );
      }
    });

    test('text spacing (1.4.12)', async ({ page }) => {
      for (const dutch of [false, true]) {
        await page.setViewportSize({ width: 1280, height: 640 });
        // A playground page stays open for Dutch; an auth page has its own way there
        if (target.auth) {
          await gotoAuthPage(page, target.route, target.path, { dutch });
        } else if (dutch) {
          const reopenDialog = await closeDialogOnLoad(page);
          await switchToDutch(page);
          await reopenDialog();
        } else await gotoHydrated(page, target.path);

        for (const width of [1280, 320]) {
          const when = `${width}px${dutch ? ', Dutch' : ''}`;
          await setTextSpacing(page, false);
          await page.setViewportSize({ width, height: 640 });
          await settled(page);

          expectFindings(
            await cutOffAfter(page, () => setTextSpacing(page)),
            { check: 'text spacing', route: target.route },
            when,
          );
          expect.soft(await sideScroll(page), `side scroll (${when})`).toBe(0);
        }
      }
    });

    test('resize to 200% (1.4.4)', async ({ page }) => {
      await page.setViewportSize(DESKTOP);
      await visit(page, target);
      await settled(page);

      expectFindings(
        await cutOffAfter(page, () => page.setViewportSize(ZOOMED_TO_200)),
        { check: 'resize to 200%', route: target.route },
        '640 by 360',
      );
      await expect.poll(() => sideScroll(page), 'side scroll').toBe(0);
    });
  });
}

test.describe('open', () => {
  test.use({ colorScheme: 'light' });

  for (const { name, route, open } of OPEN_STATES) {
    test(`${name} on ${route}: focus not obscured (2.4.11)`, async ({
      page,
    }) => {
      for (const size of FOCUS_SIZES) {
        await page.setViewportSize(size);
        await gotoHydrated(page, route);
        await expect(await open(page)).toBeVisible();
        await settled(page);
        await expectFocusNotObscured(
          page,
          { route, open: name },
          `${size.width} by ${size.height}`,
        );
      }
    });
  }
});

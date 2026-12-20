import type { Page } from '@playwright/test';
import { expect, test } from './test';
import {
  type AxeViolation,
  gotoHydrated,
  runAxe,
  settled,
  sideScroll,
  skipLinkLanding,
} from './helpers';
import { layoutFaults } from './layout';
import {
  AUTH_PAGES,
  OPEN_STATES,
  authRoutes,
  closeDialogOnLoad,
  gotoAuthPage,
  routes,
  switchToDutch,
} from './routes';

type Mode = 'light' | 'dark';

const KNOWN_VIOLATIONS: {
  route: string;
  mode?: Mode;
  /** An OPEN_STATES name: the entry applies to that state only */
  open?: string;
  rule: string;
  /** Matched against axe's target, which may carry generated class names */
  target: RegExp;
}[] = [
  // md-editor-v3's syntax colours on the light card: 1.65:1 to 3.29:1
  {
    route: '/markdown',
    mode: 'light',
    rule: 'color-contrast',
    target: /\.cm-line|ͼ/,
  },
  // Vue DatePicker names its weekday header cells "Monday" over the text "Mo";
  // they are no controls, so voice control (2.5.3) does not need the text
  {
    route: '/form',
    open: 'DatePicker',
    rule: 'label-content-name-mismatch',
    target: /aria-label="\w+day"/,
  },
  // Days of the month before and after at 1.19:1; datepicker.spec.ts has the fixme
  {
    route: '/form',
    open: 'DatePicker',
    rule: 'color-contrast',
    target: /dp--cell-offset/,
  },
];

// Layout faults today, each with its cause: take one out once it is fixed
const KNOWN_LAYOUT_FAULTS: { route: string; fault: RegExp }[] = [
  // At 320px the demo sidebar's 16.25rem leaves the demo's page no room
  { route: '/layout', fault: /^cut off: p\.sidebar-demo-page "The page"/ },
];

// Known defects: a page asks a third party unasked; fails once the request is gone
const KNOWN_THIRD_PARTIES: { route: string; url: string; cause: string }[] = [];

// A 1×1 transparent PNG, for an image a third party would have sent
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const modes = [
  { name: 'light', colorScheme: 'light', className: 'light-mode' },
  { name: 'dark', colorScheme: 'dark', className: 'dark-mode' },
] as const;

/** Runs axe; fails softly on a violation not in the list, and on a listed one that is gone. */
async function expectAxe(
  page: Page,
  route: string,
  mode: Mode,
  when: string,
  open?: string,
) {
  const known = KNOWN_VIOLATIONS.filter(
    (k) => k.route === route && (!k.mode || k.mode === mode) && k.open === open,
  );
  const violations = await runAxe(page);
  const matches = (k: (typeof known)[number], v: AxeViolation) =>
    k.rule === v.rule && k.target.test(v.target);

  expect
    .soft(
      violations
        .filter((v) => !known.some((k) => matches(k, v)))
        .map((v) => `${v.rule} ${v.target}: ${v.summary}`),
      `new axe violations (${when})`,
    )
    .toEqual([]);
  expect
    .soft(
      known
        .filter((k) => !violations.some((v) => matches(k, v)))
        .map((k) => `${k.rule} ${k.target}`),
      `known violations that are gone (${when}): take them out of the list`,
    )
    .toEqual([]);
}

/** Nothing overlaps, is cut off or stands without space (./layout.ts); light mode only, as the layout is the same in dark */
async function expectNoLayoutFaults(page: Page, route: string, when: string) {
  const known = KNOWN_LAYOUT_FAULTS.filter((k) => k.route === route);
  const faults = await layoutFaults(page);
  expect
    .soft(
      faults.filter((fault) => !known.some((k) => k.fault.test(fault))),
      `layout faults (${when})`,
    )
    .toEqual([]);
}

/** Narrows the viewport to 320px; the page must not scroll sideways. */
async function expectNoSideScroll(page: Page) {
  await page.setViewportSize({ width: 320, height: 640 });
  await expect.poll(() => sideScroll(page)).toBeLessThanOrEqual(0);
}

test('every page of the auth layer has a place in the sweep', () => {
  expect(Object.keys(AUTH_PAGES).sort()).toEqual(authRoutes);
});

for (const mode of modes) {
  test.describe(`${mode.name} mode`, () => {
    test.use({ colorScheme: mode.colorScheme });

    // Console errors, hydration warnings and other origins fail them through ./test.ts
    for (const route of routes) {
      test(route, async ({ page, otherOrigins }) => {
        for (const known of KNOWN_THIRD_PARTIES.filter(
          (k) => k.route === route,
        ))
          otherOrigins.answer(
            (url) => url.href === known.url,
            { body: PIXEL, contentType: 'image/png' },
            `${known.url} (${known.cause})`,
          );
        await gotoHydrated(page, route);
        await expect(page.locator('html')).toHaveClass(
          new RegExp(mode.className),
        );

        await expectAxe(page, route, mode.name, 'desktop');
        if (mode.name === 'light')
          await expectNoLayoutFaults(page, route, 'desktop');
        await expectNoSideScroll(page);
        // Layout and language do not change with the mode: once is enough
        if (mode.name === 'dark') return;

        await expectAxe(page, route, mode.name, '320px');
        await expectNoLayoutFaults(page, route, '320px');
        const reopenDialog = await closeDialogOnLoad(page);
        // The skip link lands on the one target, past what repeats (WCAG 2.4.1)
        expect
          .soft(await skipLinkLanding(page), 'the skip link')
          .toEqual({ landed: true, notSkipped: [] });
        await switchToDutch(page);
        await reopenDialog();
        await expectNoSideScroll(page);
        await expectAxe(page, route, mode.name, '320px, Dutch');
      });
    }

    for (const route of authRoutes) {
      for (const path of AUTH_PAGES[route]?.paths ?? [undefined]) {
        test(`auth ${path ?? route}`, async ({ page }) => {
          test.skip(!path, 'not in AUTH_PAGES: the test above fails');

          await gotoAuthPage(page, route, path!);
          await expect(page.locator('html')).toHaveClass(
            new RegExp(mode.className),
          );

          await expectAxe(page, route, mode.name, 'desktop');
          await expectNoSideScroll(page);
          if (mode.name === 'dark') return;

          await expectAxe(page, route, mode.name, '320px');

          await gotoAuthPage(page, route, path!, { dutch: true });
          await expectNoSideScroll(page);
          await expectAxe(page, route, mode.name, '320px, Dutch');
        });
      }
    }
  });
}

test.describe('open', () => {
  test.use({ colorScheme: 'light' });

  for (const { name, route, open } of OPEN_STATES) {
    test(`${name} on ${route}`, async ({ page }) => {
      // March 2026 starts on a Sunday: DatePicker's grid shows days of February
      await page.clock.setFixedTime(new Date('2026-03-15T12:00:00'));
      await gotoHydrated(page, route);
      await expect(await open(page)).toBeVisible();
      await settled(page);
      await expectAxe(page, route, 'light', `${name} open`, name);
    });
  }
});

test('the playground nav: an exact item is not current on the pages below it', async ({
  page,
}) => {
  const nav = page.getByRole('navigation', { name: 'Components' });

  await gotoHydrated(page, '/auth/account');
  await expect(
    nav.getByRole('link', { name: 'Account and session' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(
    nav.getByRole('link', { name: 'Sign-in and MFA' }),
  ).not.toHaveAttribute('aria-current');

  await gotoHydrated(page, '/dialog/results');
  await expect(nav.getByRole('link', { name: 'Modal Dialog' })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

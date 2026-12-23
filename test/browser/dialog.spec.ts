import type { BrowserContext, Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import {
  focusStop,
  focusWalk,
  gotoHydrated,
  inertElements,
  settled,
} from './helpers';

async function expectModalPattern(
  page: Page,
  trigger: Locator,
  dialog: Locator,
) {
  await trigger.click();
  await expect(dialog).toBeVisible();

  await expect
    .poll(async () => (await focusStop(page, dialog)).inside)
    .toBe(true);
  const first = await focusStop(page, dialog);

  for (const reverse of [false, true]) {
    const stops = await focusWalk(page, 60, {
      reverse,
      within: dialog,
      until: first.key,
    });
    expect(stops.filter((stop) => !stop.inside)).toEqual([]);
    expect(stops.map((stop) => stop.key)).toContain(first.key);
  }

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await inertElements(page)).toEqual([]);
}

test('Dialog: focus inside, Tab wraps both ways, Escape closes and returns focus', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  await expectModalPattern(
    page,
    page.getByRole('button', { name: 'Open dialog center' }),
    page.getByRole('dialog', { name: 'Dialog title' }),
  );
});

test('Dialog: the close button closes and returns focus too', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  const trigger = page.getByRole('button', { name: 'Open dialog right' });
  const dialog = page.getByRole('dialog', { name: 'Dialog title' });

  await trigger.click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await inertElements(page)).toEqual([]);
});

test('MobileMenu: focus inside, Tab wraps both ways, Escape closes and returns focus', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  const trigger = page.getByRole('button', { name: 'Open left menu' });

  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await expectModalPattern(
    page,
    trigger,
    page
      .getByRole('dialog', { name: 'Mobile menu' })
      .and(page.locator(':visible')),
  );
});

test("MobileMenu: a project's own trigger says whether the menu is open and which dialog it controls", async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  const trigger = page.getByRole('button', { name: 'Open with own button' });
  const menu = page.getByRole('dialog', { name: 'Menu with its own trigger' });

  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await trigger.click();
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute(
    'id',
    (await trigger.getAttribute('aria-controls'))!,
  );
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
});

test('MobileMenu: unmounted while open, it leaves focus on the shell without scrolling to the top, and the first Tab on the skip link', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1023, height: 800 });
  await gotoHydrated(page, '/dialog');
  const trigger = page.getByRole('button', { name: 'Open menu below 1024px' });
  const menu = page.getByRole('dialog', { name: 'Menu below 1024px' });

  await trigger.click();
  await expect(menu).toBeVisible();

  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(trigger).toHaveCount(0);
  await expect(menu).toHaveCount(0);
  expect(await inertElements(page)).toEqual([]);
  await expect(page.locator('.app-shell')).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to main content' }),
  ).toBeFocused();
});

test('MobileMenu: a click on the backdrop closes and returns focus', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  const trigger = page.getByRole('button', { name: 'Open right menu' });
  const menu = page
    .getByRole('dialog', { name: 'Mobile menu' })
    .and(page.locator(':visible'));

  await trigger.click();
  await expect(menu).toBeVisible();
  const backdropLeftOfMenu = { x: 5, y: 300 };
  await page.mouse.click(backdropLeftOfMenu.x, backdropLeftOfMenu.y);
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await inertElements(page)).toEqual([]);
});

// Safari's click: focus goes to the nearest focusable element around the
// button, not to the button
async function clickAsSafari(trigger: Locator) {
  await trigger.evaluate((button: HTMLElement) => {
    button.parentElement!.closest<HTMLElement>('[tabindex="-1"]')!.focus();
    button.click();
  });
}

for (const [name, label, close] of [
  ['Dialog', 'Open dialog right', 'Close'],
  ['MobileMenu', 'Open left menu', 'Close menu'],
] as const) {
  for (const way of ['Escape', 'the close button', 'the backdrop'] as const) {
    test(`${name}: opened with a click in Safari, ${way} gives focus back to the trigger`, async ({
      page,
    }) => {
      await gotoHydrated(page, '/dialog');
      const trigger = page.getByRole('button', { name: label });
      const dialog = page.locator('dialog[open]');

      await clickAsSafari(trigger);
      await expect(dialog).toBeVisible();
      await settled(page);

      if (way === 'Escape') await page.keyboard.press('Escape');
      else if (way === 'the close button') {
        await dialog.getByRole('button', { name: close, exact: true }).click();
      } else {
        const { x } = (await dialog.boundingBox())!;
        const { width, height } = page.viewportSize()!;
        await page.mouse.click(x > 10 ? 5 : width - 5, height / 2);
      }

      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();
    });
  }

  test(`${name}: opened from script, it gives focus back to the element that had it`, async ({
    page,
  }) => {
    await gotoHydrated(page, '/dialog');
    const other = page.getByRole('button', { name: 'Open dialog center' });
    const dialog = page.locator('dialog[open]');

    await other.focus();
    await page
      .getByRole('button', { name: label })
      .evaluate((button: HTMLElement) => button.click());
    await expect(dialog).toBeVisible();
    await settled(page);
    await page.keyboard.press('Escape');

    await expect(dialog).toHaveCount(0);
    await expect(other).toBeFocused();
  });
}

test('MobileMenu: a link in it closes it through its exit animation', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  const trigger = page.getByRole('button', { name: 'Open left menu' });
  const menu = page.locator(`#${await trigger.getAttribute('aria-controls')}`);

  await trigger.click();
  await settledBox(menu);
  // Watched from the click on: the close starts once the route has changed
  await menu.evaluate((element) => {
    new MutationObserver(() => {
      if (element.hasAttribute('closing')) element.dataset.sawClosing = '';
    }).observe(element, { attributes: true, attributeFilter: ['closing'] });
  });
  await menu.getByRole('link', { name: 'Search result' }).click();

  await expect(page).toHaveURL(/\/dialog\/results$/);
  await expect(menu).toBeHidden();
  await expect(menu).toHaveAttribute('data-saw-closing', '');
  expect(await inertElements(page)).toEqual([]);
});

for (const { name, trigger, dialog } of [
  {
    name: 'Dialog',
    trigger: (page: Page) =>
      page.getByRole('button', { name: 'Show keyboard shortcuts' }),
    dialog: (page: Page) =>
      page.getByRole('dialog', { name: 'Keyboard shortcuts' }),
  },
  {
    name: 'MobileMenu',
    trigger: (page: Page) =>
      page.getByRole('button', { name: 'Open left menu' }),
    dialog: (page: Page) =>
      page
        .getByRole('dialog', { name: 'Mobile menu' })
        .and(page.locator(':visible')),
  },
]) {
  /** Opens it and runs one of the playground's close() and open() sequences */
  async function runSequence(page: Page, button: string) {
    await trigger(page).click();
    await expect(dialog(page)).toBeVisible();
    await settled(page);
    await dialog(page).getByRole('button', { name: button }).click();
    return page.getByRole('status').filter({ hasText: 'close()' });
  }

  test(`${name}: await closeDialog() resolves once it has closed`, async ({
    page,
  }) => {
    await gotoHydrated(page, '/dialog');
    const status = await runSequence(page, 'Close and tell');

    await expect(status).toHaveText('close() resolved: it has closed.');
    await expect(dialog(page)).toBeHidden();
    await expect(trigger(page)).toBeFocused();
    expect(await inertElements(page)).toEqual([]);
  });

  test(`${name}: an open during the exit animation ends open, with focus inside`, async ({
    page,
  }) => {
    await gotoHydrated(page, '/dialog');
    const status = await runSequence(page, 'Close, then open');

    await expect(status).toHaveText('close() then open(): it is open.');
    await expect(dialog(page)).toBeVisible();
    expect(
      await dialog(page).evaluate((element) => element.matches(':modal')),
    ).toBe(true);
    await expect
      .poll(async () => (await focusStop(page, dialog(page))).inside)
      .toBe(true);

    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    expect(await inertElements(page)).toEqual([]);
  });

  test(`${name}: a close after that open ends closed`, async ({ page }) => {
    await gotoHydrated(page, '/dialog');
    const status = await runSequence(page, 'Close, open, close');

    await expect(status).toHaveText('close(), open(), close(): it has closed.');
    await expect(dialog(page)).toBeHidden();
    await expect(trigger(page)).toBeFocused();
    expect(await inertElements(page)).toEqual([]);
  });
}

/** The dialog's box once its entry animation has played */
async function settledBox(dialog: Locator) {
  return dialog.evaluate(async (element) => {
    await Promise.allSettled(element.getAnimations().map((a) => a.finished));
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return { left, right, top, bottom };
  });
}

/** A press at one point and a release at another, as when selecting text */
async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

/** A close starts in the click handler: `closing` is set before the click returns */
async function expectStaysOpen(dialog: Locator) {
  expect(
    await dialog.evaluate(
      (element: HTMLDialogElement) =>
        element.open && !element.hasAttribute('closing'),
    ),
  ).toBe(true);
}

/** Where the dialog's content ends */
async function contentBottom(dialog: Locator) {
  return dialog.evaluate((element) =>
    Math.max(
      ...[...element.querySelectorAll('*')]
        .map((child) => child.getBoundingClientRect())
        .filter((rect) => rect.width > 0 && rect.height > 0)
        .map((rect) => rect.bottom),
    ),
  );
}

test('Dialog: a click in the empty part of a side panel leaves it open, one on the backdrop closes it', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  const trigger = page.getByRole('button', { name: 'Open dialog left' });
  const dialog = page.getByRole('dialog', { name: 'Dialog title' });

  await trigger.click();
  const box = await settledBox(dialog);
  expect(await contentBottom(dialog)).toBeLessThan(box.bottom - 8);

  await page.mouse.click((box.left + box.right) / 2, box.bottom - 8);
  await expectStaysOpen(dialog);

  await page.mouse.click(box.right + 20, (box.top + box.bottom) / 2);
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('Dialog: a click in the padding of a centered dialog leaves it open', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  await page.getByRole('button', { name: 'Open dialog center' }).click();
  const dialog = page.getByRole('dialog', { name: 'Dialog title' });
  const box = await settledBox(dialog);
  const middle = (box.left + box.right) / 2;

  await page.mouse.click(middle, box.top + 6);
  await expectStaysOpen(dialog);
  await page.mouse.click(middle, box.bottom - 6);
  await expectStaysOpen(dialog);

  await page.mouse.click(middle, box.bottom + 20);
  await expect(dialog).toBeHidden();
});

test('Dialog: selecting text in a field and releasing over the backdrop leaves it open', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  await page.getByRole('button', { name: 'Open dialog left' }).click();
  const dialog = page.getByRole('dialog', { name: 'Dialog title' });
  const box = await settledBox(dialog);
  const field = dialog.getByRole('textbox', { name: 'Name' });

  await field.fill('Ada Lovelace');
  const fieldBox = (await field.boundingBox())!;
  const y = fieldBox.y + fieldBox.height / 2;
  await drag(page, { x: fieldBox.x + 4, y }, { x: box.right + 40, y });

  await expectStaysOpen(dialog);
  await expect(field).toHaveValue('Ada Lovelace');
});

test('Dialog: a press on the backdrop released in the panel leaves it open', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  await page.getByRole('button', { name: 'Open dialog left' }).click();
  const dialog = page.getByRole('dialog', { name: 'Dialog title' });
  const box = await settledBox(dialog);
  const y = (box.top + box.bottom) / 2;

  await drag(page, { x: box.right + 40, y }, { x: box.right - 40, y });
  await expectStaysOpen(dialog);
});

test('MobileMenu: a press in the panel released over the backdrop leaves it open', async ({
  page,
}) => {
  await gotoHydrated(page, '/dialog');
  await page.getByRole('button', { name: 'Open left menu' }).click();
  const menu = page
    .getByRole('dialog', { name: 'Mobile menu' })
    .and(page.locator(':visible'));
  const box = await settledBox(menu);
  const y = box.bottom - 20;

  await drag(page, { x: box.left + 20, y }, { x: box.right + 40, y });
  await expectStaysOpen(menu);

  await page.mouse.click(box.right + 40, y);
  await expect(menu).toBeHidden();
});

async function storedConsent(context: BrowserContext) {
  const cookie = (await context.cookies()).find(
    (cookie) => cookie.name === 'cookieConsent',
  );
  return cookie ? JSON.parse(decodeURIComponent(cookie.value)) : undefined;
}

// What the page asks of Google, Tag Manager included, is pinned in
// cookies.spec.ts; here the other-origin guard fails any request
test('CookiesDialog: the page does not open it on load', async ({ page }) => {
  await gotoHydrated(page, '/dialog');

  await expect(page.getByRole('dialog', { name: 'Cookies' })).toHaveCount(0);
  expect(await inertElements(page)).toEqual([]);
});

test('CookiesDialog: focus inside, Tab wraps both ways, Escape closes without a choice', async ({
  page,
  context,
}) => {
  await gotoHydrated(page, '/dialog');
  const trigger = page.getByRole('button', { name: 'Open cookies dialog' });
  const dialog = page.getByRole('dialog', { name: 'Cookies' });

  await expectModalPattern(page, trigger, dialog);
  expect(await storedConsent(context)).toBeUndefined();

  await expectModalPattern(page, trigger, dialog);
});

for (const [choice, granted] of [
  ['Accept', true],
  ['Deny', false],
] as const) {
  test(`CookiesDialog: ${choice} closes, stores the choice and returns focus`, async ({
    page,
    context,
    otherOrigins,
  }) => {
    if (granted)
      otherOrigins.answer(
        (url) => url.hostname === 'www.googletagmanager.com',
        { contentType: 'text/javascript' },
        'Tag Manager, after Accept',
      );
    await gotoHydrated(page, '/dialog');
    const trigger = page.getByRole('button', { name: 'Open cookies dialog' });
    const dialog = page.getByRole('dialog', { name: 'Cookies' });

    await trigger.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: choice }).click();

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(await inertElements(page)).toEqual([]);
    expect(await storedConsent(context)).toEqual({
      necessary: true,
      analytics: granted,
      marketing: granted,
    });
    await page.waitForLoadState('networkidle');
  });
}

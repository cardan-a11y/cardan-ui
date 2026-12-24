import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated } from './helpers';

/**
 * ComboBox under a phone's on-screen keyboard: the list keeps to the visible
 * part, and a field the keyboard hides is scrolled into view.
 */
const PHONE = { width: 390, height: 844 };
const ABOVE_KEYBOARD = 508;
/** Field tops: one that only its list takes under the keyboard, one that is under it */
const LIST_REACHES_UNDER = 300;
const UNDER_KEYBOARD = 700;
/** Less than the field is high, so the field starts out partly hidden */
const LESS_THAN_FIELD_HEIGHT = 30;

interface Viewport {
  height?: number;
  offsetTop?: number;
  scale?: number;
}

type StubbedWindow = Window & {
  showViewport: (next: Viewport, event?: 'resize' | 'scroll') => void;
};

test.use({ viewport: PHONE, hasTouch: true });

test.beforeEach(async ({ page }) => {
  // Desktop Chromium does not emulate the on-screen keyboard, so the visual
  // viewport is a stub that the test makes smaller
  await page.addInitScript(() => {
    const state: Viewport = {};
    const viewport = Object.defineProperties(new EventTarget(), {
      width: { get: () => window.innerWidth },
      height: { get: () => state.height ?? window.innerHeight },
      offsetTop: { get: () => state.offsetTop ?? 0 },
      scale: { get: () => state.scale ?? 1 },
    });
    Object.defineProperty(window, 'visualViewport', { get: () => viewport });
    (window as unknown as StubbedWindow).showViewport = (next, event) => {
      Object.assign(state, next);
      if (event) viewport.dispatchEvent(new Event(event));
    };
  });
  await gotoHydrated(page, '/combobox');
});

const client = (page: Page) =>
  page.getByRole('combobox', { name: 'Client required' });
const listOf = (page: Page) => page.locator('.combobox-popup:popover-open');

/** Changes the stubbed viewport, and fires `event` on it when one is named */
function showViewport(page: Page, next: Viewport, event?: 'resize' | 'scroll') {
  return page.evaluate(
    ([next, event]) =>
      (window as unknown as StubbedWindow).showViewport(next, event),
    [next, event] as const,
  );
}

/** Scrolls the page until the field starts `top` pixels down */
async function placeField(combobox: Locator, top: number) {
  await combobox.evaluate((element, top) => {
    const box = element.closest('.combobox-control')!.getBoundingClientRect();
    window.scrollBy({ top: box.top - top, behavior: 'instant' });
  }, top);
  expect(Math.abs((await fieldBox(combobox)).top - top)).toBeLessThan(1);
}

function fieldBox(combobox: Locator) {
  return combobox.evaluate((element) => {
    const { top, bottom } = element
      .closest('.combobox-control')!
      .getBoundingClientRect();
    return { top, bottom };
  });
}

async function listBox(page: Page) {
  const { y, height } = (await listOf(page).boundingBox())!;
  return { top: y, bottom: y + height, height };
}

/** The list lies between `top` and `bottom`, and leaves the field free */
async function expectListWithin(
  combobox: Locator,
  { top, bottom }: { top: number; bottom: number },
) {
  await expect
    .poll(async () => {
      const list = await listBox(combobox.page());
      const field = await fieldBox(combobox);
      return (
        list.top >= top &&
        list.bottom <= bottom &&
        (list.top >= field.bottom || list.bottom <= field.top)
      );
    })
    .toBe(true);
}

async function expectFieldWithin(
  combobox: Locator,
  { top, bottom }: { top: number; bottom: number },
) {
  await expect
    .poll(async () => {
      const field = await fieldBox(combobox);
      return field.top >= top && field.bottom <= bottom;
    })
    .toBe(true);
}

async function openList(combobox: Locator, top: number) {
  await combobox.focus();
  await placeField(combobox, top);
  await combobox.press('ArrowDown');
  await expect(listOf(combobox.page())).toBeVisible();
}

/** Past the composable's wait for the keyboard to settle: nothing to poll for */
const settle = (page: Page) => page.waitForTimeout(500);

test('ComboBox: a keyboard that comes up under the open list shortens it to the visible part, and leaving gives the room back', async ({
  page,
}) => {
  const combobox = client(page);
  await openList(combobox, LIST_REACHES_UNDER);
  const full = await listBox(page);
  expect(full.bottom).toBeGreaterThan(ABOVE_KEYBOARD);

  await showViewport(page, { height: ABOVE_KEYBOARD }, 'resize');
  await expectListWithin(combobox, { top: 0, bottom: ABOVE_KEYBOARD });

  await showViewport(page, { height: PHONE.height }, 'resize');
  await expect.poll(async () => (await listBox(page)).height).toBe(full.height);
});

test('ComboBox: a list opened with the keyboard already up keeps to the visible part', async ({
  page,
}) => {
  const combobox = client(page);
  await showViewport(page, { height: ABOVE_KEYBOARD });

  await openList(combobox, LIST_REACHES_UNDER);

  await expectListWithin(combobox, { top: 0, bottom: ABOVE_KEYBOARD });
});

test('ComboBox: the open list follows the visual viewport as it scrolls', async ({
  page,
}) => {
  const combobox = client(page);
  await showViewport(page, { height: ABOVE_KEYBOARD, offsetTop: 200 });
  await openList(combobox, LIST_REACHES_UNDER);
  expect((await listBox(page)).bottom).toBeGreaterThan(ABOVE_KEYBOARD);

  await showViewport(page, { offsetTop: 0 }, 'scroll');

  await expectListWithin(combobox, { top: 0, bottom: ABOVE_KEYBOARD });
});

test('ComboBox: a list above its field starts no higher than the visible part', async ({
  page,
}) => {
  const combobox = client(page);
  // Too little room above the field for the whole list, once the top is cut off
  const visibleTop = 300;
  const fieldTop = 600;
  await showViewport(page, { height: 400, offsetTop: visibleTop });

  await openList(combobox, fieldTop);

  await expectListWithin(combobox, { top: visibleTop, bottom: fieldTop });
});

for (const [name, offsetTop, start] of [
  ['under the keyboard', 0, UNDER_KEYBOARD],
  ['above what is visible', 300, 100],
] as const) {
  test(`ComboBox: a field ${name} is scrolled into view`, async ({ page }) => {
    const combobox = client(page);
    const visible = { top: offsetTop, bottom: offsetTop + ABOVE_KEYBOARD };
    await openList(combobox, start);

    await showViewport(page, { height: ABOVE_KEYBOARD, offsetTop }, 'resize');

    await expectFieldWithin(combobox, visible);
    await expectListWithin(combobox, visible);
  });
}

test('ComboBox: a field that stays in view under the keyboard is left where it is', async ({
  page,
}) => {
  const combobox = client(page);
  await openList(combobox, 100);
  const before = await fieldBox(combobox);

  await showViewport(page, { height: ABOVE_KEYBOARD }, 'resize');
  await settle(page);

  expect(await fieldBox(combobox)).toEqual(before);
});

test('ComboBox: a pinch zoom is not taken for a keyboard, so nothing scrolls and the list keeps its size', async ({
  page,
}) => {
  const combobox = client(page);
  await openList(combobox, LIST_REACHES_UNDER);
  const before = { field: await fieldBox(combobox), list: await listBox(page) };

  await showViewport(
    page,
    { height: LIST_REACHES_UNDER - 50, scale: 2 },
    'resize',
  );
  await settle(page);

  expect(await fieldBox(combobox)).toEqual(before.field);
  expect(await listBox(page)).toEqual(before.list);
});

test('ComboBox: a closed list no longer follows the visual viewport', async ({
  page,
}) => {
  const combobox = client(page);
  await openList(combobox, LIST_REACHES_UNDER);
  await combobox.press('Escape');
  await expect(listOf(page)).toBeHidden();
  await expect(combobox).toBeFocused();
  await placeField(combobox, UNDER_KEYBOARD);
  const before = await fieldBox(combobox);

  await showViewport(page, { height: ABOVE_KEYBOARD }, 'resize');
  await showViewport(page, {}, 'scroll');
  await settle(page);

  expect(await fieldBox(combobox)).toEqual(before);
});

test('ComboBox: a list closed before the keyboard has settled scrolls nothing afterwards', async ({
  page,
}) => {
  const combobox = client(page);
  await openList(combobox, UNDER_KEYBOARD);
  const before = await fieldBox(combobox);

  // Both in one task, so Escape is always ahead of the wait
  await combobox.evaluate((element, height) => {
    (window as unknown as StubbedWindow).showViewport({ height }, 'resize');
    element.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
  }, ABOVE_KEYBOARD);
  await expect(listOf(page)).toBeHidden();
  await settle(page);

  expect(await fieldBox(combobox)).toEqual(before);
});

test('ComboBox multiple: with focus in its list, a hidden field does not pull the page back', async ({
  page,
}) => {
  const combobox = page.getByRole('combobox', {
    name: 'Statuses to show required',
  });
  await combobox.focus();
  await combobox.press('ArrowDown');
  await expect(listOf(page).getByRole('checkbox').first()).toBeFocused();
  await placeField(combobox, UNDER_KEYBOARD);
  const before = await fieldBox(combobox);

  await showViewport(page, { height: ABOVE_KEYBOARD }, 'resize');
  await settle(page);

  expect(await fieldBox(combobox)).toEqual(before);
});

test.describe('in a Dialog that scrolls', () => {
  // Low enough that the dialog's own content scrolls, as on a phone held sideways
  test.use({ viewport: { width: PHONE.height, height: 240 } });

  test('ComboBox: a field the keyboard hides is scrolled into view inside the dialog', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'Open dialog' }).click();
    const combobox = page
      .getByRole('dialog', { name: 'Choose a client' })
      .getByRole('combobox', { name: 'Default findings' });
    await combobox.click();
    await expect(listOf(page)).toBeVisible();
    const visible = {
      top: 0,
      bottom: (await fieldBox(combobox)).top + LESS_THAN_FIELD_HEIGHT,
    };

    await showViewport(page, { height: visible.bottom }, 'resize');

    await expectFieldWithin(combobox, visible);
  });
});

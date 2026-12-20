import { expect, test } from './test';
import {
  focusStop,
  focusWalk,
  gotoHydrated,
  sideScroll,
  tabKey,
} from './helpers';

/**
 * MarkdownPreview's `framed-images` on /markdown: an image takes its space
 * before it loads, which only a browser's layout shows.
 */
const IMAGE = '/favicon.svg?framed';

const svg = (width: number, height: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%"/></svg>`;

for (const [width, height] of [
  [1280, 800],
  [320, 568],
] as const) {
  test(`framed images: nothing moves when an image loads, at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    let load = () => {};
    const asked = new Promise<void>((resolve) => {
      load = resolve;
    });
    await page.route(
      (url) => url.href.endsWith(IMAGE),
      async (route) => {
        await asked;
        await route.fulfill({
          contentType: 'image/svg+xml',
          body: svg(2400, 3000),
        });
      },
    );

    await gotoHydrated(page, '/markdown');
    const text = page.locator('[data-case="framed-images"]');
    const image = text.getByRole('img');
    // A new element: one that has loaded shows its old image until then
    await image.evaluate((img: HTMLImageElement, src) => {
      const fresh = document.createElement('img');
      fresh.alt = img.alt;
      fresh.src = src;
      img.replaceWith(fresh);
    }, IMAGE);

    const size = () =>
      text.evaluate((element) => element.getBoundingClientRect().height);
    const before = await size();

    load();
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(2400);

    expect(await size()).toBe(before);
    expect((await image.boundingBox())!.height).toBeLessThanOrEqual(height / 2);
    expect(await sideScroll(page)).toBe(0);
  });
}

/**
 * MarkdownEditor: Tab and Shift+Tab leave CodeMirror's textbox, as in every
 * other field, also in a Dialog, where Escape closes the dialog.
 */
test('MarkdownEditor: Tab and Shift+Tab move focus out of the text', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  const section = page.locator('section[aria-labelledby="markdown-editor"]');
  const before = section.getByRole('switch', { name: 'autofocus (remounts)' });
  const textbox = section.getByRole('textbox', { name: 'Markdown Editor' });
  const after = page.getByRole('button', { name: 'Open editor in a dialog' });
  // CodeMirror renders only the lines in view; Tab would indent the first
  const firstLine = textbox.locator('.cm-line').first();
  await expect(textbox).toBeVisible();
  const text = await firstLine.textContent();

  await before.focus();
  const toolbar: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press(tabKey(page));
    if (await textbox.evaluate((el) => el === document.activeElement)) break;
    toolbar.push((await focusStop(page)).label);
  }
  await expect(textbox).toBeFocused();
  expect(toolbar.length).toBeGreaterThan(0);
  expect(toolbar.every((label) => /^button/.test(label))).toBe(true);

  await page.keyboard.press(tabKey(page));
  await expect(after).toBeFocused();
  expect(await firstLine.textContent()).toBe(text);

  await page.keyboard.press(tabKey(page, { reverse: true }));
  await expect(textbox).toBeFocused();
  await page.keyboard.press(tabKey(page, { reverse: true }));
  await expect(textbox).not.toBeFocused();
  expect((await focusStop(page)).label).toBe(toolbar.at(-1));
  expect(await firstLine.textContent()).toBe(text);
});

test('MarkdownEditor: in a Dialog, Tab walks round to the first stop both ways', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await page.getByRole('button', { name: 'Open editor in a dialog' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit a note' });
  const textbox = dialog.getByRole('textbox', { name: 'Note' });
  await expect(textbox).toBeVisible();
  await expect
    .poll(async () => (await focusStop(page, dialog)).inside)
    .toBe(true);
  const first = await focusStop(page, dialog);
  const text = await textbox.textContent();

  for (const reverse of [false, true]) {
    const stops = await focusWalk(page, 40, {
      reverse,
      within: dialog,
      until: first.key,
    });
    expect(stops.at(-1)!.key).toBe(first.key);
    expect(stops.filter((stop) => !stop.inside)).toEqual([]);
    expect(stops.some((stop) => /textbox.*Note/.test(stop.label))).toBe(true);
  }

  expect(await textbox.textContent()).toBe(text);
});

test('MarkdownEditor: Ctrl+M (Alt+Shift+M on macOS) makes Tab indent, and back', async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await page.getByRole('button', { name: 'Open editor in a dialog' }).click();
  const textbox = page
    .getByRole('dialog', { name: 'Edit a note' })
    .getByRole('textbox', { name: 'Note' });
  await textbox.click();
  await page.keyboard.press('Home');
  const mac = await page.evaluate(() => /Mac/.test(navigator.platform));
  const toggle = mac ? 'Alt+Shift+m' : 'Control+m';
  const text = await textbox.textContent();

  await page.keyboard.press(toggle);
  await page.keyboard.press('Tab');
  await expect(textbox).toBeFocused();
  await expect(textbox).toHaveText(`  ${text}`);

  await page.keyboard.press(toggle);
  await page.keyboard.press('Tab');
  await expect(textbox).not.toBeFocused();
});

test("MarkdownEditor: after Ctrl+M, Tab keeps indenting when the field's error clears", async ({
  page,
}) => {
  await gotoHydrated(page, '/markdown');
  await page.getByRole('button', { name: 'Open editor in a dialog' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit a note' });
  const textbox = dialog.getByRole('textbox', { name: 'Note' });
  await dialog.getByRole('switch', { name: 'custom-error' }).click();
  await expect(textbox).toHaveAttribute('aria-invalid', 'true');
  await textbox.click();
  await page.keyboard.press('Home');
  const mac = await page.evaluate(() => /Mac/.test(navigator.platform));
  const text = await textbox.textContent();

  await page.keyboard.press(mac ? 'Alt+Shift+m' : 'Control+m');
  await page.keyboard.press('Tab');
  await expect(textbox).not.toHaveAttribute('aria-invalid');
  await page.keyboard.press('Tab');

  await expect(textbox).toBeFocused();
  await expect(textbox).toHaveText(`    ${text}`);
});

import { expect, test } from './test';
import { gotoHydrated, sideScroll } from './helpers';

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

for (const mode of ['light', 'dark'] as const) {
  test(`a key keeps its own text color in white text, in ${mode} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: mode });
    await gotoHydrated(page, '/markdown');
    const key = page.locator('[data-case="markdown-keys"] kbd').first();
    const colors = () =>
      key.evaluate((element) => {
        const { color, backgroundColor } = getComputedStyle(element);
        return { color, backgroundColor };
      });
    const before = await colors();

    // As the text of a selected answer: the color of the key's background
    await key.evaluate((element, { backgroundColor }) => {
      element.parentElement!.style.color = backgroundColor;
    }, before);

    expect(await colors()).toEqual(before);
    expect(before.color).not.toBe(before.backgroundColor);
  });
}

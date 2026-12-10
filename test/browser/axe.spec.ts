import { expect, test } from './test';
import { runAxe } from './helpers';

const fixture = (body: string) =>
  `<!doctype html><html lang="en"><head><title>Targets</title></head><body><main><h1>Targets</h1>${body}</main></body></html>`;
const small = (name: string) =>
  `<button type="button" style="inline-size: 16px; block-size: 16px; padding: 0; border: 0">${name}</button>`;

const targetSize = async (page: Parameters<typeof runAxe>[0]) =>
  (await runAxe(page))
    .filter((violation) => violation.rule === 'target-size')
    .map((violation) => violation.target);

test.describe('runAxe() checks the target size (WCAG 2.5.8)', () => {
  test('a target under 24px with another inside its 24px circle fails', async ({
    page,
  }) => {
    await page.setContent(
      fixture(
        `<div style="display: flex; gap: 2px; font-size: 0">${small('A')}${small('B')}</div>`,
      ),
    );

    expect(await targetSize(page)).toHaveLength(2);
  });

  test('a target under 24px with room around it passes', async ({ page }) => {
    await page.setContent(
      fixture(`<div style="padding: 2rem; font-size: 0">${small('A')}</div>`),
    );

    expect(await targetSize(page)).toEqual([]);
  });

  test('a 24px target passes next to another', async ({ page }) => {
    await page.setContent(
      fixture(
        `<div style="display: flex; font-size: 0"><button type="button" style="inline-size: 24px; block-size: 24px; padding: 0; border: 0">A</button><button type="button" style="inline-size: 24px; block-size: 24px; padding: 0; border: 0">B</button></div>`,
      ),
    );

    expect(await targetSize(page)).toEqual([]);
  });
});

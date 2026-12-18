import { expect, test } from './test';
import { gotoHydrated } from './helpers';

/**
 * MfaCode on the playground's sign-in challenge: a code pasted from the
 * clipboard arrives whole (WCAG 3.3.8), which only a real paste shows.
 */

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await gotoHydrated(page, '/two-factor-authentication');
});

for (const [copied, kept] of [
  ['123 456', '123456'],
  ['123-456', '123456'],
  ['123 4567', '123456'],
] as const) {
  test(`a pasted ${copied} becomes ${kept} and can be sent`, async ({
    page,
  }) => {
    const code = page.getByRole('textbox', { name: 'Confirmation code' });
    await page.evaluate((text) => navigator.clipboard.writeText(text), copied);

    await code.focus();
    await page.keyboard.press('ControlOrMeta+V');

    await expect(code).toHaveValue(kept);
    expect(
      await code.evaluate((field: HTMLInputElement) => field.validity.valid),
    ).toBe(true);
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });
}

for (const width of [1280, 320]) {
  test(`six digits fit the field at ${width}px, the caret after the last`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const code = page.getByRole('textbox', { name: 'Confirmation code' });

    await code.fill('000000');
    await code.press('End');

    expect(
      await code.evaluate(
        (field: HTMLInputElement) =>
          field.scrollLeft === 0 && field.scrollWidth <= field.clientWidth,
      ),
    ).toBe(true);
  });
}

// A browser test: the tile hides its radio with CSS, which happy-dom does not apply
import { expect, test } from './test';
import { focusRingContrast, gotoHydrated } from './helpers';

/**
 * Radio's `tile` variant, as LanguageSelect's field on /form: the hidden
 * radio still takes the keyboard, and focus shows on the tile.
 */
test('a tile radio takes Tab and the arrow keys, and its focus ring keeps 3:1', async ({
  page,
}) => {
  await gotoHydrated(page, '/form');
  const group = page.locator('.form-language-theme .language-select-field');
  const dutch = group.getByRole('radio', { name: 'Nederlands' });
  const english = group.getByRole('radio', { name: 'English' });
  await expect(english).toBeChecked();

  await english.focus();
  await expect(english).toBeFocused();
  const tile = page.locator(
    'label[for="' + (await english.getAttribute('id')) + '"]',
  );
  // The ring is the tile's outline: the helper reads a color even without one
  await expect(tile).toHaveCSS('outline-style', 'solid');
  expect(await focusRingContrast(tile)).toBeGreaterThanOrEqual(3);

  await page.keyboard.press('ArrowLeft');
  await expect(dutch).toBeChecked();
  await expect(dutch).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(dutch).not.toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dutch).toBeFocused();
});

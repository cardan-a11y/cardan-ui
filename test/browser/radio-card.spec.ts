// A browser test: the card's click area and focus ring are CSS, which happy-dom does not apply
import { expect, test } from './test';
import { focusRingContrast, gotoHydrated } from './helpers';

/** Radio's `card` variant, as the RadioGroup with cards on /form. */
test('a card radio is chosen by a click on its description, takes the arrow keys and shows focus on the card', async ({
  page,
}) => {
  await gotoHydrated(page, '/form');
  const group = page.getByRole('group', {
    name: 'What do you want to have tested?',
  });
  const website = group.getByRole('radio', { name: 'Website' });
  const app = group.getByRole('radio', { name: 'Mobile app' });
  await expect(website).toBeChecked();

  // The label covers the card, so a pointer on the description lands on it
  await group.getByText('An app for iOS or Android').click({ force: true });
  await expect(app).toBeChecked();

  await app.focus();
  await page.keyboard.press('ArrowRight');
  const document = group.getByRole('radio', { name: 'Document' });
  await expect(document).toBeChecked();
  await expect(document).toBeFocused();

  const card = group.locator('.radio-variant--card', {
    has: page.getByRole('radio', { name: 'Document' }),
  });
  await expect(card).toHaveCSS('outline-style', 'solid');
  expect(await focusRingContrast(card)).toBeGreaterThanOrEqual(3);
});

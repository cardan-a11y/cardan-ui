import type { Locator } from '@playwright/test';
import { expect, test } from './test';
import { focusObscuredBy, gotoHydrated } from './helpers';

/** useResultsFocus() and useHashFocus() on the playground's /empty-message */

const scrollToFootOfViewport = (locator: Locator) =>
  locator.evaluate((el) =>
    window.scrollBy(0, el.getBoundingClientRect().bottom - window.innerHeight),
  );

test('after a filter is applied, the results heading has focus and is in view', async ({
  page,
}) => {
  await gotoHydrated(page, '/empty-message');
  const section = page.getByRole('region', {
    name: 'A list that changes in place',
  });
  const submit = section.getByRole('button', { name: 'Show courses' });
  const heading = section.getByRole('heading', { level: 3 });

  await section.getByLabel('Course level').selectOption('AA');
  await submit.focus();
  await scrollToFootOfViewport(submit);
  await expect(heading).not.toBeInViewport();
  await page.keyboard.press('Enter');

  await expect(heading).toHaveText('3 of 8 courses');
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport({ ratio: 1 });
  expect(await focusObscuredBy(page)).toBeNull();
});

test('an address with a hash focuses content that renders after the page, and brings it into view', async ({
  page,
}) => {
  await gotoHydrated(page, '/empty-message#course-news');
  const note = page
    .getByRole('region', { name: 'An address that names late content' })
    .getByText('The next course starts in March');

  await expect(note).toBeFocused();
  await expect(note).toBeInViewport({ ratio: 1 });
  expect(await focusObscuredBy(page)).toBeNull();
});

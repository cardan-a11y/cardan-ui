import { expect, test } from './test';
import { gotoHydrated } from './helpers';

/** The playground's /changelog: ten releases per page, the page in the address */

test('the next page is in the address, takes focus, and Back returns', async ({
  page,
}) => {
  await gotoHydrated(page, '/changelog');
  const headings = page.getByRole('main').getByRole('heading', { level: 2 });
  await expect(headings).toHaveCount(10);
  const newest = await headings.first().textContent();

  await page.getByRole('button', { name: 'Next page' }).press('Enter');

  await expect(page).toHaveURL(/\/changelog\?page=2$/);
  const releases = page.getByRole('region', { name: /^Releases, page 2 of/ });
  await expect(releases).toBeFocused();
  await expect(headings.first()).toBeInViewport();
  await expect(headings.first()).not.toHaveText(newest!);

  await page.goBack();
  await expect(page).toHaveURL(/\/changelog$/);
  await expect(headings.first()).toHaveText(newest!);
});

test('a direct link opens its page, and one past the end the last page', async ({
  page,
}) => {
  await gotoHydrated(page, '/changelog?page=2');
  await expect(
    page.getByRole('region', { name: /^Releases, page 2 of/ }),
  ).toBeVisible();

  await gotoHydrated(page, '/changelog?page=999');
  await expect(
    page.getByRole('region', { name: /^Releases, page (\d+) of \1$/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Cardan UI 2.0.0', exact: true }),
  ).toBeVisible();
});

test('a release in sections has a heading per kind under its title', async ({
  page,
}) => {
  await gotoHydrated(page, '/changelog');
  const release = page
    .getByRole('region', { name: /^Releases/ })
    .locator('.changelog-entry')
    .filter({
      has: page.getByRole('heading', { name: 'Cardan UI 2.10.3', exact: true }),
    });

  await expect(release.getByRole('heading', { level: 3 })).toHaveText([
    'New features',
    'Improvements',
  ]);
  await expect(release.locator('time')).toHaveText('28 December 2026');
});

test('releases are the gap of their list apart, without the margin of a demo page card', async ({
  page,
}) => {
  await gotoHydrated(page, '/changelog');
  const cards = page.locator('.changelog-entry');
  const first = (await cards.nth(0).boundingBox())!;
  const second = (await cards.nth(1).boundingBox())!;
  const gap = await page
    .getByRole('region', { name: /^Releases/ })
    .evaluate((list) => parseFloat(getComputedStyle(list).rowGap));

  expect(second.y - (first.y + first.height)).toBeCloseTo(gap, 0);
});

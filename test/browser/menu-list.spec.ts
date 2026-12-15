import { expect, test } from './test';
import { gotoHydrated, lineContrast } from './helpers';

/**
 * MenuList's lines between its groups: forced colors draw them, in a Popover
 * (/tooltip, the `menu` variant) and in the sidebar (/layout's AppSidebar).
 */
test('forced colors draw the lines of a MenuList in a Popover', async ({
  page,
}) => {
  await gotoHydrated(page, '/tooltip');
  await page.emulateMedia({ forcedColors: 'active' });
  await page.getByRole('button', { name: 'Grouped actions' }).click();
  const list = page.getByRole('navigation', { name: 'Grouped actions' });
  await expect(list).toBeVisible();

  expect(await lineContrast(list.locator('li > hr'))).toBeGreaterThanOrEqual(3);
});

test('forced colors draw the lines of a MenuList in the sidebar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoHydrated(page, '/layout');
  await page.emulateMedia({ forcedColors: 'active' });
  const list = page.getByRole('navigation', { name: 'Demo navigation' });

  expect(await lineContrast(list.locator('li > hr'))).toBeGreaterThanOrEqual(3);
});

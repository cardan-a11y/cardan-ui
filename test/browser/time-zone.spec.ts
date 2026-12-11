import { expect, test } from './test';

// 23:30 UTC on 10 November 2026, on the playground's /dates
const row = /formatDateTime\('2026-11-10T23:30:00Z', 'datetime', locale\)/;
const elementRow =
  /<DateTime datetime="2026-11-10T23:30:00Z" format="datetime" \/>/;
const dayElementRow = /<DateTime datetime="2026-11-10" \/>/;
const dayRow = /formatDateTime\('2026-11-10', 'long', locale\)/;

test('the server writes a moment in Amsterdam time', async ({ request }) => {
  const html = await (await request.get('/dates')).text();

  expect(html).toContain('11/11/2026, 00:30');
  expect(html).not.toContain('10/11/2026, 15:30');
});

for (const [timezoneId, english, dutch] of [
  ['America/Los_Angeles', '10/11/2026, 15:30', '10-11-2026, 15:30'],
  ['Asia/Tokyo', '11/11/2026, 08:30', '11-11-2026, 08:30'],
  ['Europe/Amsterdam', '11/11/2026, 00:30', '11-11-2026, 00:30'],
] as const) {
  test.describe(`a reader in ${timezoneId}`, () => {
    test.use({ timezoneId });

    // The console guard fails this on a hydration mismatch
    test('reads a moment in their own time once a server-rendered page has hydrated', async ({
      page,
    }) => {
      await page.goto('/dates');

      const cells = page.getByRole('row', { name: row }).getByRole('cell');
      await expect(cells.nth(0)).toHaveText(english);
      await expect(cells.nth(1)).toHaveText(dutch);
    });

    test('reads a day without a time as that day', async ({ page }) => {
      await page.goto('/dates');

      const cells = page.getByRole('row', { name: dayRow }).getByRole('cell');
      // Waits for the zone to have changed, in the row above
      await expect(
        page.getByRole('row', { name: row }).getByRole('cell').nth(0),
      ).toHaveText(english);
      await expect(cells.nth(0)).toHaveText('10 November 2026');
      await expect(cells.nth(1)).toHaveText('10 november 2026');
    });

    test('reads their own time in a DateTime, with the moment in its attribute', async ({
      page,
    }) => {
      await page.goto('/dates');

      const time = page.getByRole('row', { name: elementRow }).locator('time');
      await expect(time).toHaveText(english);
      await expect(time).toHaveAttribute(
        'datetime',
        '2026-11-10T23:30:00.000Z',
      );
      const day = page
        .getByRole('row', { name: dayElementRow })
        .locator('time');
      await expect(day).toHaveText('10 November 2026');
      await expect(day).toHaveAttribute('datetime', '2026-11-10');
    });

    test('is shown that time in a DateTime before the page hydrates', async ({
      page,
      pageErrors,
    }) => {
      // The app's scripts never arrive: only the HTML and its inline scripts
      await page.route(/\/_nuxt\/.*\.js/, (route) => route.abort());
      pageErrors.expect(/Failed to load resource: net::ERR_FAILED/);
      await page.goto('/dates');

      await expect(
        page.getByRole('row', { name: elementRow }).locator('time'),
      ).toHaveText(english);
    });

    test('reads their own time at once on a page the browser renders', async ({
      page,
    }) => {
      await page.goto('/numbers');
      await page.getByRole('link', { name: 'Dates & Times' }).first().click();

      await expect(
        page.getByRole('row', { name: row }).getByRole('cell').nth(0),
      ).toHaveText(english);
    });
  });
}

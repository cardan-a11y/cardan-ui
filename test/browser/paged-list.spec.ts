import { expect, test } from './test';
import { gotoHydrated } from './helpers';

/** usePagedList() on the playground's /table page, on its demo API */

test('the first page comes with the server’s HTML; another page sends one request and takes focus, and a filter returns to page 1', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/api/demo/criteria')
      requests.push(decodeURIComponent(url.search));
  });

  await gotoHydrated(page, '/table');
  const table = page.getByRole('table', {
    name: 'Success criteria from an API',
  });
  const pagination = page.getByRole('navigation', {
    name: 'Pagination of the success criteria from an API',
  });
  await expect(table.getByRole('rowheader')).toHaveCount(5);
  const first = await table.getByRole('rowheader').first().textContent();
  expect(requests).toEqual([]);

  await pagination.getByRole('button', { name: 'Next page' }).focus();
  await page.keyboard.press('Enter');

  await expect(pagination).toContainText('page 2 of');
  await expect(table.getByRole('rowheader').first()).not.toHaveText(first!);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.activeElement?.querySelector('table caption')?.textContent,
      ),
    )
    .toBe('Success criteria from an API');
  expect(requests).toEqual(['?page=2&per_page=5']);

  await page
    .getByRole('region', { name: 'A list that an API pages' })
    .getByLabel('Level', { exact: true })
    .selectOption('AAA');
  await expect(pagination).toContainText('page 1 of');
  await expect(table).not.toHaveAttribute('aria-busy');
  expect(requests.slice(1)).toEqual(['?page=1&per_page=5&filter[level]=AAA']);
});

/** useQueryFilters() on the same page: the filter and the page in the address */

const sharedTable = 'Success criteria with a link to share';

test('a shared link shows its filter and page in the server’s HTML, and its form', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/demo/criteria')
      requests.push(request.url());
  });

  await gotoHydrated(page, '/table?level=AAA&page=2');

  const table = page.getByRole('table', { name: sharedTable });
  await expect(table.getByRole('rowheader')).toHaveCount(5);
  await expect(
    table.getByRole('row').nth(1).getByRole('cell').last(),
  ).toHaveText('AAA');
  await expect(
    page.getByRole('navigation', {
      name: `Pagination of the ${sharedTable.toLowerCase()}`,
    }),
  ).toContainText('page 2 of');
  await expect(
    page
      .getByRole('region', { name: 'Filters and the page in the address' })
      .getByLabel('Level', { exact: true }),
  ).toHaveValue('AAA');
  expect(requests).toEqual([]);
});

test('applying a filter and turning a page each add one history entry; Back returns the list, the form and focus, and a page past the last one leaves no entry', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname === '/api/demo/criteria')
      requests.push(decodeURIComponent(url.search));
  });
  const path = () => {
    const url = new URL(page.url());
    return url.pathname + url.search;
  };

  await gotoHydrated(page, '/table');
  const region = page.getByRole('region', {
    name: 'Filters and the page in the address',
  });
  const level = region.getByLabel('Level', { exact: true });
  const table = page.getByRole('table', { name: sharedTable });
  const pagination = page.getByRole('navigation', {
    name: `Pagination of the ${sharedTable.toLowerCase()}`,
  });
  const focusedTable = () =>
    page.evaluate(
      () => document.activeElement?.querySelector('table caption')?.textContent,
    );

  await level.selectOption('AA');
  expect(path()).toBe('/table');
  expect(requests).toEqual([]);

  await region.getByRole('button', { name: 'Apply filter' }).click();
  await expect(page).toHaveURL(/\/table\?level=AA$/);
  await expect(
    table.getByRole('row').nth(1).getByRole('cell').last(),
  ).toHaveText('AA');
  await expect.poll(focusedTable).toBe(sharedTable);

  await pagination.getByRole('button', { name: 'Next page' }).click();
  await expect(page).toHaveURL(/\/table\?level=AA&page=2$/);
  await expect(pagination).toContainText('page 2 of');
  expect(requests).toEqual([
    '?page=1&per_page=5&filter[level]=AA',
    '?page=2&per_page=5&filter[level]=AA',
  ]);

  await level.selectOption('A');
  await region.getByRole('button', { name: 'Apply filter' }).click();
  await expect(page).toHaveURL(/\/table\?level=A$/);
  await expect(pagination).toContainText('page 1 of');
  expect(requests.slice(2)).toEqual(['?page=1&per_page=5&filter[level]=A']);

  await page.goBack();
  await expect(page).toHaveURL(/\/table\?level=AA&page=2$/);
  await expect(pagination).toContainText('page 2 of');
  await expect(level).toHaveValue('AA');
  await expect.poll(focusedTable).toBe(sharedTable);
  expect(requests.slice(3)).toEqual(['?page=2&per_page=5&filter[level]=AA']);

  await region.getByRole('button', { name: 'Reset filter' }).click();
  await expect(page).toHaveURL(/\/table$/);
  await expect(level).toHaveValue('');

  await page.goto('/buttons');
  await gotoHydrated(page, '/table?level=AAA&page=99');
  await expect(page).toHaveURL(/\/table\?level=AAA&page=\d$/);
  await expect(table.getByRole('rowheader').first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/buttons$/);
});

test('leaving the page sends no request for its list', async ({ page }) => {
  await gotoHydrated(page, '/table?level=AAA&page=2');
  const requests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/demo/criteria')
      requests.push(request.url());
  });

  await page.getByRole('link', { name: 'Changelog', exact: true }).click();
  await expect(page).toHaveURL(/\/changelog$/);
  await page.waitForLoadState('networkidle');
  expect(requests).toEqual([]);
});

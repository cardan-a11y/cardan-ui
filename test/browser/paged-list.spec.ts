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

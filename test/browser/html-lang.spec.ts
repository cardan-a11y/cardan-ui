// The playground's default locale is English; the layer's is Dutch.
import { expect, test } from './test';
import { gotoHydrated } from './helpers';

for (const [kind, path] of [
  ['a server-rendered page', '/buttons'],
  ['the shell of an ssr: false route', '/login'],
] as const) {
  test(`${kind} is served with the default locale's lang`, async ({
    request,
  }) => {
    const html = await (await request.get(path)).text();

    expect(html.match(/<html[^>]*>/)?.[0]).toMatch(/\slang="en"/);
  });
}

test('the link of a reset email in other letters opens in its language', async ({
  page,
}) => {
  await gotoHydrated(page, '/Reset-Password/abc?locale=nl');

  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
});

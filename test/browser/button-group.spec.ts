import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated } from './helpers';

/** The top and left edge and the width of each button */
async function boxes(buttons: Locator) {
  const all = await buttons.all();
  return Promise.all(all.map(async (button) => (await button.boundingBox())!));
}

/** Takes every rule that names `.button-group` out of the page's stylesheets */
async function withoutButtonGroupClass(page: Page) {
  const removed = await page.evaluate(() => {
    let count = 0;
    const prune = (
      list: CSSRuleList,
      owner: CSSStyleSheet | CSSGroupingRule,
    ) => {
      for (let index = list.length - 1; index >= 0; index--) {
        const rule = list[index]!;
        if (
          rule instanceof CSSStyleRule &&
          /(^|[^-])\.button-group\b/.test(rule.selectorText)
        ) {
          owner.deleteRule(index);
          count++;
        } else if (rule instanceof CSSGroupingRule) prune(rule.cssRules, rule);
      }
    };
    for (const sheet of document.styleSheets) prune(sheet.cssRules, sheet);
    return count;
  });
  expect(
    removed,
    'the playground loads the template’s .button-group',
  ).toBeGreaterThan(0);
}

async function expectRow(buttons: Locator, count: number) {
  await expect(buttons).toHaveCount(count);
  const [first, ...rest] = await boxes(buttons);
  for (const box of rest) {
    expect(box.y).toBeCloseTo(first!.y, 0);
    expect(box.x).toBeGreaterThan(first!.x + first!.width);
  }
}

test.describe('stack', () => {
  test('puts the buttons in a full-width column in a narrow container, in a row in a wide one', async ({
    page,
  }) => {
    await gotoHydrated(page, '/button-group');

    const narrow = page.getByRole('group', { name: 'Narrow box' });
    const narrowBox = (await narrow.boundingBox())!;
    const [first, second] = await boxes(narrow.getByRole('button'));
    expect(second!.y).toBeGreaterThan(first!.y + first!.height - 1);
    for (const box of [first!, second!]) {
      expect(box.x).toBeCloseTo(narrowBox.x, 0);
      expect(box.width).toBeCloseTo(narrowBox.width, 0);
    }

    await expectRow(
      page.getByRole('group', { name: 'Wide box' }).getByRole('button'),
      2,
    );
  });

  test('stacks the wide box too once the screen is narrow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await gotoHydrated(page, '/button-group');

    const wide = page.getByRole('group', { name: 'Wide box' });
    const [first, second] = await boxes(wide.getByRole('button'));
    expect(second!.y).toBeGreaterThan(first!.y + first!.height - 1);
    expect(first!.width).toBeCloseTo((await wide.boundingBox())!.width, 0);
  });
});

test('MfaSettings keeps its buttons in a row without .button-group in the stylesheet', async ({
  page,
  baseURL,
}) => {
  await page.context().addCookies([
    { name: 'demo-session', value: '1', url: baseURL! },
    {
      name: 'demo-profile',
      value: encodeURIComponent(JSON.stringify({ mfa_enabled: true })),
      url: baseURL!,
    },
  ]);
  await gotoHydrated(page, '/auth/account');
  const settings = page.getByRole('region', { name: 'MFA settings' });
  await expect(
    settings.getByRole('button', { name: 'Disable MFA' }),
  ).toBeVisible();

  await withoutButtonGroupClass(page);

  await expectRow(settings.getByRole('button'), 2);
});

test('CookiesDialog keeps Accept and Deny in a row without .button-group in the stylesheet', async ({
  page,
}) => {
  await gotoHydrated(page, '/cookies');
  const dialog = page.getByRole('dialog', { name: 'Cookies' });
  await expect(dialog).toBeVisible();

  await withoutButtonGroupClass(page);

  await expectRow(dialog.getByRole('button', { name: /^(Accept|Deny)$/ }), 2);
});

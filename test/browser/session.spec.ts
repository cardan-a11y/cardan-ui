import type { Locator, Page } from '@playwright/test';
import { expect, test as base } from './test';
import { withApi, type Api, type Handler } from './api';
import { gotoHydrated, loginPage, runAxe, settled } from './helpers';

const SESSION = 'GET /api/v1/session';
const EXTEND = 'POST /api/v1/session/extend';

const test = withApi(base, expect, {
  routes: {
    'GET /sanctum/csrf-cookie': () => ({ status: 204 }),
    'GET /api/user': () => ({
      body: {
        data: {
          name: 'Demo User',
          email: 'demo@example.com',
          mfa_enabled: true,
        },
      },
    }),
    // The account menu saves a language picked in it to the profile
    'PUT /api/v1/profile': ({ body }) => ({
      body: {
        data: {
          name: 'Demo User',
          email: 'demo@example.com',
          mfa_enabled: true,
          ...(body as object),
        },
      },
    }),
    'GET /api/v1/password-policy': () => ({
      body: { data: { min_length: 14, max_length: 128 } },
    }),
  },
  headers: { 'Set-Cookie': 'XSRF-TOKEN=browser-suite; Path=/; SameSite=Lax' },
});

const status = (remaining: number, endsAtLimit = true) => ({
  body: {
    data: {
      id: 'current',
      type: 'session',
      signed_in: true,
      kind: 'customer',
      timeout_seconds: 28800,
      remaining_seconds: remaining,
      warning_seconds: 120,
      ends_at_limit: endsAtLimit,
    },
  },
});

const SIGNED_OUT = {
  body: {
    data: {
      id: 'current',
      type: 'session',
      signed_in: false,
      kind: null,
      timeout_seconds: null,
      remaining_seconds: 0,
      warning_seconds: null,
      ends_at_limit: null,
    },
  },
};

const UNAUTHENTICATED = {
  status: 401,
  body: { message: 'Unauthenticated.' },
};

/** Answers in this order, the last one from then on */
function inTurn(...answers: ReturnType<Handler>[]): Handler {
  let i = 0;
  return () => answers[Math.min(i++, answers.length - 1)]!;
}

async function signIn(page: Page, api: Api, session: Handler) {
  await page.clock.install();
  api.answer({ [SESSION]: session });
  await gotoHydrated(page, '/auth');
}

const warning = (page: Page, name = 'Your session is about to end') =>
  page.getByRole('alertdialog', { name });
const ended = (page: Page, name = 'You have been signed out') =>
  page.getByRole('alertdialog', { name });
const extendButton = (page: Page) =>
  warning(page).getByRole('button', { name: 'Extend session' });

/** A second at a time: the status that plans the next request may come after any */
async function forwardUntilVisible(page: Page, locator: Locator) {
  await expect
    .poll(async () => {
      await page.clock.fastForward(1000);
      return locator.isVisible();
    })
    .toBe(true);
}

test('the warning opens with focus on "Extend session" and the time left', async ({
  page,
  api,
}) => {
  await signIn(page, api, () => status(90));

  await expect(warning(page)).toBeVisible();
  await expect(extendButton(page)).toBeFocused();
  await expect(warning(page)).toHaveAccessibleDescription(
    /Otherwise we will sign you out for your security in 1 minute and \d+ seconds\./,
  );
  expect(api.bodies(EXTEND)).toEqual([]);
});

test('"Extend session" extends once, confirms it and gives focus back', async ({
  page,
  api,
}) => {
  await signIn(page, api, inTurn(status(125), status(115)));
  const link = page.getByRole('link', { name: 'Login', exact: true });
  await link.focus();
  await forwardUntilVisible(page, warning(page));
  await expect(extendButton(page)).toBeFocused();
  api.answer({ [EXTEND]: () => status(28800) });

  await page.keyboard.press('Enter');

  await expect(warning(page)).toBeHidden();
  await expect(
    page.getByText('Your session was extended. You stay signed in.'),
  ).toBeVisible();
  await expect(link).toBeFocused();
  expect(api.bodies(EXTEND)).toHaveLength(1);
});

test('a warning that opens after the page moved focus gives it back there, not to a button clicked before', async ({
  page,
  api,
}) => {
  await signIn(page, api, inTurn(status(125), status(115)));
  const shell = page.locator('.app-shell');
  await page.getByRole('button', { name: 'Dark mode' }).click();
  await shell.evaluate((el: HTMLElement) => el.focus());
  await expect(shell).toBeFocused();
  await forwardUntilVisible(page, warning(page));
  api.answer({ [EXTEND]: () => status(28800) });

  await extendButton(page).press('Enter');

  await expect(warning(page)).toBeHidden();
  await expect(shell).toBeFocused();
});

test('a session that ends says so, and "Sign in again" leads back to this page', async ({
  page,
  api,
}) => {
  await signIn(page, api, inTurn(status(3), SIGNED_OUT));
  await expect(warning(page)).toBeVisible();

  await forwardUntilVisible(page, ended(page));
  const signInAgain = ended(page).getByRole('button', {
    name: 'Sign in again',
  });
  await expect(signInAgain).toBeFocused();
  expect(api.bodies(EXTEND)).toEqual([]);

  api.answer({ 'GET /api/user': () => UNAUTHENTICATED });
  await signInAgain.click();

  await expect(page).toHaveURL(loginPage('/auth', 'en'));
});

test('"Sign in again" keeps the language: Dutch before the end, Dutch on the login page', async ({
  page,
  api,
}) => {
  await signIn(page, api, inTurn(status(200), status(3), SIGNED_OUT));
  await switchToDutch(page);
  await expect.poll(() => api.requestsTo('/api/v1/session').length).toBe(1);
  await page.clock.fastForward(75_000);
  await forwardUntilVisible(page, warning(page, 'Je sessie verloopt bijna'));
  await forwardUntilVisible(page, ended(page, 'Je bent uitgelogd'));

  api.answer({ 'GET /api/user': () => UNAUTHENTICATED });
  await ended(page, 'Je bent uitgelogd')
    .getByRole('button', { name: 'Opnieuw inloggen' })
    .click();

  await expect(page).toHaveURL(loginPage('/auth', 'nl'));
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await expect(page.getByRole('button', { name: 'Inloggen' })).toBeVisible();
});

test('an extend refused as signed out shows that the session ended, not an error', async ({
  page,
  api,
  pageErrors,
}) => {
  pageErrors.expect(/status of 401/);
  await signIn(page, api, inTurn(status(90), SIGNED_OUT));
  api.answer({ [EXTEND]: () => UNAUTHENTICATED });
  await expect(extendButton(page)).toBeFocused();

  await page.keyboard.press('Enter');

  await expect(ended(page)).toBeVisible();
  await expect(
    ended(page).getByRole('button', { name: 'Sign in again' }),
  ).toBeFocused();
  await expect(ended(page).getByRole('alert')).toBeEmpty();
  expect(api.bodies(EXTEND)).toHaveLength(1);
  await page.clock.fastForward(1000);
  await expect(page.getByText(/your session has ended/)).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/auth');
});

test('another refusal of the extend shows the error, and the warning stays', async ({
  page,
  api,
  pageErrors,
}) => {
  pageErrors.expect(/status of 503/);
  await signIn(page, api, () => status(90));
  api.answer({
    [EXTEND]: () => ({ status: 503, body: { message: 'Service Unavailable' } }),
  });
  await expect(extendButton(page)).toBeFocused();

  await page.keyboard.press('Enter');

  await expect(warning(page).getByRole('alert')).not.toBeEmpty();
  await expect(warning(page)).toBeVisible();
  await expect(extendButton(page)).toBeVisible();
  expect(api.bodies(EXTEND)).toHaveLength(1);
});

test('Escape, also twice, leaves the warning and the end open with focus on their button', async ({
  page,
  api,
}) => {
  // Nine seconds of warning: the end comes with the next status, a few clock steps on
  await signIn(page, api, inTurn(status(9), SIGNED_OUT));
  await expect(warning(page)).toBeVisible();

  // Chrome closes a native dialog on the second Escape without a click or key between
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await expect(warning(page)).toBeVisible();
  await expect(extendButton(page)).toBeFocused();
  await expect(warning(page).getByRole('button')).toHaveCount(1);
  expect(api.bodies(EXTEND)).toEqual([]);

  await forwardUntilVisible(page, ended(page));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await expect(ended(page)).toBeVisible();
  await expect(
    ended(page).getByRole('button', { name: 'Sign in again' }),
  ).toBeFocused();
});

test('no warning while "remember me" signs the user straight back in', async ({
  page,
  api,
}) => {
  await signIn(page, api, () => status(90, false));

  await expect.poll(() => api.requestsTo('/api/v1/session').length).toBe(1);
  await page.clock.fastForward(30_000);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

/** Switches to Dutch in the account menu, before the warning makes the page inert */
async function switchToDutch(page: Page) {
  await page
    .getByRole('banner')
    .getByRole('button', { name: 'User menu C', exact: true })
    .click();
  const panel = page.locator('.user-menu-popover');
  await expect(panel).toBeVisible();
  await settled(page);
  await panel.getByText('Nederlands').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
}

const locales = [
  {
    code: 'en',
    warning: 'Your session is about to end',
    ended: 'You have been signed out',
  },
  {
    code: 'nl',
    warning: 'Je sessie verloopt bijna',
    ended: 'Je bent uitgelogd',
  },
];

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} mode`, () => {
    test.use({ colorScheme });

    for (const locale of locales) {
      test(`axe finds nothing in the warning and in the end, ${locale.code}`, async ({
        page,
        api,
      }) => {
        await signIn(page, api, inTurn(status(200), status(3), SIGNED_OUT));
        if (locale.code === 'nl') await switchToDutch(page);
        await expect
          .poll(() => api.requestsTo('/api/v1/session').length)
          .toBe(1);
        await page.clock.fastForward(75_000);

        await forwardUntilVisible(page, warning(page, locale.warning));
        await settled(page);
        expect(await runAxe(page)).toEqual([]);

        await forwardUntilVisible(page, ended(page, locale.ended));
        await settled(page);
        expect(await runAxe(page)).toEqual([]);
      });
    }
  });
}

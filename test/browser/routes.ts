import { readdirSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { gotoHydrated, settled } from './helpers';
import { DEMO_SESSION_COOKIE } from '../../.playground/server/utils/demoSession';

/** The routes of a Nuxt pages folder, from its file names */
const routesIn = (dir: string) =>
  readdirSync(new URL(`../../${dir}/`, import.meta.url), {
    recursive: true,
    encoding: 'utf8',
  })
    .filter((file) => file.endsWith('.vue'))
    .map((file) => `/${file.replace(/\.vue$/, '').replace(/(^|\/)index$/, '')}`)
    .sort();

export const routes = routesIn('.playground/pages');
export const authRoutes = routesIn('auth/app/pages');

/**
 * How the sweep reaches each page of the auth layer: a route in
 * auth/app/pages without an entry here fails the spec.
 */
export const AUTH_PAGES: Record<
  string,
  {
    /** The addresses, with the query a real visit carries */
    paths: string[];
    /** `unreachable`: the API does not say who the user is */
    state: 'visitor' | 'signed-in' | 'unreachable';
  }
> = {
  '/forgot-password': { paths: ['/forgot-password'], state: 'visitor' },
  '/login': { paths: ['/login'], state: 'visitor' },
  '/mfa-setup': { paths: ['/mfa-setup'], state: 'signed-in' },
  // The password email's link, in both shapes
  '/reset-password/[[token]]': {
    paths: [
      '/reset-password?token=demo&email=demo%40example.com',
      '/reset-password/demo?first_password=1',
    ],
    state: 'visitor',
  },
  '/two-factor-authentication': {
    paths: ['/two-factor-authentication'],
    state: 'visitor',
  },
  '/unreachable': {
    paths: ['/unreachable?redirect=%2Fauth%2Fprivate'],
    state: 'unreachable',
  },
};

/** A dialog, popover or menu, scanned open in light mode at desktop width */
export const OPEN_STATES: {
  name: string;
  route: string;
  /** Opens it and returns what shows */
  open: (page: Page) => Promise<Locator>;
}[] = [
  {
    name: 'Dialog',
    route: '/dialog',
    open: async (page) => {
      await page.getByRole('button', { name: 'Open dialog center' }).click();
      return page.getByRole('dialog', { name: 'Dialog title' });
    },
  },
  {
    name: 'CookiesDialog',
    route: '/dialog',
    open: async (page) => {
      await page.getByRole('button', { name: 'Open cookies dialog' }).click();
      return page.getByRole('dialog', { name: 'Cookies' });
    },
  },
  {
    name: 'MobileMenu',
    route: '/dialog',
    open: async (page) => {
      await page.getByRole('button', { name: 'Open left menu' }).click();
      return page.getByRole('dialog', { name: 'Mobile menu' });
    },
  },
  {
    name: 'Popover',
    route: '/tooltip',
    open: async (page) => {
      await page.getByRole('button', { name: 'More options' }).click();
      return page.getByRole('navigation', { name: 'More options' });
    },
  },
  {
    name: 'UserMenu',
    route: '/form',
    open: async (page) => {
      await page
        .getByRole('banner')
        .getByRole('button', { name: 'User menu C', exact: true })
        .click();
      return page.locator('.user-menu-popover');
    },
  },
  {
    name: 'Tooltip',
    route: '/tooltip',
    open: async (page) => {
      await page.getByRole('button', { name: 'Live regions' }).first().click();
      return page.getByText('Live regions are used').first();
    },
  },
  {
    name: 'DatePicker',
    route: '/form',
    open: async (page) => {
      const combobox = page.getByRole('combobox', { name: 'DatePicker' });
      await combobox.click();
      return page.locator(`#${await combobox.getAttribute('aria-controls')}`);
    },
  },
];

/**
 * Closes a dialog that is open on load (/cookies) without a choice, since it
 * makes the page behind it inert; the function it returns opens the dialog
 * again, as the visitor would.
 */
export async function closeDialogOnLoad(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Cookies' });
  if (!(await dialog.isVisible())) return async () => {};

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  return async () => {
    await page.getByRole('button', { name: /^Cookies/ }).click();
    await expect(dialog).toBeVisible();
    await settled(page);
  };
}

/** Switches the playground to Dutch as a user does: in the UserMenu. */
export async function switchToDutch(page: Page) {
  await page
    .getByRole('banner')
    .getByRole('button', { name: 'User menu C', exact: true })
    .click();
  const panel = page.locator('.user-menu-popover');
  await expect(panel).toBeVisible();
  await settled(page);
  // The label covers its radio, as a user sees it
  await panel.getByText('Nederlands').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
}

/**
 * Opens an address of an AUTH_PAGES route as its visitor or signed-in user,
 * in English or in Dutch.
 */
export async function gotoAuthPage(
  page: Page,
  route: string,
  path: string,
  { dutch = false } = {},
) {
  const { state } = AUTH_PAGES[route]!;
  const address = new URL(path, 'http://localhost');

  if (state === 'signed-in') {
    await page.context().addCookies([
      {
        name: DEMO_SESSION_COOKIE,
        value: '1',
        url: test.info().project.use.baseURL!,
      },
    ]);
  }

  if (state === 'unreachable') {
    // The app's own HTML in place of the API: no console error, as a 502 gives
    await page.route('**/api/user', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
    );
  }

  if (!dutch) {
    await gotoHydrated(page, path);
  } else if (state !== 'visitor') {
    // `?locale=` is for a visitor: a user switches on the way here
    await gotoHydrated(page, '/auth');
    await switchToDutch(page);
    await page
      .getByRole('link', {
        name:
          state === 'signed-in' ? 'MFA setup' : 'A page for signed-in users',
      })
      .click();
  } else {
    address.searchParams.set('locale', 'nl');
    await gotoHydrated(page, address.pathname + address.search);
  }
  await expect(page).toHaveURL((url) => url.pathname === address.pathname);
  await expect(page.locator('html')).toHaveAttribute(
    'lang',
    dutch ? 'nl' : 'en',
  );
}

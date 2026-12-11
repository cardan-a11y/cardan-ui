import { describe, it, expect, afterEach } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import {
  useCardanAuthConfig,
  useColorMode,
  useNuxtApp,
  useSanctumAuth,
  useToast,
} from '#imports';
import { AccountMenu, AuthHosts, MenuList } from '#components';
import {
  accessibleName,
  expectFocused,
  expectNoViolations,
  roleOf,
} from '../a11y';
import { api, requests } from '../api';
import { addRoutes, fakePopover } from '../dom';
import { fetchError } from '../fetch';
import { signIn, useScenario } from './fortify';
import { academy, auditor } from './scenarios';

/**
 * AccountMenu is UserMenu with the signed-in user's details, the app's own
 * links and signing out. The panel's keyboard path is UserMenu's, in the
 * browser (test/browser/usermenu.spec.ts, the playground's AccountMenu).
 */
describe('AccountMenu', () => {
  useScenario(academy);
  addRoutes('/account');

  const menu = ref<{ hideMenu: () => void; focusMenu: () => void }>();

  async function mountMenu(
    props: Record<string, unknown> = {},
    slots: Record<string, (props: never) => unknown> = {},
  ) {
    useCardanAuthConfig().endpoints.session = false;
    signIn(academy.user());

    const wrapper = await mountSuspended(
      defineComponent({
        render: () => [
          h(
            AccountMenu,
            { ...props, ref: menu },
            {
              items: ({ hideMenu }: { hideMenu: () => void }) =>
                h(MenuList, {
                  list: [
                    { id: 'account', label: 'My account', to: '/account' },
                    { id: 'close', label: 'Close me', onClick: hideMenu },
                  ],
                }),
              ...slots,
            },
          ),
          h(AuthHosts),
        ],
      }),
      { attachTo: document.body },
    );

    const trigger = wrapper.get('button[popovertarget]').element as HTMLElement;
    const panel = document.getElementById(
      trigger.getAttribute('popovertarget')!,
    )!;
    const popover = fakePopover(panel);
    const named = (name: string) =>
      Array.from(panel.querySelectorAll<HTMLElement>('a, button, nav')).find(
        (element) => accessibleName(element) === name,
      );

    return { wrapper, trigger, panel, popover, named };
  }

  it("shows the user's name and address from useAuth(), and their initials on the trigger", async () => {
    const { trigger, panel } = await mountMenu();

    expect(roleOf(trigger)).toBe('button');
    expect(accessibleName(trigger)).toBe('User menu AL');
    expect(panel.textContent).toContain('Ada Lovelace');
    expect(panel.textContent).toContain('ada@example.com');
  });

  it('takes the name, the address and the initials as props', async () => {
    const { trigger, panel } = await mountMenu({
      name: 'Grace Hopper',
      email: 'grace@example.com',
      initials: 'G',
    });

    expect(accessibleName(trigger)).toBe('User menu G');
    expect(panel.textContent).toContain('Grace Hopper');
    expect(panel.textContent).not.toContain('Ada Lovelace');
  });

  const hasGroup = (panel: HTMLElement, name: string) =>
    Array.from(panel.querySelectorAll('[role="radiogroup"], fieldset')).some(
      (group) => accessibleName(group) === name,
    );

  it('has the theme, and one navigation with the app’s links before Sign out', async () => {
    const { panel, named } = await mountMenu();

    expect(hasGroup(panel, 'Theme')).toBe(true);
    expect(hasGroup(panel, 'Language')).toBe(false);

    const navs = panel.querySelectorAll('nav');
    expect(navs).toHaveLength(1);
    expect(accessibleName(navs[0]!)).toBe('User menu');
    const items = Array.from(navs[0]!.querySelectorAll('a, button')).map(
      (item) => accessibleName(item),
    );
    expect(items).toEqual(['My account', 'Close me', 'Sign out']);
    expect(named('Sign out')).toBeDefined();

    await expectNoViolations();
  });

  it('has the language with `language`', async () => {
    const { panel } = await mountMenu({ language: true });

    expect(hasGroup(panel, 'Language')).toBe(true);
    await expectNoViolations();
  });

  it("closes from the app's own item with focus on the trigger", async () => {
    const { trigger, popover, named } = await mountMenu();
    await popover.show();

    named('Close me')!.click();
    await flushPromises();

    expect(popover.isOpen()).toBe(false);
    expectFocused(trigger);
  });

  it('signs out through LogoutDialog, after closing', async () => {
    const { popover, named } = await mountMenu();
    await popover.show();

    named('Sign out')!.click();
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve));
    await flushPromises();

    expect(popover.isOpen()).toBe(false);
    const dialog = document.querySelector('dialog[open]');
    expect(dialog && accessibleName(dialog)).toBe('Sign out');
  });

  it('adds to the name through the `name` slot', async () => {
    const { panel } = await mountMenu(
      {},
      {
        name: ({ userName }: { userName?: string }) => [
          h('span', userName),
          h('span', 'backoffice'),
        ],
      },
    );

    expect(panel.textContent).toContain('Ada Lovelace');
    expect(panel.textContent).toContain('backoffice');
    expect(panel.textContent).toContain('ada@example.com');
  });

  it('shows the `after-name` slot after the name, before the address', async () => {
    const { panel } = await mountMenu(
      {},
      { 'after-name': () => 'Administrator, Auditor' },
    );

    const text = panel.textContent!;
    const [name, roles, email] = [
      'Ada Lovelace',
      'Administrator, Auditor',
      'ada@example.com',
    ].map((part) => text.indexOf(part));
    expect(name).toBeGreaterThanOrEqual(0);
    expect(roles).toBeGreaterThan(name!);
    expect(email).toBeGreaterThan(roles!);
    await expectNoViolations();
  });

  it('shows the `under-name` slot on a line of its own, between the name and the address', async () => {
    const { panel } = await mountMenu(
      {},
      { 'after-name': () => 'Administrator', 'under-name': () => 'Duinhaven' },
    );

    const spanWith = (text: string) =>
      [...panel.querySelectorAll('span')].find(
        (span) => span.textContent?.trim() === text,
      )!;
    const row = spanWith('Ada Lovelace').parentElement!;
    expect(row.contains(spanWith('Administrator'))).toBe(true);
    expect(row.contains(spanWith('Duinhaven'))).toBe(false);

    const text = panel.textContent!;
    expect(text.indexOf('Duinhaven')).toBeGreaterThan(
      text.indexOf('Administrator'),
    );
    expect(text.indexOf('ada@example.com')).toBeGreaterThan(
      text.indexOf('Duinhaven'),
    );
    await expectNoViolations();
  });

  it('shows `icon` on the trigger in place of the initials, keeping its name', async () => {
    const { trigger } = await mountMenu({
      icon: 'material-symbols:signal-disconnected',
    });

    expect(accessibleName(trigger)).toBe('User menu');
    expect(trigger.textContent).not.toContain('AL');
  });

  it('closes, and focuses its trigger, through the methods it exposes', async () => {
    const { trigger, popover } = await mountMenu();
    await popover.show();

    menu.value!.hideMenu();
    await flushPromises();

    expect(popover.isOpen()).toBe(false);
    expectFocused(trigger);

    trigger.blur();
    menu.value!.focusMenu();
    await flushPromises();
    expectFocused(trigger);
  });

  /**
   * A theme or language picked in the menu goes to the profile, as JSON with
   * the app's method, and the answer becomes the user; the field comes from
   * `themeField` and `localeFields`.
   */
  describe('saving the choice to the profile', () => {
    afterEach(async () => {
      useColorMode().preference = 'system';
      await useNuxtApp().$i18n.setLocale('en');
    });

    const radioNamed = (panel: HTMLElement, name: string) =>
      Array.from(
        panel.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
      ).find((radio) => accessibleName(radio) === name)!;

    const profileUser = () =>
      useSanctumAuth<{ data: Record<string, unknown> }>().user.value?.data;

    it('saves the theme to `settings.theme` (Academy), and the answer becomes the user', async () => {
      api({
        'PUT /api/v1/profile': ({ body }) => ({
          data: academy.user(body as Record<string, unknown>),
        }),
      });
      const { panel } = await mountMenu();

      radioNamed(panel, 'Dark').click();
      await flushPromises();

      expect(requests('PUT /api/v1/profile').map(({ body }) => body)).toEqual([
        { settings: { theme: 'dark' } },
      ]);
      expect(profileUser()).toMatchObject({ settings: { theme: 'dark' } });
      expect(useColorMode().preference).toBe('dark');
      expect(useToast().toasts.value).toEqual([]);
    });

    it('saves the language to `preferred_locale` (Academy)', async () => {
      api({
        'PUT /api/v1/profile': ({ body }) => ({
          data: academy.user(body as Record<string, unknown>),
        }),
      });
      const { panel } = await mountMenu({ language: true });

      radioNamed(panel, 'Nederlands').click();
      await flushPromises();

      expect(requests('PUT /api/v1/profile').map(({ body }) => body)).toEqual([
        { preferred_locale: 'nl' },
      ]);
      expect(profileUser()).toMatchObject({ preferred_locale: 'nl' });
    });

    it('sends nothing when the profile already holds the choice', async () => {
      api({});
      useColorMode().preference = 'dark';
      const { panel } = await mountMenu({ language: true });
      signIn(academy.user({ preferred_locale: 'en' }));
      await flushPromises();

      // English is checked; the menu's change event fires only on another choice
      await useNuxtApp().$i18n.setLocale('nl');
      await flushPromises();
      radioNamed(panel, 'English').click();
      await flushPromises();

      expect(requests()).not.toContain('PUT /api/v1/profile');
    });

    it('sends nothing without a signed-in user', async () => {
      api({});
      const { panel } = await mountMenu();
      useSanctumAuth().user.value = null;
      await flushPromises();

      radioNamed(panel, 'Dark').click();
      await flushPromises();

      expect(requests()).not.toContain('PUT /api/v1/profile');
    });

    it('sends nothing with the profile endpoint `false`', async () => {
      api({});
      useCardanAuthConfig().endpoints.profile = false;
      const { panel } = await mountMenu({ language: true });

      radioNamed(panel, 'Dark').click();
      radioNamed(panel, 'Nederlands').click();
      await flushPromises();

      expect(requests()).toEqual([]);
      expect(useColorMode().preference).toBe('dark');
    });

    it('keeps the choice and shows the failure in a toast', async () => {
      api({
        'PUT /api/v1/profile': () => {
          throw fetchError(500, '<!doctype html><title>Server Error</title>');
        },
      });
      const { panel } = await mountMenu();

      radioNamed(panel, 'Dark').click();
      await flushPromises();

      expect(useColorMode().preference).toBe('dark');
      expect(useToast().toasts.value).toMatchObject([
        {
          color: 'red',
          label: 'Something went wrong. Please try again later.',
        },
      ]);
    });

    it('sends the last of two quick choices last, and keeps it', async () => {
      let answer: (() => void) | undefined;
      api({
        'PUT /api/v1/profile': async ({ body }) => {
          if (!answer) await new Promise<void>((done) => (answer = done));
          return { data: academy.user(body as Record<string, unknown>) };
        },
      });
      const { panel } = await mountMenu();

      radioNamed(panel, 'Dark').click();
      await flushPromises();
      radioNamed(panel, 'Light').click();
      await flushPromises();
      answer!();
      await flushPromises();

      expect(requests('PUT /api/v1/profile').map(({ body }) => body)).toEqual([
        { settings: { theme: 'dark' } },
        { settings: { theme: 'light' } },
      ]);
      expect(profileUser()).toMatchObject({ settings: { theme: 'light' } });
      expect(useColorMode().preference).toBe('light');
    });

    describe('Auditor', () => {
      useScenario(auditor);

      it('saves the language to `language` with PATCH, and not the theme', async () => {
        api({
          'PATCH /api/profile': ({ body }) => ({
            data: auditor.user(body as Record<string, unknown>),
          }),
        });
        const { panel } = await mountMenu({ language: true });

        radioNamed(panel, 'Dark').click();
        radioNamed(panel, 'Nederlands').click();
        await flushPromises();

        expect(requests()).toEqual(['PATCH /api/profile']);
        expect(requests('PATCH /api/profile')[0]!.body).toEqual({
          language: 'nl',
        });
      });
    });
  });
});

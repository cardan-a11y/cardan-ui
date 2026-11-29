import { describe, it, expect } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { useCardanAuthConfig } from '#imports';
import { AccountMenu, AuthHosts, MenuList } from '#components';
import {
  accessibleName,
  expectFocused,
  expectNoViolations,
  roleOf,
} from '../a11y';
import { addRoutes, fakePopover } from '../dom';
import { signIn, useScenario } from './fortify';
import { academy } from './scenarios';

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
    route?: string,
  ) {
    useCardanAuthConfig().endpoints.session = false;
    if (!props.guest) signIn(academy.user());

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
      { attachTo: document.body, route },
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

  it('shows `icon` on the trigger in place of the initials, keeping its name', async () => {
    const { trigger } = await mountMenu({
      icon: 'material-symbols:signal-disconnected',
    });

    expect(accessibleName(trigger)).toBe('User menu');
    expect(trigger.textContent).not.toContain('AL');
  });

  describe('with `guest`', () => {
    it('has the settings and the app’s links, no name or address, and Sign in back to this page in place of Sign out', async () => {
      const { trigger, panel, named } = await mountMenu(
        { guest: true, language: true },
        {},
        '/account?tab=profile',
      );

      expect(accessibleName(trigger)).toBe('User menu');
      expect(panel.textContent).not.toContain('Ada Lovelace');
      expect(hasGroup(panel, 'Theme')).toBe(true);
      expect(hasGroup(panel, 'Language')).toBe(true);

      const items = Array.from(panel.querySelectorAll('nav a, nav button')).map(
        (item) => accessibleName(item),
      );
      expect(items).toEqual(['My account', 'Close me', 'Sign in']);

      const signInLink = named('Sign in')!;
      expect(roleOf(signInLink)).toBe('link');
      const href = new URL(signInLink.getAttribute('href')!, location.href);
      expect(href.pathname).toBe('/login');
      expect(href.searchParams.get('redirect')).toBe('/account?tab=profile');

      await expectNoViolations();
    });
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
});

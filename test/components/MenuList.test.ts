import { describe, it, expect, vi } from 'vitest';
import { nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { MenuList } from '#components';
import { accessibleName, expectNoViolations, roleOf } from '../a11y';
import { addRoutes, addToPage, fakePopover } from '../dom';

/**
 * A navigation landmark with a list of links and buttons: not the ARIA
 * `menu` role, which is for application menus with arrow-key navigation. A
 * list in a list is a group inside the same landmark.
 */
addRoutes(
  '/dashboard',
  '/profile',
  '/billing',
  '/products',
  '/products/12',
  '/account',
);

const list: MenuItem[] = [
  { id: 1, label: 'Dashboard', to: '/dashboard' },
  { id: 2, label: 'Sign out' },
];

describe('MenuList', () => {
  it('is a navigation named by its heading, with a list of links and buttons', async () => {
    const wrapper = await mountSuspended(MenuList, {
      props: { list, label: 'Account', hTag: 'h3' },
      attachTo: document.body,
    });

    const nav = wrapper.get('nav');
    expect(roleOf(nav)).toBe('navigation');
    expect(accessibleName(nav)).toBe('Account');

    const heading = nav.get('h3');
    expect(roleOf(heading)).toBe('heading');
    expect(heading.text()).toBe('Account');

    // A list also where a stylesheet takes its bullets off
    const ul = nav.get('ul');
    expect(roleOf(ul)).toBe('list');
    expect(ul.findAll(':scope > li')).toHaveLength(2);

    expect(
      ul
        .findAll('a, button')
        .map((item) => [roleOf(item), accessibleName(item)]),
    ).toEqual([
      ['link', 'Dashboard'],
      ['button', 'Sign out'],
    ]);

    expect(wrapper.find('[role^="menu"]').exists()).toBe(false);

    await expectNoViolations();
  });

  it('is named by aria-label, or by the element aria-labelledby names', async () => {
    const wrapper = await mountSuspended(MenuList, {
      props: { list, ariaLabel: 'Components' },
      attachTo: document.body,
    });

    expect(accessibleName(wrapper.get('nav'))).toBe('Components');
    expect(wrapper.find('h1, h2, h3, h4, h5, h6').exists()).toBe(false);

    addToPage('<h2 id="settings-heading">Settings</h2>');
    await wrapper.setProps({ ariaLabelledby: 'settings-heading' });

    expect(accessibleName(wrapper.get('nav'))).toBe('Settings');
    await expectNoViolations();
  });

  it('makes a list in a list a group in the same landmark, named by its item', async () => {
    const wrapper = await mountSuspended(MenuList, {
      props: {
        list: [
          { id: 1, label: 'Dashboard', to: '/dashboard' },
          {
            id: 2,
            label: 'Settings',
            items: [
              { id: 3, label: 'Profile', to: '/profile' },
              { id: 4, label: 'Billing', to: '/billing' },
            ],
          },
        ],
        ariaLabel: 'Main navigation',
      },
      attachTo: document.body,
    });

    expect(wrapper.findAll('nav')).toHaveLength(1);

    const group = wrapper.get('[role="group"]');
    expect(roleOf(group)).toBe('group');
    expect(accessibleName(group)).toBe('Settings');
    expect(roleOf(group.get('ul'))).toBe('list');
    expect(group.findAll('a').map((link) => accessibleName(link))).toEqual([
      'Profile',
      'Billing',
    ]);

    await expectNoViolations();
  });

  it('emits the item clicked and runs its onClick, also from a list in a list', async () => {
    const onSignOut = vi.fn();
    const onBilling = vi.fn();
    const signOut: MenuItem = { id: 1, label: 'Sign out', onClick: onSignOut };
    const billing: MenuItem = { id: 3, label: 'Billing', onClick: onBilling };

    const wrapper = await mountSuspended(MenuList, {
      props: {
        list: [signOut, { id: 2, label: 'Settings', items: [billing] }],
        ariaLabel: 'Account',
      },
      attachTo: document.body,
    });

    const button = (name: string) =>
      wrapper.findAll('button').find((b) => accessibleName(b) === name)!;

    await button('Sign out').trigger('click');
    expect(onSignOut).toHaveBeenCalledOnce();

    await button('Billing').trigger('click');
    expect(onBilling).toHaveBeenCalledOnce();

    expect(wrapper.emitted('click')).toEqual([[signOut], [billing]]);
  });

  it('emits the sub-item clicked in the topbar variant, runs its onClick once and closes the popover', async () => {
    const onBilling = vi.fn();
    const billing: MenuItem = { id: 3, label: 'Billing', onClick: onBilling };

    const wrapper = await mountSuspended(MenuList, {
      props: {
        list: [{ id: 2, label: 'Settings', items: [billing] }],
        ariaLabel: 'Account',
        buttonVariant: 'topbar',
      },
      attachTo: document.body,
    });

    const trigger = wrapper.get('button[popovertarget]');
    expect(accessibleName(trigger)).toBe('Settings');
    const content = document.getElementById(
      trigger.attributes('popovertarget')!,
    )!;
    const popover = fakePopover(content);
    await popover.show();

    Array.from(content.querySelectorAll('button'))
      .find((b) => accessibleName(b) === 'Billing')!
      .click();
    await nextTick();

    expect(onBilling).toHaveBeenCalledOnce();
    expect(wrapper.emitted('click')).toEqual([[billing]]);
    expect(popover.isOpen()).toBe(false);
  });

  it('marks an item current on the pages under its path only with exact: false', async () => {
    const wrapper = await mountSuspended(MenuList, {
      props: {
        list: [
          { id: 1, label: 'Products', to: '/products', exact: false },
          { id: 2, label: 'Account', to: '/account' },
        ],
        ariaLabel: 'Main navigation',
        buttonVariant: 'sidebar',
      },
      route: '/products/12',
      attachTo: document.body,
    });
    const link = (name: string) =>
      wrapper.findAll('a').find((a) => accessibleName(a) === name)!;

    expect(link('Products').attributes('aria-current')).toBe('true');
    expect(link('Account').attributes('aria-current')).toBeUndefined();
    await expectNoViolations();

    // Without the key, as every item before 2.9: its own page only
    await wrapper.setProps({
      list: [{ id: 1, label: 'Products', to: '/products' }],
    });
    expect(link('Products').attributes('aria-current')).toBeUndefined();
  });

  it('gives a disabled item in a list in a list its tooltip, named after the item', async () => {
    const wrapper = await mountSuspended(MenuList, {
      props: {
        list: [
          {
            id: 1,
            label: 'Reports',
            items: [
              {
                id: 2,
                label: 'Export',
                disabled: true,
                tooltip: 'Exports come with the Pro plan',
              },
              // Enabled: the tooltip is not needed
              { id: 3, label: 'Print', tooltip: 'Prints the report' },
            ],
          },
        ],
        ariaLabel: 'Reports',
      },
      attachTo: document.body,
    });

    const names = wrapper.findAll('button').map((b) => accessibleName(b));
    expect(names).toEqual(['Export', 'More info about Export', 'Print']);

    const exportButton = wrapper
      .findAll('button')
      .find((b) => accessibleName(b) === 'Export')!;
    expect((exportButton.element as HTMLButtonElement).disabled).toBe(true);

    await expectNoViolations();
  });
});

describe('MenuList lines', () => {
  /** The list as read in order: each item's name, and `—` for a separator */
  async function readOut(items: MenuItem[]) {
    const wrapper = await mountSuspended(MenuList, {
      props: { list: items, ariaLabel: 'Account' },
      attachTo: document.body,
    });
    const read = [
      ...wrapper.get('ul').element.querySelectorAll('a, button, hr'),
    ].map((el) => (roleOf(el) === 'separator' ? '—' : accessibleName(el)));
    await expectNoViolations();
    // One landmark at a time when a test reads two lists
    wrapper.unmount();
    return read;
  }

  const item = (label: string, extra: Partial<MenuItem> = {}): MenuItem => ({
    id: label,
    label,
    ...extra,
  });

  it('puts a separator between two groups, none before the first or after the last item', async () => {
    expect(
      await readOut([
        item('Dashboard', { group: 'main' }),
        item('Products', { group: 'main' }),
        item('Organization', { group: 'settings' }),
        item('My account', { group: 'settings' }),
      ]),
    ).toEqual(['Dashboard', 'Products', '—', 'Organization', 'My account']);
  });

  it('draws no double separator when a whole group is left out', async () => {
    expect(
      await readOut([
        item('Dashboard', { group: 'main' }),
        // The 'partner' group, filtered out by the project
        item('My account', { group: 'account' }),
      ]),
    ).toEqual(['Dashboard', '—', 'My account']);

    expect(
      await readOut([
        // The first group left out: nothing before the first item
        item('Organization', { group: 'settings' }),
        item('My account', { group: 'settings' }),
      ]),
    ).toEqual(['Organization', 'My account']);
  });

  it('draws one separator, not two, before a list in the list whose group differs', async () => {
    expect(
      await readOut([
        item('Dashboard', { group: 'main' }),
        item('Settings', {
          group: 'settings',
          items: [item('Profile', { to: '/profile' })],
        }),
      ]),
    ).toEqual(['Dashboard', '—', 'Profile']);

    expect(
      await readOut([
        item('Dashboard'),
        item('Settings', { items: [item('Profile', { to: '/profile' })] }),
      ]),
    ).toEqual(['Dashboard', '—', 'Profile']);
  });

  it('draws no separator for divider: true on the last item', async () => {
    expect(
      await readOut([
        item('Profile', { divider: true }),
        item('Back office', { divider: true }),
      ]),
    ).toEqual(['Profile', '—', 'Back office']);
  });

  it('draws nothing without groups or dividers', async () => {
    expect(await readOut([item('Profile'), item('Sign out')])).toEqual([
      'Profile',
      'Sign out',
    ]);
  });
});

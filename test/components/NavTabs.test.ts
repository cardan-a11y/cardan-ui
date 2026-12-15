import { describe, it, expect } from 'vitest';
import { h, nextTick } from 'vue';
import { RouterLink } from 'vue-router';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { AppMain, NavTabs, SkipTarget } from '#components';
import { accessibleName, expectNoViolations, roleOf } from '../a11y';
import { addRoutes } from '../dom';
import { expectConsole } from '../console';

/**
 * Links to pages in the look of Tabs: a navigation landmark with a list of
 * links, the current page marked with `aria-current` (the component's
 * docblock). Not the APG tabs pattern: no tab roles, no arrow keys.
 */
addRoutes(
  '/audits/12',
  '/audits/12/findings',
  '/audits/12/findings/contrast',
  '/audits/12/report',
);

// @nuxt/test-utils 4.4: mountSuspended's RouterLink stub renders no
// aria-current. The real one, until the stub marks the current page
const global = { stubs: { RouterLink } };

const items: NavTabItem[] = [
  { label: 'Overview', to: '/audits/12', exact: true },
  { label: 'Findings', to: '/audits/12/findings' },
  { label: 'Report', to: '/audits/12/report', disabled: true },
];

const mountNav = (route: string, props: Record<string, unknown> = {}) =>
  mountSuspended(NavTabs, {
    props: { items, label: 'Audit', ...props },
    route,
    global,
    attachTo: document.body,
  });

const current = (wrapper: Awaited<ReturnType<typeof mountNav>>) =>
  wrapper
    .findAll('a')
    .map((link) => [accessibleName(link), link.attributes('aria-current')])
    .filter(([, value]) => value !== undefined);

describe('NavTabs', () => {
  it('is a navigation named by its label, with a list of links named by theirs', async () => {
    const wrapper = await mountNav('/audits/12');

    const nav = wrapper.get('nav');
    expect(roleOf(nav)).toBe('navigation');
    expect(accessibleName(nav)).toBe('Audit');

    const list = nav.get('ul');
    expect(roleOf(list)).toBe('list');
    expect(list.findAll('li').map((item) => roleOf(item))).toEqual([
      'listitem',
      'listitem',
      'listitem',
    ]);

    const links = wrapper.findAll('a');
    expect(links.map((link) => roleOf(link))).toEqual(['link', 'link', 'link']);
    expect(links.map((link) => accessibleName(link))).toEqual([
      'Overview',
      'Findings',
      'Report',
    ]);

    expect(wrapper.find('[role="tablist"]').exists()).toBe(false);
    expect(wrapper.find('[role="tab"]').exists()).toBe(false);
    await expectNoViolations();
  });

  it('marks the current page with aria-current="page", and nothing else', async () => {
    const wrapper = await mountNav('/audits/12/findings');

    expect(current(wrapper)).toEqual([['Findings', 'page']]);
  });

  it('keeps an item without exact current on a page under it, and not one with exact', async () => {
    const wrapper = await mountNav('/audits/12/findings/contrast');

    expect(current(wrapper)).toEqual([['Findings', 'true']]);
    await expectNoViolations();

    await wrapper.setProps({
      items: items.map((item) => ({ ...item, exact: true })),
    });
    expect(current(wrapper)).toEqual([]);
  });

  it('cannot follow a disabled item: a link without an href, said to be disabled', async () => {
    const wrapper = await mountNav('/audits/12');

    const report = wrapper.findAll('a')[2]!;
    expect(report.attributes('href')).toBeUndefined();
    expect(roleOf(report)).toBe('link');
    expect(report.attributes('aria-disabled')).toBe('true');

    const findings = wrapper.findAll('a')[1]!;
    expect(findings.attributes('href')).toBe('/audits/12/findings');
  });

  it('names a link by the text of its label slot, in place of its label', async () => {
    const counts: Record<string, number> = { '/audits/12/findings': 3 };
    const wrapper = await mountSuspended(NavTabs, {
      props: { items, label: 'Audit' },
      slots: {
        label: ({ item }: { item: NavTabItem }) => [
          item.label,
          counts[item.to as string] !== undefined &&
            h('span', { class: 'count' }, ` ${counts[item.to as string]}`),
        ],
      },
      route: '/audits/12',
      global,
      attachTo: document.body,
    });

    expect(wrapper.findAll('a').map((link) => accessibleName(link))).toEqual([
      'Overview',
      'Findings 3',
      'Report',
    ]);
    await expectNoViolations();
  });

  /** The row in AppMain, with the page's content after it */
  const inMain = (content: () => unknown) =>
    mountSuspended(AppMain, {
      slots: {
        default: () => [h(NavTabs, { items, label: 'Audit' }), content()],
      },
      route: '/audits/12',
      global,
      attachTo: document.body,
    });

  it('warns when the skip link does not pass it: the row inside the target', async () => {
    expectConsole('warn', /\[NavTabs\] is inside the skip link's target/);
    const wrapper = await inMain(() => h('h1', 'Audit'));
    await nextTick();

    expect(wrapper.get('nav').attributes('data-skip-past')).toBe('');
  });

  it('is passed by the skip link before a SkipTarget, without a warning', async () => {
    const wrapper = await inMain(() =>
      h(SkipTarget, null, () => h('h1', 'Audit')),
    );
    await nextTick();
    await nextTick();

    const target = document.querySelector('[id="main"]')!;
    expect(target.textContent).toBe('Audit');
    expect(target.contains(wrapper.get('nav').element)).toBe(false);
  });
});

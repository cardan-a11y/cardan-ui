import { describe, it, expect } from 'vitest';
import { h, nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { AppMain, Breadcrumbs, SkipTarget } from '#components';
import { accessibleName, expectNoViolations, roleOf } from '../a11y';
import { addRoutes } from '../dom';
import { expectConsole } from '../console';

/**
 * The APG breadcrumb pattern
 * (https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/): a navigation
 * landmark named as a breadcrumb, an ordered list of links, and the current
 * page marked with `aria-current="page"`. Here the current page is text, not
 * a link (the component's docblock).
 */
addRoutes('/knowledge-base', '/knowledge-base/webinars');

const items: BreadcrumbItem[] = [
  { label: 'Home', to: '/' },
  { label: 'Knowledge base', to: '/knowledge-base' },
  { label: 'Webinars', to: '/knowledge-base/webinars' },
];

describe('Breadcrumbs', () => {
  it('is a labelled navigation with an ordered list of links to the current page', async () => {
    const wrapper = await mountSuspended(Breadcrumbs, {
      props: { items },
      route: '/knowledge-base/webinars',
      attachTo: document.body,
    });

    const nav = wrapper.get('nav');
    expect(roleOf(nav)).toBe('navigation');
    expect(accessibleName(nav)).toBe('Breadcrumb');

    // An ordered list, which keeps its list role without bullets
    const list = nav.get('ol');
    expect(roleOf(list)).toBe('list');
    expect(list.findAll('li')).toHaveLength(3);

    const links = wrapper.findAll('a');
    expect(links.map((link) => accessibleName(link))).toEqual([
      'Home',
      'Knowledge base',
    ]);
    expect(links.map((link) => link.attributes('href'))).toEqual([
      '/',
      '/knowledge-base',
    ]);

    // The last item is the current page: text, also when it has a `to`, and
    // the only one marked
    const current = wrapper.findAll('[aria-current]');
    expect(current).toHaveLength(1);
    expect(current[0]!.attributes('aria-current')).toBe('page');
    expect(current[0]!.text()).toBe('Webinars');
    expect(roleOf(current[0]!)).not.toBe('link');

    await expectNoViolations();
  });

  it('shows an item without a link as text, not current, and a language where given', async () => {
    const wrapper = await mountSuspended(Breadcrumbs, {
      props: {
        items: [
          { label: 'Home', to: '/' },
          { label: 'Kennisbank', lang: 'nl' },
          { label: 'Webinars' },
        ],
        label: 'You are here',
      },
      route: '/knowledge-base/webinars',
      attachTo: document.body,
    });

    expect(accessibleName(wrapper.get('nav'))).toBe('You are here');
    expect(wrapper.findAll('a')).toHaveLength(1);

    const middle = wrapper.findAll('li')[1]!;
    expect(middle.text()).toBe('Kennisbank');
    expect(middle.attributes('lang')).toBe('nl');
    expect(middle.find('a').exists()).toBe(false);
    expect(middle.find('[aria-current]').exists()).toBe(false);

    expect(wrapper.get('[aria-current="page"]').text()).toBe('Webinars');

    await expectNoViolations();
  });

  it('renders no landmark without items', async () => {
    const wrapper = await mountSuspended(Breadcrumbs, {
      props: { items: [] },
    });

    expect(wrapper.find('nav').exists()).toBe(false);
  });

  /** The trail in AppMain, with the page's content after it */
  const inMain = (trail: Record<string, unknown>, content: () => unknown) =>
    mountSuspended(AppMain, {
      slots: {
        default: () => [h(Breadcrumbs, { items, ...trail }), content()],
      },
      attachTo: document.body,
    });

  it('warns when the skip link does not pass it: the trail inside the target', async () => {
    expectConsole('warn', /\[Breadcrumbs\] is inside the skip link's target/);
    const wrapper = await inMain({}, () => h('h1', 'Page'));
    await nextTick();

    expect(wrapper.get('nav').attributes('data-skip-past')).toBe('');
  });

  it('is passed by the skip link before a SkipTarget, without a warning', async () => {
    // The console guard fails the test on a warning
    const wrapper = await inMain({}, () =>
      h(SkipTarget, null, () => h('h1', 'Page')),
    );
    await nextTick();
    await nextTick();

    const target = document.querySelector('[id="main"]')!;
    expect(target.textContent).toBe('Page');
    expect(target.contains(wrapper.get('nav').element)).toBe(false);
  });

  it('is not checked as content of the page (in-content)', async () => {
    const wrapper = await inMain({ inContent: true }, () => h('h1', 'Page'));
    await nextTick();

    expect(wrapper.get('nav').attributes('data-skip-past')).toBeUndefined();
  });
});

import { afterEach, describe, it, expect } from 'vitest';
import {
  Transition,
  createSSRApp,
  defineComponent,
  h,
  nextTick,
  ref,
  type Ref,
} from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { VueWrapper } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { AppMain, AppShell, SkipTarget } from '#components';
import { useRouter, useSkipTarget } from '#imports';
import {
  accessibleName,
  expectFocused,
  expectNoViolations,
  roleOf,
} from '../a11y';
import { afterRouteFocus } from '../dom';
import { expectConsole } from '../console';

/**
 * AppMain is the page's `<main>` and the skip link's target, until an element
 * in it claims that with `useSkipTarget()`. The focus style is AppShell's,
 * for the browser (test/browser/shell.spec.ts); the content box of
 * `contained` is measured in test/browser/app-shell-layout.spec.ts.
 */

/** Content after tabs that repeat, which claims the target while `active` */
const PageContent = defineComponent({
  props: { active: { type: Object as () => Ref<boolean>, required: true } },
  setup(props) {
    const skipTarget = useSkipTarget(props.active);
    return () =>
      h('div', { ...skipTarget.value, 'data-test': 'content' }, 'Content');
  },
});

async function mountShell(
  children: () => unknown[] = () => [],
  props: { contained?: boolean } | null = null,
) {
  return mountSuspended(AppShell, {
    global: { stubs: { transition: false } },
    slots: {
      default: () => [
        h('a', { href: '/somewhere' }, 'A link of the page'),
        h(AppMain, props, {
          default: () => [h('h1', 'Page'), ...children()],
        }),
      ],
    },
    attachTo: document.body,
  });
}

function skipLink(wrapper: VueWrapper) {
  return wrapper
    .findAll('a')
    .find((a) => accessibleName(a) === 'Skip to main content')!
    .element as HTMLAnchorElement;
}

const targets = () => document.querySelectorAll('[id="main"]');

afterEach(async () => {
  await useRouter().push('/');
});

describe('AppMain', () => {
  it('is the main landmark, named, and the skip link lands on it', async () => {
    const wrapper = await mountShell();
    const main = wrapper.get('main').element as HTMLElement;

    expect(roleOf(main)).toBe('main');
    expect(accessibleName(main)).toBe('Main content');
    expect(main.id).toBe('main');
    expect(main.getAttribute('tabindex')).toBe('-1');

    skipLink(wrapper).click();
    expectFocused(main);

    await expectNoViolations();
  });

  it('with contained, is the same named landmark and skip target, around the same content', async () => {
    const wrapper = await mountShell(undefined, { contained: true });
    const main = wrapper.get('main').element as HTMLElement;

    expect(accessibleName(main)).toBe('Main content');
    expect(main.id).toBe('main');
    expect(main.firstElementChild?.tagName).toBe('H1');

    skipLink(wrapper).click();
    expectFocused(main);
    await expectNoViolations();
  });

  it('hands the skip target to the element that claims it, and takes it back', async () => {
    const active = ref(true);
    const shown = ref(true);
    const wrapper = await mountShell(() =>
      shown.value ? [h(PageContent, { active })] : [],
    );
    const main = wrapper.get('main').element as HTMLElement;
    const content = () => wrapper.find('[data-test="content"]');

    // The claim
    await nextTick();
    expect(targets()).toHaveLength(1);
    expect(content().attributes('id')).toBe('main');
    expect(content().attributes('tabindex')).toBe('-1');
    expect(main.hasAttribute('id')).toBe(false);
    expect(main.hasAttribute('tabindex')).toBe(false);
    expect(accessibleName(main)).toBe('Main content');

    skipLink(wrapper).click();
    expectFocused(content().element as HTMLElement);

    // No longer active
    active.value = false;
    await nextTick();
    expect(targets()).toHaveLength(1);
    expect(main.id).toBe('main');
    expect(content().attributes('id')).toBeUndefined();

    // Active again, then gone
    active.value = true;
    await nextTick();
    expect(content().attributes('id')).toBe('main');
    shown.value = false;
    await nextTick();
    await nextTick();
    expect(targets()).toHaveLength(1);
    expect(main.id).toBe('main');

    skipLink(wrapper).click();
    expectFocused(main);
  });

  it('SkipTarget is the target while active, as the element it is asked to be', async () => {
    const active = ref(true);
    const wrapper = await mountShell(() => [
      h(
        SkipTarget,
        { as: 'section', active: active.value, 'data-test': 'content' },
        () => 'Content',
      ),
    ]);
    const main = wrapper.get('main').element as HTMLElement;
    const content = wrapper.get('[data-test="content"]');
    await nextTick();

    expect(content.element.tagName).toBe('SECTION');
    expect([...targets()]).toEqual([content.element]);
    skipLink(wrapper).click();
    expectFocused(content.element as HTMLElement);

    active.value = false;
    await wrapper.vm.$forceUpdate();
    await nextTick();
    expect([...targets()]).toEqual([main]);
    expect(content.attributes('tabindex')).toBeUndefined();

    await expectNoViolations();
  });

  it('is the one target in the server’s HTML and in the render that hydrates it, and hands it over once mounted', async () => {
    const page = () =>
      createSSRApp({
        render: () =>
          h(AppMain, null, {
            default: () => [h(PageContent, { active: ref(true) })],
          }),
      });
    const app = page();
    app.config.globalProperties.$t = (key: string) => key;
    const html = await renderToString(app);

    // AppMain's tag is written before the page's setup runs
    expect(html.match(/id="main"/g)).toHaveLength(1);
    expect(html).toMatch(/^<main id="main"[^>]* tabindex="-1"/);

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    const main = container.querySelector('main')!;
    const content = container.querySelector('[data-test="content"]')!;

    // Hydrates without a mismatch (the console guard fails on Vue's warning)
    const client = page();
    client.config.globalProperties.$t = (key: string) => key;
    client.mount(container);
    await nextTick();

    expect([...targets()]).toEqual([content]);
    expect(content.getAttribute('tabindex')).toBe('-1');
    expect(main.hasAttribute('id')).toBe(false);

    client.unmount();
    container.remove();
  });

  it('takes the target back from a claimed element that stays in the page while it leaves, in the same step', async () => {
    const active = ref(true);
    const shown = ref(true);
    let finishLeave = () => {};
    const wrapper = await mountShell(() => [
      // A page transition: the element stays while it leaves, its claim gone
      h(
        Transition,
        {
          css: false,
          onLeave: (_el: Element, done: () => void) => (finishLeave = done),
        },
        () => (shown.value ? h(PageContent, { active }) : null),
      ),
    ]);
    const main = wrapper.get('main').element as HTMLElement;
    await nextTick();
    const content = wrapper.get('[data-test="content"]').element;
    expect(content.id).toBe('main');

    // Counted at every change of the DOM, as a screen reader's skip would see it
    const counts = new Set<number>();
    const observer = new MutationObserver(() => counts.add(targets().length));
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['id'],
      childList: true,
    });

    shown.value = false;
    await nextTick();
    await nextTick();
    expect(content.isConnected).toBe(true);
    expect([...targets()]).toEqual([main]);
    expect(content.hasAttribute('tabindex')).toBe(false);

    finishLeave();
    await nextTick();
    expect(content.isConnected).toBe(false);
    expect([...targets()]).toEqual([main]);

    await new Promise((resolve) => setTimeout(resolve));
    observer.disconnect();
    expect([...counts]).toEqual([1]);
  });

  it('warns in development when two elements claim the target at once', async () => {
    expectConsole('warn', /\[AppMain\] more than one element/);
    const active = ref(true);
    await mountShell(() => [
      h(PageContent, { active }),
      h(PageContent, { active }),
    ]);
    await nextTick();
    await nextTick();

    expect(targets()).toHaveLength(2);
  });

  it('leaves the route focus to AppShell', async () => {
    const wrapper = await mountShell();
    await afterRouteFocus();

    (wrapper.find('a[href="/somewhere"]').element as HTMLElement).focus();
    await useRouter().push('/buttons');
    await afterRouteFocus();

    expectFocused(wrapper.element as HTMLElement);
  });
});

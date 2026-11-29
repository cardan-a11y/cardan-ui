import { afterEach, describe, it, expect } from 'vitest';
import { defineComponent, h, nextTick, ref, type Ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { AppMain, AppShell } from '#components';
import { useRouter, useSkipTarget } from '#imports';
import {
  accessibleName,
  expectFocused,
  expectNoViolations,
  roleOf,
} from '../a11y';
import { afterRouteFocus } from '../dom';

/**
 * AppMain is the page's `<main>` and the skip link's target, until an element
 * in it claims that with `useSkipTarget()`. The focus style is AppShell's,
 * for the browser (test/browser/shell.spec.ts).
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

async function mountShell(children: () => unknown[] = () => []) {
  return mountSuspended(AppShell, {
    slots: {
      default: () => [
        h('a', { href: '/somewhere' }, 'A link of the page'),
        h(AppMain, null, { default: () => [h('h1', 'Page'), ...children()] }),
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

  it('leaves the route focus to AppShell', async () => {
    const wrapper = await mountShell();
    await afterRouteFocus();

    (wrapper.find('a[href="/somewhere"]').element as HTMLElement).focus();
    await useRouter().push('/buttons');
    await afterRouteFocus();

    expectFocused(wrapper.element as HTMLElement);
  });
});

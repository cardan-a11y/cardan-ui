import { describe, it, expect } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { AppMain, SkipTarget, Tabs } from '#components';
import {
  accessibleName,
  expectFocused,
  expectNoViolations,
  roleOf,
} from '../a11y';
import { press } from '../dom';
import { expectConsole } from '../console';

/**
 * The APG tabs pattern with automatic activation
 * (https://www.w3.org/WAI/ARIA/apg/patterns/tabs/): a tab that gets focus
 * is selected.
 */
const tabs = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B', disabled: true },
  { value: 'c', label: 'C' },
];

async function mountTabs(props: Record<string, unknown> = {}) {
  const allProps: Record<string, unknown> = {
    modelValue: 'a',
    ariaLabel: 'Letters',
    'onUpdate:modelValue': (value?: string) =>
      wrapper.setProps({ modelValue: value }),
    ...props,
  };
  const wrapper = await mountSuspended(Tabs, {
    props: { tabs, ...allProps },
    slots: { a: '<p>Text of A</p>', b: '<p>B</p>', c: '<button>Go</button>' },
    attachTo: document.body,
  });

  const tab = (name: string) => {
    const found = wrapper
      .findAll('[role="tab"]')
      .find((tab) => accessibleName(tab) === name);
    if (!found) throw new Error(`No tab named ${name}`);
    return found.element as HTMLButtonElement;
  };

  const selected = () =>
    wrapper
      .findAll('[role="tab"][aria-selected="true"]')
      .map((tab) => accessibleName(tab));

  return { wrapper, tab, selected };
}

describe('Tabs', () => {
  it('is a tab list named by its label, of tabs named by theirs, one of them selected', async () => {
    const { wrapper, selected } = await mountTabs();

    const tablist = wrapper.get('[role="tablist"]');
    expect(roleOf(tablist)).toBe('tablist');
    expect(accessibleName(tablist)).toBe('Letters');

    const all = wrapper.findAll('[role="tab"]');
    expect(all.map((tab) => accessibleName(tab))).toEqual(['A', 'B', 'C']);
    expect(selected()).toEqual(['A']);
    expect(all.map((tab) => tab.attributes('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    await expectNoViolations();
  });

  it('has ids of its own, also next to another Tabs with the same values', async () => {
    await mountSuspended(
      defineComponent({
        setup: () => () => [
          h(Tabs, { tabs, modelValue: 'a' }),
          h(Tabs, { tabs, modelValue: 'a' }),
        ],
      }),
      { attachTo: document.body },
    );

    const ids = Array.from(document.querySelectorAll('[role="tab"]')).map(
      (tab) => tab.id,
    );
    expect(new Set(ids).size).toBe(ids.length);

    for (const tab of document.querySelectorAll('[role="tab"]')) {
      const panel = document.getElementById(
        tab.getAttribute('aria-controls') ?? '',
      );
      expect(panel?.getAttribute('aria-labelledby')).toBe(tab.id);
    }
  });

  it('moves and selects with the arrow keys in page order, around the ends, past a disabled tab', async () => {
    const { tab, selected } = await mountTabs();
    tab('A').focus();

    const right = await press('ArrowRight');
    expectFocused(tab('C'));
    expect(selected()).toEqual(['C']);
    // The page does not scroll
    expect(right.defaultPrevented).toBe(true);

    await press('ArrowRight');
    expectFocused(tab('A'));
    expect(selected()).toEqual(['A']);

    await press('ArrowLeft');
    expectFocused(tab('C'));
    expect(selected()).toEqual(['C']);

    await press('ArrowLeft');
    expectFocused(tab('A'));
    expect(selected()).toEqual(['A']);
    await expectNoViolations();
  });

  it('moves to the first and the last enabled tab with Home and End', async () => {
    const { tab, selected } = await mountTabs();
    tab('A').focus();

    await press('End');
    expectFocused(tab('C'));
    expect(selected()).toEqual(['C']);

    await press('Home');
    expectFocused(tab('A'));
    expect(selected()).toEqual(['A']);
  });

  it('selects a tab that is clicked', async () => {
    const { wrapper, tab, selected } = await mountTabs();

    tab('C').click();
    await nextTick();

    expect(selected()).toEqual(['C']);
    expect(wrapper.emitted('update:modelValue')).toEqual([['c']]);
  });

  it('keeps the tab list reachable while nothing is selected', async () => {
    const { wrapper } = await mountTabs({ modelValue: undefined });

    const tabindexes = wrapper
      .findAll('[role="tab"]')
      .map((tab) => tab.attributes('tabindex'));
    expect(tabindexes).toEqual(['0', '-1', '-1']);
  });

  it('puts the open panel in the tab order, with or without focusable content', async () => {
    const { wrapper, tab } = await mountTabs();
    await nextTick();

    /** The panel the tab with this name controls */
    const panel = (name: string) =>
      document.getElementById(tab(name).getAttribute('aria-controls') ?? '')!;
    expect(panel('A').getAttribute('tabindex')).toBe('0');
    expect(panel('C').getAttribute('tabindex')).toBe('-1');

    await wrapper.setProps({ modelValue: 'c' });
    await nextTick();
    expect(panel('C').getAttribute('tabindex')).toBe('0');
    expect(panel('A').getAttribute('tabindex')).toBe('-1');
  });

  it('keeps a disabled selected tab selected with its panel, and the tab stop on the first enabled tab', async () => {
    const { wrapper, tab, selected } = await mountTabs({ modelValue: 'b' });

    expect(selected()).toEqual(['B']);
    expect(
      wrapper.findAll('[role="tab"]').map((tab) => tab.attributes('tabindex')),
    ).toEqual(['0', '-1', '-1']);
    const panel = document.getElementById(
      tab('B').getAttribute('aria-controls') ?? '',
    )!;
    expect(panel.textContent).toBe('B');
    expect(panel.getAttribute('tabindex')).toBe('0');
  });

  it('refers to its panels by ids that hold, also for a value with a space', async () => {
    const { tab } = await mountTabs({
      tabs: [
        { value: 'first tab', label: 'A' },
        { value: 'second tab', label: 'C' },
      ],
      modelValue: 'first tab',
    });

    for (const name of ['A', 'C']) {
      const controls = tab(name).getAttribute('aria-controls') ?? '';
      expect(controls).not.toMatch(/\s/);
      const panel = document.getElementById(controls);
      expect(panel?.getAttribute('aria-labelledby')).toBe(tab(name).id);
    }
  });

  it('wraps the tabpanel slot in one panel that every tab controls, labelled by the selected tab', async () => {
    const wrapper = await mountSuspended(Tabs, {
      props: {
        tabs,
        modelValue: 'c',
        ariaLabel: 'Letters',
        'onUpdate:modelValue': (value?: string) =>
          wrapper.setProps({ modelValue: value }),
      },
      slots: { tabpanel: '<p>Shared</p>' },
      attachTo: document.body,
    });

    const panels = wrapper.findAll('[role="tabpanel"]');
    expect(panels).toHaveLength(1);
    const panel = panels[0]!.element;
    expect(panel.textContent).toBe('Shared');
    for (const tab of wrapper.findAll('[role="tab"]')) {
      expect(tab.attributes('aria-controls')).toBe(panel.id);
    }
    const selectedTab = wrapper.get('[role="tab"][aria-selected="true"]');
    expect(panel.getAttribute('aria-labelledby')).toBe(
      selectedTab.attributes('id'),
    );
    expect(accessibleName(panel)).toBe('C');
    await expectNoViolations();
  });

  it('names a tab, and its panel, by the text of its label slot', async () => {
    const counts: Record<string, number> = { a: 12, b: 0, c: 3 };
    const wrapper = await mountSuspended(Tabs, {
      props: { tabs, modelValue: 'a', ariaLabel: 'Letters' },
      slots: {
        label: ({ tab }: { tab?: TabOption }) => [
          `${tab!.label} `,
          h('span', { class: 'count' }, String(counts[tab!.value])),
        ],
        a: () => h('p', 'Text of A'),
      },
      attachTo: document.body,
    });

    const all = wrapper.findAll('[role="tab"]');
    expect(all.map((tab) => accessibleName(tab))).toEqual([
      'A 12',
      'B 0',
      'C 3',
    ]);
    const panel = wrapper.get('[role="tabpanel"]:not([style*="none"])');
    expect(accessibleName(panel)).toBe('A 12');
    await expectNoViolations();
  });

  it('selects a tab and moves focus to the open panel through its exposed functions', async () => {
    const { wrapper, selected } = await mountTabs();
    const exposed = wrapper.vm as unknown as {
      setActiveTab: (tab: { value: string }) => void;
      focusTabpanel: () => void;
    };

    exposed.setActiveTab({ value: 'c' });
    await nextTick();
    expect(selected()).toEqual(['C']);

    exposed.focusTabpanel();
    expectFocused(
      document.querySelector('[role="tabpanel"]')!.parentElement as HTMLElement,
    );
  });

  /** Tabs that are a page's navigation, in AppMain */
  const pageTabs = (panel: () => unknown) =>
    mountSuspended(AppMain, {
      slots: {
        default: () =>
          h(
            Tabs,
            {
              tabs,
              modelValue: 'a',
              ariaLabel: 'Profile',
              pageNavigation: true,
            },
            { a: panel },
          ),
      },
      attachTo: document.body,
    });

  it('warns as a page’s navigation when the skip link does not pass the tab list', async () => {
    expectConsole('warn', /\[Tabs\] is inside the skip link's target/);
    const wrapper = await pageTabs(() => h('p', 'Account'));
    await nextTick();

    expect(wrapper.get('[role="tablist"]').attributes('data-skip-past')).toBe(
      '',
    );
  });

  it('is passed by the skip link when the open panel holds the SkipTarget, and is not checked without page-navigation', async () => {
    // The console guard fails the test on a warning
    const wrapper = await pageTabs(() =>
      h(SkipTarget, null, () => h('p', 'Account')),
    );
    await nextTick();
    await nextTick();

    const target = document.querySelector('[id="main"]')!;
    expect(target.textContent).toBe('Account');
    expect(target.contains(wrapper.get('[role="tablist"]').element)).toBe(
      false,
    );
    wrapper.unmount();

    const plain = await mountSuspended(AppMain, {
      slots: {
        default: () => h(Tabs, { tabs, modelValue: 'a', ariaLabel: 'Letters' }),
      },
      attachTo: document.body,
    });
    await nextTick();
    expect(
      plain.get('[role="tablist"]').attributes('data-skip-past'),
    ).toBeUndefined();
  });
});

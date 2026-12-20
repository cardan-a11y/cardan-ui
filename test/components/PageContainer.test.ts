import { describe, it, expect } from 'vitest';
import { h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { PageContainer } from '#components';
import { accessibleName, expectNoViolations, roleOf } from '../a11y';

/**
 * PageContainer's width and padding need a layout:
 * `test/browser/app-shell-layout.spec.ts`.
 */
describe('PageContainer', () => {
  it('renders its content in a div, with no role or name of its own', async () => {
    const wrapper = await mountSuspended(PageContainer, {
      slots: { default: () => h('p', 'Centred') },
      attachTo: document.body,
    });

    expect(wrapper.element.tagName).toBe('DIV');
    expect(roleOf(wrapper.element)).toBeNull();
    expect(wrapper.text()).toBe('Centred');
    await expectNoViolations();
  });

  it('renders the element `as` names, with the attributes it is given', async () => {
    const wrapper = await mountSuspended(PageContainer, {
      props: { as: 'section' },
      attrs: { 'aria-label': 'Principles' },
      slots: { default: () => h('h2', 'Principles') },
      attachTo: document.body,
    });

    expect(roleOf(wrapper.element)).toBe('region');
    expect(accessibleName(wrapper.element)).toBe('Principles');
    await expectNoViolations();
  });
});

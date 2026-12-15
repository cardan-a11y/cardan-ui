import { describe, it, expect } from 'vitest';
import { h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { Divider } from '#components';
import { expectNoViolations, roleOf } from '../a11y';

const between = (props: Record<string, unknown> = {}) => ({
  render: () =>
    h('div', [h('p', 'Profile'), h(Divider, props), h('p', 'Notifications')]),
});

describe('Divider', () => {
  it('is a separator between two sections', async () => {
    const wrapper = await mountSuspended(between({ size: 'md' }), {
      attachTo: document.body,
    });

    const line = wrapper.get('hr');
    expect(roleOf(line)).toBe('separator');
    expect(line.attributes('aria-hidden')).toBeUndefined();
    await expectNoViolations();
  });

  it('is hidden from assistive technology with decorative', async () => {
    const wrapper = await mountSuspended(between({ decorative: true }), {
      attachTo: document.body,
    });

    expect(wrapper.get('hr').attributes('aria-hidden')).toBe('true');
    await expectNoViolations();
  });

  it('stays a separator with every other prop', async () => {
    const wrapper = await mountSuspended(
      between({
        size: 'xs',
        sizeStart: 'xxl',
        sizeEnd: 'sm',
        bleed: true,
        collapse: true,
      }),
      { attachTo: document.body },
    );

    const line = wrapper.get('hr');
    expect(roleOf(line)).toBe('separator');
    expect(line.attributes('aria-hidden')).toBeUndefined();
    await expectNoViolations();
  });
});

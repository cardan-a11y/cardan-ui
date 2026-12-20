import { describe, it, expect } from 'vitest';
import { h } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { AppBand } from '#components';
import { expectNoViolations, roleOf } from '../a11y';

/**
 * AppBand's stickiness and the height it measures need a layout:
 * `test/browser/app-shell-layout.spec.ts`.
 */
const STICKY_BELOW = '--app-header-sticky-below';

describe('AppBand', () => {
  it('renders its content, with no landmark or name of its own', async () => {
    const wrapper = await mountSuspended(AppBand, {
      slots: {
        default: () => h('section', { 'aria-label': 'Preview' }, 'A preview'),
      },
      attachTo: document.body,
    });

    expect(roleOf(wrapper.element)).toBeNull();
    expect(wrapper.element.getAttribute('aria-label')).toBeNull();
    expect(roleOf(wrapper.get('section'))).toBe('region');
    await expectNoViolations();
  });

  it('leaves no --app-header-sticky-below behind when it goes', async () => {
    const wrapper = await mountSuspended(AppBand, {
      slots: { default: () => h('p', 'A notice') },
      attachTo: document.body,
    });
    document.documentElement.style.setProperty(STICKY_BELOW, '48px');

    wrapper.unmount();
    expect(document.documentElement.style.getPropertyValue(STICKY_BELOW)).toBe(
      '',
    );
  });
});

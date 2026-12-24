import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { LoadingStatus } from '#components';

/** The live region is there, empty, before its text (WCAG 4.1.3) */
describe('LoadingStatus', () => {
  const outcome = { default: () => 'Not found' };

  async function mount(loading: boolean) {
    const wrapper = await mountSuspended(LoadingStatus, {
      props: { loading },
      slots: outcome,
    });
    return { wrapper, region: wrapper.get('[role="status"]') };
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function pass(ms: number) {
    vi.advanceTimersByTime(ms);
    await nextTick();
  }

  it('starts empty, says it is loading when the answer is slow, then what it came to, in one region', async () => {
    const { wrapper, region } = await mount(true);
    expect(region.text()).toBe('');

    await pass(399);
    expect(region.text()).toBe('');
    await pass(1);
    expect(region.text()).toBe('Loading');

    await wrapper.setProps({ loading: false });
    expect(region.text()).toBe('Not found');
    expect(wrapper.get('[role="status"]').element).toBe(region.element);
  });

  it('says nothing of a quick answer', async () => {
    const { wrapper, region } = await mount(true);
    await pass(200);
    await wrapper.setProps({ loading: false });
    await pass(1000);
    expect(region.text()).toBe('Not found');
  });

  it('starts empty again at the next load', async () => {
    const { wrapper, region } = await mount(false);
    await wrapper.setProps({ loading: true });
    expect(region.text()).toBe('');
    await pass(400);
    expect(region.text()).toBe('Loading');
  });
});

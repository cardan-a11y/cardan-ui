import { describe, it, expect, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';

/** A status element as ComboBox and MarkdownEditor render it */
const Status = defineComponent({
  setup(_, { expose }) {
    const { status, say } = useStatusMessage();
    expose({ say });
    return () => h('p', { role: 'status' }, status.value);
  },
});

async function mountStatus() {
  const wrapper = await mountSuspended(Status);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const say = (wrapper.vm as unknown as { say: (text: () => string) => void })
    .say;
  const text = async (after = 0) => {
    vi.advanceTimersByTime(after);
    await nextTick();
    return wrapper.text();
  };
  return { say, text };
}

describe('useStatusMessage', () => {
  it('says a text, and takes it out of the page again after 3 seconds', async () => {
    const { say, text } = await mountStatus();

    say(() => 'Link added');
    expect(await text()).toBe('Link added');
    expect(await text(2999)).toBe('Link added');
    expect(await text(1)).toBe('');
  });

  it('says the same text twice as a change, so it is read twice', async () => {
    const { say, text } = await mountStatus();

    say(() => 'Undone');
    expect(await text()).toBe('Undone');

    say(() => 'Undone');
    expect(await text()).toBe('');
    // A timer set within a timer runs a millisecond later under fake timers
    expect(await text(1)).toBe('Undone');
    expect(await text(3000)).toBe('');
  });
});

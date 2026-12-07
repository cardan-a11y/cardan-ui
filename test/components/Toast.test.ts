import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { nextTick } from 'vue';
import { Toast, ToastManager } from '#components';
import { useRouter, useToast } from '#imports';
import { accessibleName, expectFocused, expectNoViolations } from '../a11y';
import { addRoutes, addToPage } from '../dom';

/**
 * The toasts and their one live region. The timer is a CSS animation:
 * happy-dom runs none, so these tests read the play state the component
 * sets and send the `animationend` the browser would. That a paused toast
 * really waits (WCAG 2.2.1) is in test/browser/toast.spec.ts.
 */
function timer(wrapper: { find: (selector: string) => { element: Element } }) {
  return wrapper.find('.toast__timer').element as HTMLElement;
}

function playState(wrapper: {
  find: (selector: string) => { element: Element };
}) {
  return timer(wrapper)
    .style.getPropertyValue('--toast-animation-play-state')
    .trim();
}

function liveRegion() {
  return document.querySelector('#teleports [aria-live]');
}

/** The close button of the toast with this text */
function closeButton(text: string) {
  const toast = Array.from(
    liveRegion()?.querySelectorAll('section') ?? [],
  ).find((toast) => toast.textContent?.includes(text));
  const button = toast?.querySelector('button');
  if (!button) throw new Error(`No toast with ${text}`);
  return button;
}

addRoutes('/toast-a', '/toast-b');

/** The text of each toast shown, without its close button */
function toastLabels() {
  return Array.from(liveRegion()?.querySelectorAll('section') ?? []).map(
    (toast) =>
      toast.textContent
        ?.replace(toast.querySelector('button')?.textContent ?? '', '')
        .trim(),
  );
}

afterEach(() => {
  useToast().hideToast();
});

describe('Toast', () => {
  it('pauses its timer while keyboard focus or the pointer is on it', async () => {
    const wrapper = await mountSuspended(Toast, {
      props: { label: 'Saved', timeout: 5000 },
      attachTo: document.body,
    });
    expect(playState(wrapper)).toBe('running');

    const close = wrapper.get('button').element as HTMLButtonElement;
    close.focus();
    await nextTick();
    expect(playState(wrapper)).toBe('paused');

    close.blur();
    await nextTick();
    expect(playState(wrapper)).toBe('running');

    await wrapper.trigger('mouseover');
    expect(playState(wrapper)).toBe('paused');

    await wrapper.trigger('mouseleave');
    expect(playState(wrapper)).toBe('running');
  });

  it('marks a label in another language than the page, and only the label', async () => {
    const wrapper = await mountSuspended(Toast, {
      props: { label: 'De offerte is niet meer geldig.', lang: 'nl' },
    });

    expect(wrapper.get('[lang]').text()).toBe(
      'De offerte is niet meer geldig.',
    );
    expect(wrapper.findAll('[lang]')).toHaveLength(1);
  });

  it('hides when its timer runs out, and never without a timeout', async () => {
    const timed = await mountSuspended(Toast, {
      props: { label: 'Saved', timeout: 5000, id: 'timed' },
      attachTo: document.body,
    });
    timer(timed).dispatchEvent(new Event('animationend'));
    expect(timed.emitted('hide')).toEqual([['timed']]);

    const lasting = await mountSuspended(Toast, {
      props: { label: 'Saved', id: 'lasting' },
      attachTo: document.body,
    });
    timer(lasting).dispatchEvent(new Event('animationend'));
    expect(lasting.emitted('hide')).toBeUndefined();
  });

  it('is announced by the one live region of the manager, which is there before any toast', async () => {
    await mountSuspended(ToastManager, { attachTo: document.body });

    const region = liveRegion();
    expect(region?.getAttribute('aria-live')).toBe('polite');
    expect(region?.textContent?.trim()).toBe('');

    useToast().createToast({ label: 'Saved' });
    await nextTick();

    expect(liveRegion()).toBe(region);
    const toast = region?.querySelector('section');
    expect(toast?.textContent).toContain('Saved');
    // No role of its own, so it is not announced twice
    expect(toast?.hasAttribute('role')).toBe(false);
    expect(accessibleName(closeButton('Saved'))).toBe('Close');
    await expectNoViolations();
  });

  it('moves focus from a closed toast to the next one, the one before, and then back where it came from', async () => {
    await mountSuspended(ToastManager, { attachTo: document.body });
    const origin = addToPage('<button>Save</button>');
    const { createToast } = useToast();
    createToast({ label: 'First' });
    createToast({ label: 'Second' });
    createToast({ label: 'Third' });
    await nextTick();

    origin.focus();
    closeButton('Second').focus();

    closeButton('Second').click();
    await nextTick();
    expectFocused(closeButton('Third'));

    // The last one: the one before
    closeButton('Third').click();
    await nextTick();
    expectFocused(closeButton('First'));

    closeButton('First').click();
    await nextTick();
    expectFocused(origin);
  });

  it('leaves focus alone when a toast without it closes', async () => {
    await mountSuspended(ToastManager, { attachTo: document.body });
    const field = addToPage('<input aria-label="Name" />');
    const { createToast, hideToast } = useToast();
    const id = createToast({ label: 'Saved' });
    await nextTick();

    field.focus();
    hideToast(id);
    await nextTick();

    expectFocused(field);
  });

  describe('on a navigation to another path', () => {
    let start: string;
    beforeEach(() => {
      start = useRouter().currentRoute.value.fullPath;
    });
    afterEach(async () => {
      await useRouter().push(start);
    });

    it('closes the toasts the user saw before', async () => {
      await mountSuspended(ToastManager, { attachTo: document.body });
      const router = useRouter();
      await router.push('/toast-a');
      useToast().createToast({ label: 'Saved' });
      await nextTick();

      window.dispatchEvent(new PointerEvent('pointerdown'));
      await router.push('/toast-b');
      await nextTick();

      expect(toastLabels()).toEqual([]);
    });

    it('keeps a toast created since the last input, such as before navigateTo(), until the next one', async () => {
      await mountSuspended(ToastManager, { attachTo: document.body });
      const router = useRouter();
      await router.push('/toast-a');

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      useToast().createToast({ label: 'Saved' });
      await router.push('/toast-b');
      await nextTick();
      expect(toastLabels()).toEqual(['Saved']);

      await router.push('/toast-a');
      await nextTick();
      expect(toastLabels()).toEqual([]);
    });

    it('closes the toasts after a click alone, as a screen reader in browse mode sends', async () => {
      await mountSuspended(ToastManager, { attachTo: document.body });
      const router = useRouter();
      await router.push('/toast-a');
      useToast().createToast({ label: 'Saved' });
      await nextTick();

      window.dispatchEvent(new MouseEvent('click'));
      await router.push('/toast-b');
      await nextTick();

      expect(toastLabels()).toEqual([]);
    });

    it('closes the toasts on the browser back button', async () => {
      await mountSuspended(ToastManager, { attachTo: document.body });
      const router = useRouter();
      await router.push('/toast-a');
      useToast().createToast({ label: 'Saved' });
      await nextTick();

      window.dispatchEvent(new PopStateEvent('popstate'));
      await router.push('/toast-b');
      await nextTick();

      expect(toastLabels()).toEqual([]);
    });

    it('keeps them when only the query changes', async () => {
      await mountSuspended(ToastManager, { attachTo: document.body });
      const router = useRouter();
      await router.push('/toast-a');
      useToast().createToast({ label: 'Deleted' });
      await nextTick();

      window.dispatchEvent(new PointerEvent('pointerdown'));
      await router.push('/toast-a?page=2');
      await nextTick();

      expect(toastLabels()).toEqual(['Deleted']);
    });
  });
});

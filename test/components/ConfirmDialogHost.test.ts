import { describe, it, expect, afterEach, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { ConfirmDialogHost } from '#components';
import { useConfirm } from '#imports';
import { accessibleName, expectFocused, expectNoViolations } from '../a11y';
import { clickBackdrop } from '../dom';
import { fetchError } from '../fetch';

/**
 * ConfirmDialogHost while the action runs and after it failed. A real
 * `<dialog>`'s Escape is in test/browser/confirm-dialog.spec.ts.
 */

const action = vi.fn<() => unknown>();

afterEach(() => {
  action.mockReset();
});

/** An action that stays running until the test settles it */
function running() {
  let succeed!: () => void;
  let fail!: (error: unknown) => void;
  action.mockImplementationOnce(
    () =>
      new Promise<void>((resolve, reject) => {
        succeed = resolve;
        fail = reject;
      }),
  );
  return {
    succeed: () => succeed(),
    fail: () => fail(fetchError(500, { message: 'Apple is in a basket.' })),
  };
}

async function mountAsked() {
  let ask!: () => Promise<boolean>;
  const Page = defineComponent({
    setup() {
      const { confirm } = useConfirm();
      ask = () => confirm({ label: 'Delete apple?', onConfirm: action });
      return () => h('div', [h(ConfirmDialogHost)]);
    },
  });
  const wrapper = await mountSuspended(Page, { attachTo: document.body });
  const root = wrapper.element as HTMLElement;
  const dialog = () => root.querySelector('dialog')!;
  const button = (name: string) => {
    const found = Array.from(dialog().querySelectorAll('button')).find(
      (element) => accessibleName(element).includes(name),
    );
    if (!found) throw new Error(`No dialog button named ${name}`);
    return found as HTMLButtonElement;
  };

  const answers: boolean[] = [];
  const result = ask();
  void result.then((confirmed) => answers.push(confirmed));
  await flushPromises();
  await nextTick();

  return { dialog, button, result, answers };
}

/** Escape as the browser does it: `cancel`, then `close` unless prevented */
function escape(dialog: HTMLDialogElement) {
  const cancel = new Event('cancel', { cancelable: true });
  dialog.dispatchEvent(cancel);
  if (!cancel.defaultPrevented) dialog.close();
  return cancel.defaultPrevented;
}

describe('ConfirmDialogHost: while the action runs', () => {
  it('shows Cancel and the close button as unavailable, and they do nothing', async () => {
    const action = running();
    const { dialog, button, result, answers } = await mountAsked();
    button('Delete').click();
    await nextTick();

    for (const name of ['Cancel', 'Close']) {
      expect(button(name).getAttribute('aria-disabled')).toBe('true');
      expect(button(name).disabled).toBe(false);
      button(name).click();
    }
    await flushPromises();
    await expectNoViolations();

    expect(dialog().open).toBe(true);
    expect(answers).toEqual([]);
    action.succeed();
    await expect(result).resolves.toBe(true);
    expect(dialog().open).toBe(false);
  });

  it('holds Escape and a click outside, and reopens when the browser closes it anyway', async () => {
    const action = running();
    const { dialog, button, result, answers } = await mountAsked();
    button('Delete').click();
    await nextTick();

    expect(escape(dialog())).toBe(true);
    clickBackdrop(dialog());
    await flushPromises();
    expect(dialog().open).toBe(true);

    // Chrome's second Escape closes it whatever `cancel` answers
    dialog().close();
    await flushPromises();
    expect(dialog().open).toBe(true);
    expect(answers).toEqual([]);

    action.succeed();
    await expect(result).resolves.toBe(true);
    expect(dialog().open).toBe(false);
  });
});

describe('ConfirmDialogHost: a failed action', () => {
  async function failed() {
    const first = running();
    const asked = await mountAsked();
    asked.button('Delete').click();
    await nextTick();
    first.fail();
    await flushPromises();
    return asked;
  }

  it('stays open with the error, focused, its buttons usable again, and confirm() pending', async () => {
    const { dialog, button, answers } = await failed();

    const alert = dialog().querySelector<HTMLElement>('[role="alert"]')!;
    expect(dialog().open).toBe(true);
    expect(alert.textContent).toContain('Apple is in a basket.');
    expectFocused(alert);
    for (const name of ['Cancel', 'Close', 'Delete']) {
      expect(button(name).getAttribute('aria-disabled')).toBeNull();
    }
    expect(answers).toEqual([]);
  });

  it('resolves false on a cancel after it', async () => {
    const { dialog, button, result } = await failed();

    button('Cancel').click();

    await expect(result).resolves.toBe(false);
    expect(dialog().open).toBe(false);
  });

  it('resolves false on Escape after it', async () => {
    const { dialog, result } = await failed();

    expect(escape(dialog())).toBe(false);

    await expect(result).resolves.toBe(false);
  });

  it('resolves true on a retry that succeeds, and focuses a second error', async () => {
    const { dialog, button, result, answers } = await failed();
    const alert = dialog().querySelector<HTMLElement>('[role="alert"]')!;

    const second = running();
    button('Delete').click();
    await nextTick();
    button('Delete').focus();
    second.fail();
    await flushPromises();
    expectFocused(alert);
    expect(answers).toEqual([]);

    button('Delete').click();
    await expect(result).resolves.toBe(true);
    expect(action).toHaveBeenCalledTimes(3);
  });
});

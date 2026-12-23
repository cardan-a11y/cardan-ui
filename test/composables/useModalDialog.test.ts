import { describe, it, expect, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';

/**
 * `useModalDialog()`, which Dialog and MobileMenu share. Their own tests pin
 * what each does around it; the real exit animation, and where focus goes, are
 * in test/browser/dialog.spec.ts.
 */
async function mountModal() {
  let modal!: ReturnType<typeof useModalDialog>;
  const wrapper = await mountSuspended(
    defineComponent({
      setup() {
        const element = ref<HTMLDialogElement | null>(null);
        modal = useModalDialog(element);
        return () => h('dialog', { ref: element });
      },
    }),
    { attachTo: document.body },
  );
  modal.openDialog();

  return { modal, dialog: wrapper.get('dialog').element as HTMLDialogElement };
}

/** Exit animations that run until `end()` or `cancel()` */
function holdExitAnimation(dialog: HTMLDialogElement) {
  let end!: () => void;
  let cancel!: () => void;
  const finished = new Promise<void>((resolve, reject) => {
    end = resolve;
    cancel = () => reject(new DOMException('', 'AbortError'));
  });
  vi.spyOn(dialog, 'getAnimations').mockReturnValue([
    { finished } as unknown as Animation,
  ]);
  return { end, cancel };
}

/** Waits long enough for a close that is not coming */
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('useModalDialog', () => {
  it.each(['end', 'cancel'] as const)(
    'closes only once its exit animation is over (%s), and resolves then, for a second call too',
    async (over) => {
      const { modal, dialog } = await mountModal();
      const animation = holdExitAnimation(dialog);

      const first = modal.closeDialog();
      expect(modal.closeDialog()).toBe(first);
      await settle();
      expect(dialog.open).toBe(true);

      animation[over]();
      await first;
      expect(dialog.open).toBe(false);
      // Closed already: nothing to wait for
      await expect(modal.closeDialog()).resolves.toBeUndefined();
    },
  );

  it('is no longer visible by the time the dialog closes', async () => {
    const { modal, dialog } = await mountModal();
    const close = dialog.close.bind(dialog);
    let visibleAtClose: boolean | undefined;
    vi.spyOn(dialog, 'close').mockImplementation(() => {
      visibleAtClose = modal.isVisible.value;
      close();
    });

    await modal.closeDialog();

    expect(visibleAtClose).toBe(false);
  });

  it('opens again after the exit animation when opened during it', async () => {
    const { modal, dialog } = await mountModal();
    const animation = holdExitAnimation(dialog);

    const closed = modal.closeDialog();
    modal.openDialog();
    animation.end();
    await closed;

    expect(dialog.open).toBe(true);
    expect(modal.isVisible.value).toBe(true);
  });

  it.each([
    [
      'a close',
      (modal: ReturnType<typeof useModalDialog>) => modal.closeDialog(),
    ],
    [
      'Escape',
      (modal: ReturnType<typeof useModalDialog>) => modal.leaveToBrowser(),
    ],
  ])('stays closed when %s follows that open', async (_, close) => {
    const { modal, dialog } = await mountModal();
    const animation = holdExitAnimation(dialog);

    const closed = modal.closeDialog();
    modal.openDialog();
    void close(modal);
    animation.end();
    await closed;

    expect(dialog.open).toBe(false);
    expect(modal.isVisible.value).toBe(false);
  });
});

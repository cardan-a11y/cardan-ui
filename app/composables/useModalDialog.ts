/**
 * Opens and closes a native modal `<dialog>` with an exit animation, for
 * Dialog and MobileMenu: `closeDialog()` resolves once it has closed, and an
 * open during the exit animation opens it after that, unless a close follows.
 * The component handles `cancel` with `leaveToBrowser()`, and `close` itself.
 */
export function useModalDialog(
  dialogRef: Readonly<Ref<HTMLDialogElement | null>>,
  {
    locksPage = false,
  }: {
    /** Its FocusLoop makes the page inert: released before the dialog closes, so the browser can give focus back */
    locksPage?: boolean;
  } = {},
) {
  const isVisible = ref(false);
  const focusClicked = useClickedFocus();

  let closing: Promise<void> | undefined;
  let openAfterClose = false;

  function openDialog() {
    if (closing) {
      openAfterClose = true;
      return;
    }
    openAfterClose = false;

    const dialog = dialogRef.value;
    if (!dialog || dialog.open) return;

    focusClicked();
    dialog.showModal();
    isVisible.value = true;
  }

  async function closeAfterAnimation(dialog: HTMLDialogElement) {
    dialog.setAttribute('closing', '');

    // Not `animationend`: it never fires for a cancelled animation, and a
    // child's bubbles up early
    await Promise.allSettled(dialog.getAnimations().map((a) => a.finished));

    dialog.removeAttribute('closing');
    isVisible.value = false;
    if (locksPage) await nextTick();
    dialog.close();
    closing = undefined;
    if (openAfterClose) openDialog();
  }

  function closeDialog(): Promise<void> {
    openAfterClose = false;
    if (closing) return closing;

    const dialog = dialogRef.value;
    if (!dialog?.open) return Promise.resolve();

    closing = closeAfterAnimation(dialog);
    return closing;
  }

  /** On `cancel` (Escape): the browser closes the dialog itself */
  function leaveToBrowser() {
    openAfterClose = false;
    isVisible.value = false;
  }

  return { isVisible, openDialog, closeDialog, leaveToBrowser };
}

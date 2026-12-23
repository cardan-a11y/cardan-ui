import { createSharedComposable, useEventListener } from '@vueuse/core';

const useLastClicked = createSharedComposable(() => {
  let clicked: HTMLElement | null = null;

  useEventListener(
    'click',
    ({ target }) => {
      clicked =
        target instanceof Element
          ? target.closest<HTMLElement>('button, summary, input')
          : null;
    },
    { capture: true },
  );

  // Focus that moves after the click is the page's or the user's own
  useEventListener('focusin', () => (clicked = null), { capture: true });

  return () => clicked;
});

/**
 * For a component that opens a native `<dialog>`: call the returned function
 * just before `showModal()`, so the browser gives focus back to the control
 * that was clicked. Focus that moved after the click, or is not around that
 * control, stays where it is. The click is only seen while a component that
 * calls this is mounted.
 */
export function useClickedFocus() {
  const lastClicked = useLastClicked();

  // Safari does not focus a clicked button: focus goes to the nearest
  // focusable element around it (`main`), or to the body
  return function focusClicked() {
    const clicked = lastClicked();
    const active = document.activeElement;
    if (!clicked?.isConnected || active === clicked) return;

    if (!active || active.contains(clicked)) {
      clicked.focus({ preventScroll: true });
    }
  };
}

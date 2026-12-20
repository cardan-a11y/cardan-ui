import { describe, it, expect, vi, afterEach } from 'vitest';
import { nextTick } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { MobileMenu } from '#components';
import { useRouter } from '#imports';
import {
  accessibleName,
  expectFocused,
  expectNoViolations,
  roleOf,
} from '../a11y';
import { addToPage } from '../dom';

/**
 * A modal dialog opened by a disclosure button. happy-dom's showModal()
 * only sets `open`: initial focus in the native modal, Escape and the
 * browser's own focus return are for the browser suite.
 */
const list = [
  { id: 'home', label: 'Home', to: '/' },
  { id: 'buttons', label: 'Buttons', to: '/buttons' },
];

/** happy-dom's window: its viewport drives matchMedia */
interface HappyWindow {
  happyDOM: { setViewport: (viewport: { width: number }) => void };
}

function setViewportWidth(width: number) {
  (window as unknown as HappyWindow).happyDOM.setViewport({ width });
}

async function mountMenu(props: Record<string, unknown> = {}) {
  const wrapper = await mountSuspended(MobileMenu, {
    props: { list, ...props },
    attachTo: document.body,
  });

  // The dialog is teleported: the only button in place is the trigger
  const trigger = wrapper.get('button');
  const dialog = document.getElementById(
    trigger.attributes('aria-controls')!,
  ) as HTMLDialogElement;

  const button = (name: string) => {
    const found = Array.from(dialog.querySelectorAll('button')).find(
      (button) => accessibleName(button) === name,
    );
    if (!found) throw new Error(`No button named ${name}`);
    return found;
  };

  async function open() {
    trigger.element.click();
    // The loop renders, then focuses and locks the page
    await nextTick();
    await nextTick();
  }

  const exposed = wrapper.vm as unknown as MobileMenuComponent;

  return { wrapper, exposed, trigger, dialog, button, open };
}

/** A navigation to another path; `back()` returns to where the app was */
async function navigate() {
  const router = useRouter();
  const from = router.currentRoute.value.fullPath;
  await router.push(from.startsWith('/colors') ? '/buttons' : '/colors');
  return { back: () => router.push(from) };
}

/** An exit animation that ends when `end()` is called */
function holdExitAnimation(dialog: HTMLDialogElement) {
  let end!: () => void;
  const finished = new Promise<void>((resolve) => (end = resolve));
  vi.spyOn(dialog, 'getAnimations').mockReturnValue([
    { finished } as unknown as Animation,
  ]);
  return { end };
}

afterEach(() => {
  setViewportWidth(1024);
});

describe('MobileMenu', () => {
  it('is a button named "Menu" that controls the dialog and says whether it is open', async () => {
    const { trigger, dialog, open } = await mountMenu();

    expect(roleOf(trigger)).toBe('button');
    expect(accessibleName(trigger)).toBe('Menu');
    expect(roleOf(dialog)).toBe('dialog');
    expect(trigger.attributes('aria-expanded')).toBe('false');
    await expectNoViolations();

    await open();

    expect(dialog.open).toBe(true);
    expect(trigger.attributes('aria-expanded')).toBe('true');
    await expectNoViolations();
  });

  it('names the dialog by its label', async () => {
    const { dialog, open } = await mountMenu({ label: 'Site menu' });
    await open();

    expect(accessibleName(dialog)).toBe('Site menu');
  });

  it('names the dialog and its navigation "Mobile menu" without labels', async () => {
    const { dialog, open } = await mountMenu();
    await open();

    expect(accessibleName(dialog)).toBe('Mobile menu');
    expect(accessibleName(dialog.querySelector('nav')!)).toBe('Mobile menu');
  });

  it('has a navigation named by nav-label, under a heading of that text', async () => {
    const { dialog, open } = await mountMenu({ navLabel: 'Main' });
    await open();

    const nav = dialog.querySelector('nav')!;
    expect(roleOf(nav)).toBe('navigation');
    expect(accessibleName(nav)).toBe('Main');
    expect(dialog.querySelector('h2')?.textContent).toBe('Main');
    expect(
      Array.from(nav.querySelectorAll('a')).map((link) => accessibleName(link)),
    ).toEqual(['Home', 'Buttons']);
  });

  it('closes with "Close menu", and gives focus back to the trigger when it is on the body', async () => {
    const { trigger, dialog, button, open } = await mountMenu();
    await open();

    button('Close menu').click();

    await vi.waitFor(() => expect(dialog.open).toBe(false));
    expect(trigger.attributes('aria-expanded')).toBe('false');
    await vi.waitFor(() => expectFocused(trigger));
    // And the page around it is no longer inert
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('has released the page by the time the dialog closes and the browser returns focus', async () => {
    const { dialog, button, open } = await mountMenu();
    await open();
    let inertAtClose: number | undefined;
    const close = dialog.close.bind(dialog);
    vi.spyOn(dialog, 'close').mockImplementation(() => {
      inertAtClose = document.querySelectorAll('[inert]').length;
      close();
    });

    button('Close menu').click();

    await vi.waitFor(() => expect(dialog.open).toBe(false));
    expect(inertAtClose).toBe(0);
  });

  it('closes once its exit animation has ended, also when that is cancelled', async () => {
    const { dialog, button, open } = await mountMenu();
    await open();
    vi.spyOn(dialog, 'getAnimations').mockImplementation(() => [
      {
        finished: Promise.reject(new DOMException('', 'AbortError')),
      } as unknown as Animation,
    ]);

    button('Close menu').click();

    await vi.waitFor(() => expect(dialog.open).toBe(false));
  });

  it('leaves focus that has moved on, such as to a new page after a link', async () => {
    const { dialog, button, open } = await mountMenu();
    const main = addToPage('<main tabindex="-1"><h1>Buttons</h1></main>');
    await open();

    // The new page takes focus by the time the menu has closed
    const close = dialog.close.bind(dialog);
    vi.spyOn(dialog, 'close').mockImplementation(() => {
      main.focus();
      close();
    });
    button('Close menu').click();

    await vi.waitFor(() => expect(dialog.open).toBe(false));
    await nextTick();
    expectFocused(main);
  });

  it('releases the page on Escape, before the browser closes the dialog', async () => {
    const { dialog, open } = await mountMenu();
    await open();
    expect(document.querySelectorAll('[inert]').length).toBeGreaterThan(0);

    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    await nextTick();

    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('keeps the page locked for a cancel that bubbles from inside, as a dismissed file picker sends', async () => {
    const { dialog, button, open } = await mountMenu();
    await open();

    button('Close menu').dispatchEvent(
      new Event('cancel', { bubbles: true, cancelable: true }),
    );
    await nextTick();

    expect(document.querySelectorAll('[inert]').length).toBeGreaterThan(0);
    expect(dialog.open).toBe(true);
  });

  it('closes when the window grows to desktop width, unless close-on-desktop is off', async () => {
    setViewportWidth(400);
    // Each mount is an app of its own, with the same useId(): ids of their own
    const closing = await mountMenu({ id: 'closing' });
    const staying = await mountMenu({ id: 'staying', closeOnDesktop: false });
    await closing.open();
    await staying.open();

    setViewportWidth(1280);

    await vi.waitFor(() => expect(closing.dialog.open).toBe(false));
    expect(staying.dialog.open).toBe(true);
  });

  it('closes at its breakpoint, whatever close-on-desktop says', async () => {
    setViewportWidth(400);
    const medium = await mountMenu({
      id: 'medium',
      breakpoint: 'md',
      closeOnDesktop: false,
    });
    const extraLarge = await mountMenu({ id: 'extra-large', breakpoint: 'xl' });
    await medium.open();
    await extraLarge.open();

    setViewportWidth(800);
    await vi.waitFor(() => expect(medium.dialog.open).toBe(false));
    expect(extraLarge.dialog.open).toBe(true);

    setViewportWidth(1100);
    await nextTick();
    expect(extraLarge.dialog.open).toBe(true);

    setViewportWidth(1280);
    await vi.waitFor(() => expect(extraLarge.dialog.open).toBe(false));
  });

  it("gives the trigger slot the menu's state and the dialog's id", async () => {
    const wrapper = await mountSuspended(MobileMenu, {
      props: { list, id: 'own-trigger' },
      slots: {
        trigger: `<template #trigger="{ openDialog, isVisible, id }">
          <button :aria-expanded="isVisible" :aria-controls="id" @click="openDialog">Sections</button>
        </template>`,
      },
      attachTo: document.body,
    });
    const trigger = wrapper.get('button');
    const dialog = document.getElementById('own-trigger') as HTMLDialogElement;

    expect(trigger.attributes('aria-controls')).toBe('own-trigger');
    expect(trigger.attributes('aria-expanded')).toBe('false');

    trigger.element.click();
    await nextTick();

    expect(dialog.open).toBe(true);
    expect(trigger.attributes('aria-expanded')).toBe('true');
  });

  it('closes when the path of the route changes, unless close-on-navigate is off', async () => {
    const closing = await mountMenu({ id: 'closing' });
    const staying = await mountMenu({ id: 'staying', closeOnNavigate: false });
    await closing.open();
    await staying.open();

    const { back } = await navigate();

    try {
      await vi.waitFor(() => expect(closing.dialog.open).toBe(false));
      expect(closing.trigger.attributes('aria-expanded')).toBe('false');
      expect(staying.dialog.open).toBe(true);
    } finally {
      await back();
    }
  });

  it('resolves closeDialog() once the menu has closed, the same promise for a second call', async () => {
    const { exposed, dialog, open } = await mountMenu();
    await open();
    const animation = holdExitAnimation(dialog);

    const first = exposed.closeDialog();
    expect(exposed.closeDialog()).toBe(first);
    await new Promise((resolve) => setTimeout(resolve));
    expect(dialog.open).toBe(true);

    animation.end();
    await first;
    expect(dialog.open).toBe(false);
    await expect(exposed.closeDialog()).resolves.toBeUndefined();
  });

  it('opens again after the exit animation when opened during it, and a close after that wins', async () => {
    const { exposed, trigger, dialog, open } = await mountMenu();
    await open();
    let animation = holdExitAnimation(dialog);

    const closed = exposed.closeDialog();
    exposed.openDialog();
    animation.end();
    await closed;
    // The close event of the first close arrives after the menu reopened
    dialog.dispatchEvent(new Event('close'));
    await nextTick();

    expect(dialog.open).toBe(true);
    expect(exposed.isVisible).toBe(true);
    expect(trigger.attributes('aria-expanded')).toBe('true');

    animation = holdExitAnimation(dialog);
    const closedAgain = exposed.closeDialog();
    exposed.openDialog();
    exposed.closeDialog();
    animation.end();
    await closedAgain;

    expect(dialog.open).toBe(false);
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { SessionTimeoutDialog } from '#components';
import {
  useCardanAuthConfig,
  useRuntimeConfig,
  useSanctumAuth,
  useToast,
} from '#imports';
import { accessibleName, description, expectFocused } from '../a11y';
import {
  buttonNamed,
  fortify,
  navigate,
  onSignOut,
  pending,
  refuse,
  requests,
  signIn,
  useScenario,
} from './fortify';
import { academy } from './scenarios';

mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

const SESSION = 'GET /api/v1/session';
const EXTEND = 'POST /api/v1/session/extend';

const SIGNED_OUT = {
  data: {
    signed_in: false,
    kind: null,
    timeout_seconds: null,
    remaining_seconds: 0,
    warning_seconds: null,
    ends_at_limit: null,
  },
};

/** A session that ends `seconds` from now, by the (fake) clock */
function endingIn(seconds: number) {
  const endsAt = Date.now() + seconds * 1000;
  let signedIn = true;

  return {
    end: () => (signedIn = false),
    handler: () =>
      signedIn
        ? {
            data: {
              signed_in: true,
              kind: 'customer',
              timeout_seconds: 28800,
              remaining_seconds: Math.ceil((endsAt - Date.now()) / 1000),
              warning_seconds: 120,
              ends_at_limit: true,
            },
          }
        : SIGNED_OUT,
  };
}

async function mountDialog(route = '/buttons?tab=2') {
  signIn(academy.user());
  const wrapper = await mountSuspended(SessionTimeoutDialog, {
    route,
    attachTo: document.body,
  });
  await flushPromises();
  return wrapper;
}

const dialog = () => document.querySelector('dialog')!;

function announced() {
  return document
    .querySelector('[aria-live="polite"].visuallyhidden')
    ?.textContent?.trim();
}

describe('SessionTimeoutDialog', () => {
  useScenario(academy);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens as an alertdialog with the time left and focus on "Extend session"', async () => {
    const session = endingIn(90);
    fortify({ [SESSION]: session.handler });
    const wrapper = await mountDialog();

    expect(dialog().open).toBe(true);
    expect(dialog().getAttribute('role')).toBe('alertdialog');
    expect(accessibleName(dialog())).toBe('Your session is about to end');
    expect(description(dialog())).toContain(
      'we will sign you out for your security in 1 minute and 30 seconds.',
    );
    expectFocused(buttonNamed(wrapper, 'Extend session').element);
    expect(requests(EXTEND)).toEqual([]);
  });

  it('has no Close button and holds Escape: the warning is the one chance to extend', async () => {
    fortify({ [SESSION]: endingIn(90).handler });
    const wrapper = await mountDialog();
    expect(() => buttonNamed(wrapper, 'Close')).toThrow();

    // Escape fires a cancel on the dialog, and the browser closes it after
    const cancel = new Event('cancel', { cancelable: true });
    dialog().dispatchEvent(cancel);
    await flushPromises();

    expect(cancel.defaultPrevented).toBe(true);
    expect(dialog().open).toBe(true);
    expectFocused(buttonNamed(wrapper, 'Extend session').element);
  });

  it('stays open after an extend that still ends within the warning', async () => {
    fortify({
      [SESSION]: endingIn(90).handler,
      [EXTEND]: endingIn(100).handler,
    });
    const wrapper = await mountDialog();

    await buttonNamed(wrapper, 'Extend session').trigger('click');
    await flushPromises();

    expect(dialog().open).toBe(true);
    expect(description(dialog())).toContain('in 1 minute and 40 seconds.');
    expect(useToast().toasts.value).toEqual([]);
  });

  it('opens again when the browser closes it past Escape, the warning and the end alike', async () => {
    const session = endingIn(90);
    fortify({ [SESSION]: session.handler });
    const wrapper = await mountDialog();

    // Chrome closes a native dialog on a second Escape without a cancel it can prevent
    dialog().close();
    await flushPromises();

    expect(dialog().open).toBe(true);
    expect(accessibleName(dialog())).toBe('Your session is about to end');
    expectFocused(buttonNamed(wrapper, 'Extend session').element);

    session.end();
    await vi.advanceTimersByTimeAsync(15_000);
    dialog().close();
    await flushPromises();

    expect(dialog().open).toBe(true);
    expect(accessibleName(dialog())).toBe('You have been signed out');
    expect(() => buttonNamed(wrapper, 'Close')).toThrow();
    expectFocused(buttonNamed(wrapper, 'Sign in again').element);
  });

  it('reads the time out at a minute and at 30 seconds, not every second', async () => {
    fortify({ [SESSION]: endingIn(90).handler });
    await mountDialog();
    expect(announced()).toBe('');

    await vi.advanceTimersByTimeAsync(29_000);
    expect(announced()).toBe('');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(announced()).toBe('1 minute left until you are signed out.');

    await vi.advanceTimersByTimeAsync(30_000);
    expect(announced()).toBe('30 seconds left until you are signed out.');
  });

  it('opens no dialog and sends nothing with the endpoints set to false', async () => {
    useCardanAuthConfig().endpoints.session = false;
    fortify({});
    await mountDialog();

    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(dialog().open).toBe(false);
  });

  it('extends once, closes and then confirms it in a toast', async () => {
    const answer = pending({
      data: { ...endingIn(8 * 3600).handler().data },
    });
    fortify({ [SESSION]: endingIn(90).handler, [EXTEND]: answer.handler });
    const wrapper = await mountDialog();
    const { toasts } = useToast();

    const extend = buttonNamed(wrapper, 'Extend session');
    await extend.trigger('click');
    await extend.trigger('click');
    expect(requests(EXTEND)).toHaveLength(1);

    answer.answer();
    await flushPromises();
    expect(dialog().open).toBe(false);
    expect(toasts.value.map((toast) => toast.label)).toEqual([
      'Your session was extended. You stay signed in.',
    ]);
  });

  it('shows another refusal of the extend in the dialog, which stays open', async () => {
    fortify({
      [SESSION]: endingIn(90).handler,
      [EXTEND]: refuse(503, { message: 'Service Unavailable' }),
    });
    const wrapper = await mountDialog();

    await buttonNamed(wrapper, 'Extend session').trigger('click');
    await flushPromises();

    expect(dialog().open).toBe(true);
    expect(dialog().querySelector('[role="alert"]')?.textContent).toContain(
      'Service Unavailable',
    );
    expect(useToast().toasts.value).toEqual([]);
  });

  it('announces a session that ends while the warning is open, with focus on signing in again', async () => {
    const session = endingIn(90);
    fortify({ [SESSION]: session.handler });
    const wrapper = await mountDialog();

    session.end();
    await vi.advanceTimersByTimeAsync(15_000);

    expect(accessibleName(dialog())).toBe('You have been signed out');
    expect(announced()).toBe(
      'You have been signed out. Your session has ended. Sign in again to continue where you were.',
    );
    expectFocused(buttonNamed(wrapper, 'Sign in again').element);
  });

  it('clears what the app keeps of the user once, and stays to say the session ended, also after a later 401', async () => {
    const session = endingIn(90);
    fortify({ [SESSION]: session.handler });
    await mountDialog();
    const signedOut = onSignOut();

    session.end();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(signedOut).toHaveBeenCalledOnce();
    expect(dialog().open).toBe(true);
    expect(accessibleName(dialog())).toBe('You have been signed out');

    useSanctumAuth().user.value = null;
    // The ended session's task, whose timer is a real one here
    await new Promise((resolve) => setTimeout(resolve));
    await flushPromises();
    expect(signedOut).toHaveBeenCalledOnce();
    expect(dialog().open).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('signs in again with a full page load, back to this page', async () => {
    const session = endingIn(90);
    fortify({ [SESSION]: session.handler });
    const wrapper = await mountDialog();
    session.end();
    await vi.advanceTimersByTimeAsync(15_000);

    await buttonNamed(wrapper, 'Sign in again').trigger('click');

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      { path: '/login', query: { redirect: '/buttons?tab=2', locale: 'en' } },
      { external: true },
    );
  });

  it("signs in again at the app's own sign-in page, without the way back when it keeps none", async () => {
    const redirect = useRuntimeConfig().public.sanctum.redirect as {
      onAuthOnly: string;
      keepRequestedRoute: boolean;
    };
    Object.assign(redirect, {
      onAuthOnly: '/sign-in',
      keepRequestedRoute: false,
    });
    const session = endingIn(90);
    fortify({ [SESSION]: session.handler });
    const wrapper = await mountDialog();
    session.end();
    await vi.advanceTimersByTimeAsync(15_000);

    await buttonNamed(wrapper, 'Sign in again').trigger('click');

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      { path: '/sign-in', query: { locale: 'en' } },
      { external: true },
    );
  });
});

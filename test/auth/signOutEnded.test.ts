import { describe, it, expect, onTestFinished, vi, beforeEach } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import {
  mockNuxtImport,
  mountSuspended,
  registerEndpoint,
} from '@nuxt/test-utils/runtime';
import { LogoutDialog } from '#components';
import {
  useLoginEmail,
  useLogoutDialog,
  useMfaSetupReminder,
  useNuxtApp,
  useRuntimeConfig,
  useSanctumAuth,
} from '#imports';
import { navigate, signIn, useScenario } from './fortify';
import { academy } from './scenarios';

// The real Sanctum client: its 401 handler is what this is about
mockNuxtImport('useSanctumClient', () => () => useNuxtApp().$sanctumClient);
mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

/** The API's answer to signing out, for this test; counts its requests */
function logoutAnswers(status: number, body: unknown = null) {
  const { baseUrl } = useRuntimeConfig().public.sanctum as { baseUrl: string };
  const handler = vi.fn(
    () =>
      new Response(body === null ? null : JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
  );
  onTestFinished(registerEndpoint(`${baseUrl}/api/logout`, handler));
  return handler;
}

const user = academy.user({ mfa_enabled: false });

async function mountDialog(route = '/buttons') {
  await mountSuspended(LogoutDialog, { attachTo: document.body, route });
  await useLogoutDialog().open();
  await flushPromises();
}

const openDialog = () => document.querySelector('dialog[open]');

describe('Signing out of a session the API has already ended', () => {
  useScenario(academy);

  beforeEach(async () => {
    // A POST sends the cookie's token; without one the client asks for it first
    document.cookie = 'XSRF-TOKEN=test-token; path=/';
  });

  it('signs out all the same: the hook runs, the dialog closes and the app goes to the sign-out page', async () => {
    const api = logoutAnswers(401, { message: 'Unauthenticated.' });
    signIn(user);
    await mountDialog();
    useLoginEmail().value = 'ada@example.com';
    useMfaSetupReminder().remindMfaSetup();
    expect(useMfaSetupReminder().isReminderPending.value).toBe(true);
    const steps: string[] = [];
    const nuxtApp = useNuxtApp();
    onTestFinished(
      nuxtApp.hook('sanctum:logout', () => void steps.push('logout')),
    );
    onTestFinished(
      nuxtApp.hook(
        'sanctum:redirect',
        (to) => void steps.push(`redirect ${to}`),
      ),
    );
    navigate.mockImplementation(() => void steps.push('navigate'));

    await useLogoutDialog().handleLogout();

    expect(api).toHaveBeenCalledOnce();
    expect(useSanctumAuth().user.value).toBeNull();
    expect(openDialog()).toBeNull();
    expect(steps).toEqual(['logout', 'redirect /login', 'navigate']);
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/login');
    expect(useLoginEmail().value).toBe('');
    expect(useMfaSetupReminder().isReminderPending.value).toBe(false);
  });

  it('signs out a guest without a request: the hook runs, the dialog closes and the app goes to the sign-out page', async () => {
    const api = logoutAnswers(204);
    const fired = vi.fn();
    onTestFinished(useNuxtApp().hook('sanctum:logout', fired));
    await mountDialog();

    await useLogoutDialog().handleLogout();

    expect(api).not.toHaveBeenCalled();
    expect(fired).toHaveBeenCalledOnce();
    expect(openDialog()).toBeNull();
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/login');
  });

  it.each(['/login/', '/Login'])(
    'stays where it is on %s, the sign-out page',
    async (path) => {
      logoutAnswers(401, { message: 'Unauthenticated.' });
      signIn(user);
      await mountDialog(path);
      // The playground's guard for a signed-in visitor of the login page
      navigate.mockClear();

      await useLogoutDialog().handleLogout();

      expect(openDialog()).toBeNull();
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it('keeps the user and the dialog on any other refusal', async () => {
    logoutAnswers(500, { message: 'Server Error' });
    signIn(user);
    const fired = vi.fn();
    onTestFinished(useNuxtApp().hook('sanctum:logout', fired));
    await mountDialog();

    await expect(useLogoutDialog().handleLogout()).rejects.toMatchObject({
      statusCode: 500,
    });

    expect(useSanctumAuth().user.value).not.toBeNull();
    expect(fired).not.toHaveBeenCalled();
    expect(openDialog()).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });
});

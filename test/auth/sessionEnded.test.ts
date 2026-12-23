import { describe, it, expect, onTestFinished, vi, beforeEach } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import type { RouteLocationNormalized } from 'vue-router';
import {
  mockNuxtImport,
  mountSuspended,
  registerEndpoint,
} from '@nuxt/test-utils/runtime';
import { SessionTimeoutDialog } from '#components';
import {
  useAuth,
  useCardanAuthConfig,
  useMfaSetupReminder,
  useNuxtApp,
  useRouter,
  useRuntimeConfig,
  useSanctumAuth,
  useToast,
} from '#imports';
import { announceEndedSession } from '../../auth/app/plugins/session-ended.client';
import { resolveLocale } from '../../auth/app/utils/locale';
import { accessibleName } from '../a11y';
import { addRoutes } from '../dom';
import { expectConsole } from '../console';
import { navigate, onSignOut, signIn, useScenario } from './fortify';
import { academy } from './scenarios';

// The real Sanctum client: its 401 handler empties the user, which the plugin follows
mockNuxtImport('useSanctumClient', () => () => useNuxtApp().$sanctumClient);
mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

addRoutes('/invitations/:invitation');

const STORAGE = 'cardan-auth:session-ended';

const json = (status: number, body: unknown) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/** The API answers this path, for this test; counts its requests */
function answer(
  path: string,
  respond: () => Response,
  method: 'GET' | 'POST' = 'GET',
) {
  const { baseUrl } = useRuntimeConfig().public.sanctum as { baseUrl: string };
  const handler = vi.fn(respond);
  onTestFinished(registerEndpoint(`${baseUrl}${path}`, { method, handler }));
  return handler;
}

const unauthenticated = () => json(401, { message: 'Unauthenticated.' });

/** A request of the app that the API refuses: the session is gone */
async function requestAfterTheEnd(path = '/api/v1/courses') {
  answer(path, unauthenticated);
  await useAuth()
    .client(path)
    .catch(() => {});
}

/** The plugin acts a task after the user is gone, after a sign-out's hook */
async function nextTask() {
  await new Promise((resolve) => setTimeout(resolve));
  await flushPromises();
}

const fullLoads = () =>
  navigate.mock.calls.filter(([, options]) => options?.external);

const user = academy.user({ mfa_enabled: false });

describe('A session that ends during use', () => {
  useScenario(academy);

  beforeEach(async () => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/';
    signIn(user);
    await useRouter().push('/buttons?tab=2');
  });

  it('goes to the login page with a full page load, back to this route, and keeps the message for it', async () => {
    useMfaSetupReminder().remindMfaSetup();

    await requestAfterTheEnd();
    await nextTask();

    expect(useSanctumAuth().user.value).toBeNull();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      { path: '/login', query: { redirect: '/buttons?tab=2', locale: 'en' } },
      { external: true },
    );
    expect(sessionStorage.getItem(STORAGE)).toBe('1');
    expect(useMfaSetupReminder().isReminderPending.value).toBe(false);
  });

  it('clears what the app keeps of the user as a sign-out does, once and before the page load', async () => {
    sessionStorage.setItem('app-participants', 'Ada');
    const signedOut = onSignOut();
    signedOut.mockImplementation(() =>
      sessionStorage.removeItem('app-participants'),
    );

    await Promise.all([
      requestAfterTheEnd('/api/v1/courses'),
      requestAfterTheEnd('/api/v1/course-groups'),
    ]);
    await nextTask();

    expect(signedOut).toHaveBeenCalledOnce();
    expect(signedOut.mock.invocationCallOrder[0]).toBeLessThan(
      navigate.mock.invocationCallOrder[0]!,
    );
    expect(sessionStorage.getItem('app-participants')).toBeNull();
    expect(fullLoads()).toHaveLength(1);
    expect(sessionStorage.getItem(STORAGE)).toBe('1');
  });

  it('still says so on the login page when the app’s clean-up throws', async () => {
    expectConsole('error', /clean-up failed/);
    onSignOut().mockImplementation(() => {
      throw new Error('clean-up failed');
    });

    await requestAfterTheEnd();
    await nextTask();

    expect(fullLoads()).toHaveLength(1);
    expect(sessionStorage.getItem(STORAGE)).toBe('1');
  });

  it('clears again for the next user, who signed in without a page load', async () => {
    const signedOut = onSignOut();
    await requestAfterTheEnd();
    await nextTask();
    signIn(user);
    await requestAfterTheEnd();
    await nextTask();

    expect(signedOut).toHaveBeenCalledTimes(2);
  });

  it.each(['/login', '/Login', '/LOGIN/'])(
    'says so in place on %s, the login page itself',
    async (path) => {
      await useRouter().push(path);
      navigate.mockClear();

      await requestAfterTheEnd();
      await nextTask();

      expect(navigate).not.toHaveBeenCalled();
      expect(useToast().toasts.value).toHaveLength(1);
    },
  );

  it.each([
    '/invitations/inv-1#token=secret',
    '/Invitations/inv-1#token=secret',
    '/reset-password/secret',
  ])('keeps the secret of %s out of the login page’s address', async (path) => {
    useCardanAuthConfig().authPages = ['/invitations/'];
    await useRouter().push(path);

    await requestAfterTheEnd();
    await nextTask();

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      { path: '/login', query: { locale: 'en' } },
      { external: true },
    );
  });

  it('goes back to the destination of the setup page it ended on', async () => {
    await useRouter().push('/mfa-setup?redirect=/buttons?tab=2');
    navigate.mockClear();

    await requestAfterTheEnd();
    await nextTask();

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      { path: '/login', query: { redirect: '/buttons?tab=2', locale: 'en' } },
      { external: true },
    );
  });

  it('keeps the language for the login page, apart from the way back', async () => {
    const { $i18n } = useNuxtApp();
    await $i18n.setLocale('nl');

    await requestAfterTheEnd();
    await nextTask();

    const [[target]] = fullLoads() as [
      [{ path: string; query: { redirect: string; locale: string } }],
    ];
    expect(target.query).toEqual({ redirect: '/buttons?tab=2', locale: 'nl' });
    // A resolved route is what the login page gets: only its query is read
    const login = useRouter().resolve(target) as RouteLocationNormalized;
    expect(useAuth().loginRedirectTarget(login)).toBe('/buttons?tab=2');
    expect(
      resolveLocale({
        route: login,
        user: null,
        localeFields: [],
        locales: $i18n.localeCodes.value,
      }),
    ).toEqual({ locale: 'nl', source: 'address' });
  });

  it('lets a crafted language on the login page change nothing, the way back included', () => {
    const login = useRouter().resolve({
      path: '/login',
      query: {
        redirect: '/buttons?tab=2',
        locale: '"><script>alert(1)</script>',
      },
    }) as RouteLocationNormalized;

    expect(
      resolveLocale({
        route: login,
        user: null,
        localeFields: [],
        locales: useNuxtApp().$i18n.localeCodes.value,
      }),
    ).toBeNull();
    expect(useAuth().loginRedirectTarget(login)).toBe('/buttons?tab=2');
  });

  it('ends it once for two requests that fail together', async () => {
    await Promise.all([
      requestAfterTheEnd('/api/v1/courses'),
      requestAfterTheEnd('/api/v1/course-groups'),
    ]);
    await nextTask();

    expect(fullLoads()).toHaveLength(1);
  });

  it('keeps a hostile route out of the way back: the login page goes home instead', async () => {
    expectConsole('warn', /No match found for location/);
    await useRouter().push('/\\evil.example/x');

    await requestAfterTheEnd();
    await nextTask();

    const [[target]] = fullLoads() as [[{ query: { redirect: string } }]];
    expect(target.query.redirect).toMatch(/evil\.example/);
    const back = useAuth().loginRedirectTarget(
      useRouter().resolve({
        path: '/login',
        query: target.query,
      }) as RouteLocationNormalized,
    );
    expect(back).toBe(academy.sanctum.redirect.onLogin);
  });

  it('leaves a deliberate sign-out alone', async () => {
    answer('/api/logout', () => json(204, null), 'POST');

    await useAuth().logout();
    await nextTask();

    expect(fullLoads()).toEqual([]);
    expect(sessionStorage.getItem(STORAGE)).toBeNull();
  });

  it('leaves a sign-out that met a 401 alone', async () => {
    answer('/api/logout', unauthenticated, 'POST');

    await useAuth().signOut();
    await nextTask();

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/login');
    expect(sessionStorage.getItem(STORAGE)).toBeNull();
  });

  describe('with SessionTimeoutDialog', () => {
    beforeEach(() => {
      answer('/api/v1/session', () =>
        json(200, {
          data: {
            signed_in: true,
            kind: 'customer',
            timeout_seconds: 28800,
            remaining_seconds: 60,
            warning_seconds: 120,
            ends_at_limit: true,
          },
        }),
      );
    });

    const dialog = () => document.querySelector('dialog')!;

    it('lets the open dialog say it ended, with no message or page load of its own', async () => {
      await mountSuspended(SessionTimeoutDialog, { attachTo: document.body });
      await flushPromises();
      expect(dialog().open).toBe(true);
      const signedOut = onSignOut();

      await requestAfterTheEnd();
      await nextTask();

      expect(signedOut).toHaveBeenCalledOnce();
      expect(dialog().open).toBe(true);
      expect(accessibleName(dialog())).toBe('You have been signed out');
      expect(navigate).not.toHaveBeenCalled();
      expect(sessionStorage.getItem(STORAGE)).toBeNull();
      expect(useToast().toasts.value).toEqual([]);
    });

    it('comes back after a forced close and says it ended itself, with no page load', async () => {
      const wrapper = await mountSuspended(SessionTimeoutDialog, {
        attachTo: document.body,
      });
      await flushPromises();
      await (
        wrapper.vm.$refs.dialog as DialogComponent | undefined
      )?.closeDialog();
      await flushPromises();
      expect(dialog().open).toBe(true);

      await requestAfterTheEnd();
      await nextTask();

      expect(accessibleName(dialog())).toBe('You have been signed out');
      expect(fullLoads()).toEqual([]);
      expect(navigate).not.toHaveBeenCalled();
    });
  });
});

describe('After the page load of an ended session', () => {
  beforeEach(() => {
    sessionStorage.setItem(STORAGE, '1');
  });

  it('shows the message once the page has rendered, once', async () => {
    const nuxtApp = useNuxtApp();
    const { toasts } = useToast();

    announceEndedSession(nuxtApp);
    expect(toasts.value).toEqual([]);
    await nuxtApp.callHook('page:finish');
    await nuxtApp.callHook('page:finish');
    announceEndedSession(nuxtApp);

    expect(toasts.value.map((toast) => toast.label)).toEqual([
      'You have been signed out: your session has ended. Sign in again to continue where you were.',
    ]);
    expect(sessionStorage.getItem(STORAGE)).toBeNull();
  });

  it('forgets a message not shown yet on a sign-out', async () => {
    await useNuxtApp().callHook('sanctum:logout');

    expect(sessionStorage.getItem(STORAGE)).toBeNull();
  });
});

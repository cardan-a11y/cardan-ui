import { beforeAll, describe, it, expect, onTestFinished, vi } from 'vitest';
import { defineComponent } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime';
import { createFetch } from 'ofetch';
import {
  navigateTo,
  useAuth,
  useCardanAuthConfig,
  useMfaSetupReminder,
  useNuxtApp,
  useRouter,
  useRuntimeConfig,
  useSanctumAuth,
} from '#imports';
import identityPlugin, {
  loadIdentity,
} from '../../auth/app/plugins/identity.client';
import identityServerPlugin from '../../auth/app/plugins/identity.server';
import { fakeTimeoutSignal, onSignIn, signIn, useScenario } from './fortify';
import { academy, auditor } from './scenarios';

// The real Sanctum client, unless a test puts another in its place
const clientOverride = vi.hoisted(() => ({
  current: undefined as unknown,
  missing: false,
}));
mockNuxtImport(
  'useSanctumClient',
  () => () =>
    clientOverride.missing
      ? undefined
      : (clientOverride.current ?? useNuxtApp().$sanctumClient),
);

/** The API behind the identity endpoint, for this test; counts its requests */
function identityApi(
  endpoint: string,
  answer: (event: unknown) => Response | Promise<Response>,
) {
  const baseUrl = useRuntimeConfig().public.sanctum.baseUrl as string;
  const handler = vi.fn(answer);
  onTestFinished(registerEndpoint(`${baseUrl}${endpoint}`, handler));
  return handler;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/**
 * A client on the real ofetch, with the retry nuxt-auth-sanctum's client
 * takes from `sanctum.client.retry`, whose network never answers until aborted
 */
function hangingClient() {
  const { retry } = useRuntimeConfig().public.sanctum.client as {
    retry: number | boolean;
  };
  const fetch = vi.fn(
    (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () =>
          reject(init.signal!.reason),
        );
      }),
  );
  const client = createFetch({ fetch }).create({
    baseURL: 'https://api.example.com',
    retry: retry === true ? 1 : retry,
  });
  return { client, fetch };
}

/** A client whose answer starts, with a body that never ends until aborted */
function stallingClient() {
  const fetch = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"data":'));
        init?.signal?.addEventListener('abort', () =>
          controller.error(init.signal!.reason),
        );
      },
    });
    return Promise.resolve(
      new Response(body, { headers: { 'content-type': 'application/json' } }),
    );
  });
  const client = createFetch({ fetch }).create({
    baseURL: 'https://api.example.com',
    retry: false,
  });
  return { client, fetch };
}

/** A client whose every request fails without an answer */
function failedConnection() {
  const fetch = () => Promise.reject(new TypeError('Failed to fetch'));
  clientOverride.current = createFetch({ fetch }).create({
    baseURL: 'https://api.example.com',
    retry: false,
  });
  onTestFinished(() => (clientOverride.current = undefined));
}

async function settled(promise: Promise<unknown>) {
  let done = false;
  void promise.then(() => (done = true));
  await flushPromises();
  return done;
}

describe('identity load (Academy)', () => {
  useScenario(academy);

  const { user } = academy.sanctum.endpoints;

  it("is under way from start-up, after nuxt-auth-sanctum's plugin, as $identityReady", async () => {
    const ready = useNuxtApp().$identityReady;
    expect(ready).toBeInstanceOf(Promise);
    await expect(ready).resolves.toBeUndefined();
  });

  it('loads the signed-in user', async () => {
    const data = academy.user();
    const api = identityApi(user, () => json({ data }));

    await loadIdentity();

    expect(api).toHaveBeenCalledOnce();
    expect(useSanctumAuth().user.value).toEqual({ data });
    expect(useSanctumAuth().isAuthenticated.value).toBe(true);
  });

  it('fires no sanctum:init: $identityReady is the start-up’s contract', async () => {
    identityApi(user, () => json({ data: academy.user() }));
    const init = vi.fn();
    onTestFinished(useNuxtApp().hook('sanctum:init', init));

    await loadIdentity();

    expect(useSanctumAuth().isAuthenticated.value).toBe(true);
    expect(init).not.toHaveBeenCalled();
  });

  it('does not hold up the app while the API is slow, and resolves once it answers', async () => {
    let answer!: () => void;
    const answered = new Promise<void>((resolve) => (answer = resolve));
    identityApi(user, async () => {
      await answered;
      return json({ data: academy.user() });
    });

    const result = identityPlugin(useNuxtApp());

    expect(result).not.toBeInstanceOf(Promise);
    const ready = (result as { provide: { identityReady: Promise<void> } })
      .provide.identityReady;
    expect(await settled(ready)).toBe(false);

    answer();
    await expect(ready).resolves.toBeUndefined();
    expect(useSanctumAuth().isAuthenticated.value).toBe(true);
  });

  it.each([
    ['a guest (401)', 401],
    ['an expired session (419)', 419],
    ['a refusal (403)', 403],
    ['an endpoint that is not there (404)', 404],
  ])('is a guest after %s, and asks once', async (_, status) => {
    const api = identityApi(user, () => json({ message: 'Nope.' }, status));

    await expect(loadIdentity()).resolves.toBeUndefined();

    expect(api).toHaveBeenCalledOnce();
    expect(useAuth().user.value).toBeNull();
    expect(useAuth().isIdentityUnknown.value).toBe(false);
  });

  it.each([
    ['a server error (500)', 500],
    ['a gateway without an API behind it (502)', 502],
    ['a timeout on the way (408)', 408],
    ['too many requests (429)', 429],
  ])('leaves open who asked after %s, and asks once', async (_, status) => {
    const api = identityApi(user, () => json({ message: 'Nope.' }, status));

    await expect(loadIdentity()).resolves.toBeUndefined();

    expect(api).toHaveBeenCalledOnce();
    expect(useAuth().user.value).toBeNull();
    expect(useAuth().isIdentityUnknown.value).toBe(true);
  });

  it('leaves open who asked after a failed connection', async () => {
    failedConnection();

    await loadIdentity();

    expect(useAuth().user.value).toBeNull();
    expect(useAuth().isIdentityUnknown.value).toBe(true);
  });

  it('knows a guest again after a sign-in and a sign-out', async () => {
    identityApi(user, () => json({}, 500));
    await loadIdentity();

    signIn(academy.user());
    expect(useAuth().isIdentityUnknown.value).toBe(false);
    useSanctumAuth().user.value = null;
    expect(useAuth().isIdentityUnknown.value).toBe(false);
  });

  it.each([
    ['the password', false, true],
    ['the challenge', true, false],
  ])(
    'completes a sign-in by %s whose user it did not say at first',
    async (_, secondFactor, reminds) => {
      const data = academy.user({ mfa_enabled: false });
      const answers = [json({}, 500), json({}, 502), json({ data })];
      identityApi(user, () => answers.shift()!);
      const signedIn = onSignIn();

      await expect(
        useAuth().completeSignIn(undefined, { secondFactor }),
      ).resolves.toBe('/unreachable?redirect=%2Fdashboard');
      await loadIdentity();
      expect(signedIn).not.toHaveBeenCalled();
      await loadIdentity();

      expect(signedIn).toHaveBeenCalledOnce();
      expect(useMfaSetupReminder().isReminderPending.value).toBe(reminds);
    },
  );

  it('drops such a sign-in once the API says it is a guest', async () => {
    const answers = [json({}, 500), json({}, 401), json({ data: {} })];
    identityApi(user, () => answers.shift()!);
    const signedIn = onSignIn();

    await useAuth().completeSignIn();
    await loadIdentity();
    await loadIdentity();

    expect(useAuth().isAuthenticated.value).toBe(true);
    expect(signedIn).not.toHaveBeenCalled();
  });

  it('refreshes the user within the same limit, and keeps the one it had', async () => {
    signIn(academy.user());
    clientOverride.current = hangingClient().client;
    onTestFinished(() => (clientOverride.current = undefined));
    fakeTimeoutSignal();

    const refreshed = expect(useAuth().refreshIdentity()).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(10_000);
    await refreshed;

    expect(useAuth().user.value).toEqual({ data: academy.user() });
  });

  it('takes its limit from `cardanAuth.identityTimeout`', async () => {
    const settings = useCardanAuthConfig();
    settings.identityTimeout = 2_000;
    onTestFinished(() => void (settings.identityTimeout = 10_000));
    clientOverride.current = hangingClient().client;
    onTestFinished(() => (clientOverride.current = undefined));
    fakeTimeoutSignal();

    const ready = loadIdentity();
    await vi.advanceTimersByTimeAsync(1_999);
    expect(await settled(ready)).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await settled(ready)).toBe(true);
  });

  it('gives up after 10 seconds, without asking again', async () => {
    const { client, fetch } = hangingClient();
    clientOverride.current = client;
    onTestFinished(() => (clientOverride.current = undefined));
    fakeTimeoutSignal();

    const ready = loadIdentity();
    await vi.advanceTimersByTimeAsync(9_999);
    expect(await settled(ready)).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await expect(ready).resolves.toBeUndefined();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch).toHaveBeenCalledOnce();
    expect(useSanctumAuth().user.value).toBeNull();
    expect(useAuth().isIdentityUnknown.value).toBe(true);
  });

  it('gives up after 10 seconds on an answer that stalls half way', async () => {
    const { client, fetch } = stallingClient();
    clientOverride.current = client;
    onTestFinished(() => (clientOverride.current = undefined));
    fakeTimeoutSignal();

    const ready = loadIdentity();
    await vi.advanceTimersByTimeAsync(9_999);
    expect(fetch).toHaveBeenCalledOnce();
    expect(await settled(ready)).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await expect(ready).resolves.toBeUndefined();
    expect(useSanctumAuth().user.value).toBeNull();
  });

  it('leaves open who asked when the address answers 200 with an HTML page', async () => {
    identityApi(
      user,
      () =>
        new Response('<!doctype html><title>App</title>', {
          headers: { 'content-type': 'text/html' },
        }),
    );

    await loadIdentity();

    expect(useSanctumAuth().user.value).toBeNull();
    expect(useAuth().isIdentityUnknown.value).toBe(true);
  });

  it("fails loudly when it runs before nuxt-auth-sanctum's plugin", () => {
    clientOverride.missing = true;
    onTestFinished(() => {
      clientOverride.missing = false;
    });

    expect(() => identityPlugin(useNuxtApp())).toThrow(/no Sanctum client/);
  });

  it('resolves when the client throws before the request', async () => {
    // As an app's test mocks `useSanctumClient` without `.raw`
    clientOverride.current = vi.fn();
    onTestFinished(() => (clientOverride.current = undefined));

    await expect(loadIdentity()).resolves.toBeUndefined();
    expect(useSanctumAuth().user.value).toBeNull();
  });

  it('does not ask when a user is already loaded', async () => {
    signIn(academy.user({ name: 'Grace Hopper' }));
    const api = identityApi(user, () => json({ data: academy.user() }));

    await loadIdentity();

    expect(api).not.toHaveBeenCalled();
    expect(useSanctumAuth().user.value).toEqual({
      data: academy.user({ name: 'Grace Hopper' }),
    });
  });

  it('keeps a user loaded by someone else while its request was under way', async () => {
    let answer!: () => void;
    const answered = new Promise<void>((resolve) => (answer = resolve));
    identityApi(user, async () => {
      await answered;
      return json({ data: academy.user({ name: 'Stale Answer' }) });
    });

    const ready = loadIdentity();
    await flushPromises();
    signIn(academy.user({ name: 'Grace Hopper' }));
    answer();
    await ready;

    expect(useSanctumAuth().user.value).toEqual({
      data: academy.user({ name: 'Grace Hopper' }),
    });
  });
});

describe('a page for signed-in users, before the user is known', () => {
  useScenario(academy);

  const { user } = academy.sanctum.endpoints;
  const page = defineComponent({ render: () => null });

  beforeAll(() => {
    const router = useRouter();
    router.addRoute({ path: '/dashboard', component: page });
    // nuxt-auth-sanctum's own guard, and one an app wrote itself
    router.addRoute({
      path: '/courses',
      component: page,
      meta: { middleware: ['sanctum:auth'] },
    });
    router.addRoute({
      path: '/other-letters',
      component: page,
      meta: { middleware: [() => navigateTo('/Login')] },
    });
    router.addRoute({
      path: '/own-guard',
      component: page,
      meta: {
        middleware: [
          () => (useAuth().user.value ? undefined : navigateTo('/login')),
        ],
      },
    });
  });

  /** Without it nuxt-auth-sanctum's guard asks for the user once more */
  function setCsrfCookie() {
    document.cookie = 'XSRF-TOKEN=token; path=/';
    onTestFinished(
      () => void (document.cookie = 'XSRF-TOKEN=; path=/; max-age=0'),
    );
  }

  /** Where a navigation ends */
  async function open(path: string) {
    await useRouter().push(path);
    const { path: at, query } = useRouter().currentRoute.value;
    return { at, redirect: query.redirect };
  }

  it.each([
    ['a 500', () => void identityApi(user, () => json({}, 500))],
    ['a failed connection', failedConnection],
  ])('%s: not the login page', async (_, fail) => {
    fail();
    await loadIdentity();

    expect(await open('/courses?tab=mine#list')).toEqual({
      at: '/unreachable',
      redirect: '/courses?tab=mine#list',
    });
    expect((await open('/own-guard')).at).toBe('/unreachable');
  });

  it('a guard that writes the login page in other letters: not the login page', async () => {
    identityApi(user, () => json({}, 500));
    await loadIdentity();

    expect(await open('/other-letters')).toEqual({
      at: '/unreachable',
      redirect: '/other-letters',
    });
  });

  it('the unreachable page in other letters leads on once the user is known', async () => {
    signIn(academy.user());

    expect((await open('/Unreachable?redirect=/dashboard')).at).toBe(
      '/dashboard',
    );
  });

  it('a timeout: not the login page', async () => {
    clientOverride.current = hangingClient().client;
    onTestFinished(() => (clientOverride.current = undefined));
    fakeTimeoutSignal();
    const ready = loadIdentity();
    await vi.advanceTimersByTimeAsync(10_000);
    await ready;

    const navigation = open('/courses');
    await vi.waitFor(() => expect(vi.getTimerCount()).toBeGreaterThan(0));
    await vi.advanceTimersByTimeAsync(10_000);

    expect((await navigation).at).toBe('/unreachable');
  });

  it('a 401: the login page, as for any guest', async () => {
    identityApi(user, () => json({}, 401));
    await loadIdentity();

    expect(await open('/courses')).toEqual({
      at: '/login',
      redirect: '/courses',
    });
  });

  it('a navigation later on asks again, and goes by that answer', async () => {
    setCsrfCookie();
    const answers = [json({}, 500), json({ data: academy.user() })];
    const api = identityApi(user, () => answers.shift()!);
    await loadIdentity();

    expect((await open('/courses')).at).toBe('/courses');
    expect(api).toHaveBeenCalledTimes(2);
  });

  it('a 401 to that second question: the login page', async () => {
    const answers = [json({}, 500), json({}, 401)];
    identityApi(user, () => answers.shift()!);
    await loadIdentity();

    expect(await open('/courses')).toEqual({
      at: '/login',
      redirect: '/courses',
    });
  });

  it('leaves the pages that need no sign-in alone, the login page included', async () => {
    const api = identityApi(user, () => json({}, 500));
    await loadIdentity();

    for (const path of ['/dashboard', '/login', '/forgot-password']) {
      expect((await open(path)).at).toBe(path);
    }
    expect(api).toHaveBeenCalledOnce();
  });

  it.each([
    ['the page asked for', '/courses?tab=mine', '/courses?tab=mine'],
    ['`onLogin` without one', undefined, '/dashboard'],
    ['`onLogin` for another site', '//evil.com', '/dashboard'],
  ])(
    '/unreachable leads a known user on to %s',
    async (_, redirect, expected) => {
      setCsrfCookie();
      signIn(academy.user());

      await useRouter().push({ path: '/unreachable', query: { redirect } });

      expect(useRouter().currentRoute.value.fullPath).toBe(expected);
    },
  );
});

describe('identity load (Auditor)', () => {
  useScenario(auditor);

  it("asks the app's own identity endpoint", async () => {
    const data = auditor.user();
    const api = identityApi(auditor.sanctum.endpoints.user, () =>
      json({ data }),
    );

    await loadIdentity();

    expect(api).toHaveBeenCalledOnce();
    expect(useSanctumAuth().user.value).toEqual({ data });
  });
});

describe('identity on the server', () => {
  it('provides a resolved $identityReady, as there is no request to wait for', async () => {
    const { provide } = identityServerPlugin(useNuxtApp()) as {
      provide: { identityReady: Promise<void> };
    };

    expect(await settled(provide.identityReady)).toBe(true);
  });
});

describe('Accept-Language', () => {
  useScenario(academy);

  it('carries the interface language on every Sanctum request, after a switch too', async () => {
    const languages: (string | null)[] = [];
    identityApi(academy.sanctum.endpoints.user, (event) => {
      languages.push(
        (event as unknown as { headers: Headers }).headers.get(
          'accept-language',
        ),
      );
      return json({ message: 'Unauthenticated.' }, 401);
    });
    const { $i18n } = useNuxtApp();
    const before = $i18n.locale.value;
    onTestFinished(() => $i18n.setLocale(before));

    await $i18n.setLocale('nl');
    await loadIdentity();
    await $i18n.setLocale('en');
    await loadIdentity();

    expect(languages).toEqual(['nl', 'en']);
  });

  it('keeps the language a request sets itself, as for content in another language', async () => {
    const languages: (string | null)[] = [];
    identityApi('/api/v1/trainings', (event) => {
      languages.push(
        (event as unknown as { headers: Headers }).headers.get(
          'accept-language',
        ),
      );
      return json({ data: [] });
    });
    const { $i18n, $sanctumClient } = useNuxtApp();
    const before = $i18n.locale.value;
    onTestFinished(() => $i18n.setLocale(before));
    await $i18n.setLocale('en');

    await $sanctumClient('/api/v1/trainings', {
      headers: { 'Accept-Language': 'nl' },
    });
    await $sanctumClient('/api/v1/trainings');

    expect(languages).toEqual(['nl', 'en']);
  });
});

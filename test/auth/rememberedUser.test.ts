import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime';
import {
  useAuth,
  useCardanAuthConfig,
  useNuxtApp,
  useRuntimeConfig,
  useSanctumAuth,
  useToast,
} from '#imports';
import identityPlugin, {
  loadIdentity,
} from '../../auth/app/plugins/identity.client';
import { ORGANIZATION_ONBOARDING_SKIPPED_STORAGE as SKIPPED } from '../../auth/app/composables/useOnboarding';
import {
  REMEMBERED_USER_STORAGE as REMEMBERED,
  rememberUser,
} from '../../auth/app/utils/rememberedUser';
import { navigate, onSignIn, onSignOut, signIn, useScenario } from './fortify';
import { academy } from './scenarios';

/**
 * A session that ended while no page was open: the first answer after a page
 * load says who is there, and the tab still holds the earlier user's state.
 */

mockNuxtImport('useSanctumClient', () => () => useNuxtApp().$sanctumClient);
mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

const ada = academy.user({ uid: 'ada', id: 7 });
const grace = academy.user({
  uid: 'grace',
  name: 'Grace Hopper',
  email: 'grace@example.com',
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
const user = (data: unknown) => () => json({ data });
const failure = (status: number) => () => json({}, status);
const guest = failure(401);

/** What the API answers on who is there, one after the other */
function identities(...answers: (() => Response)[]) {
  const { baseUrl } = useRuntimeConfig().public.sanctum as { baseUrl: string };
  const url = `${baseUrl}${academy.sanctum.endpoints.user}`;
  onTestFinished(registerEndpoint(url, () => answers.shift()!()));
}

const remembered = () => sessionStorage.getItem(REMEMBERED);
const skipped = () => sessionStorage.getItem(SKIPPED);

/** A new page in a tab where this user was signed in: only `sessionStorage` is left */
function pageLoadAfter(data: Record<string, unknown>) {
  rememberUser({ data });
  sessionStorage.setItem(SKIPPED, 'org-1');
}

/** Lets an ended session's own task run too, which must not add a clean-up */
async function settle() {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve));
    await flushPromises();
  }
}

describe('A page load in a tab where someone was signed in', () => {
  useScenario(academy);

  beforeEach(() => {
    useAuth();
  });

  it.each([
    ['their `uid`', ada, { uid: 'ada' }],
    ['their `id` without one', academy.user({ id: 7 }), { id: 7 }],
    ['nothing without either', academy.user(), {}],
  ])('remembers %s, and no address or name', (_, data, kept) => {
    signIn(data);

    expect(JSON.parse(remembered()!)).toEqual(kept);
  });

  it.each([401, 419, 403])(
    'cleans up once when nobody is there now (%s), without a message or a navigation',
    async (status) => {
      pageLoadAfter(ada);
      const signedOut = onSignOut();
      identities(failure(status), guest);
      navigate.mockClear();

      await loadIdentity();
      expect(signedOut).toHaveBeenCalledOnce();
      expect(skipped()).toBeNull();
      expect(remembered()).toBeNull();

      await loadIdentity();
      await settle();
      expect(signedOut).toHaveBeenCalledOnce();
      expect(navigate).not.toHaveBeenCalled();
      expect(useToast().toasts.value).toEqual([]);
    },
  );

  it('keeps everything of a visitor who was not signed in here', async () => {
    sessionStorage.setItem(SKIPPED, 'org-1');
    const signedOut = onSignOut();
    identities(guest);

    await loadIdentity();

    expect(signedOut).not.toHaveBeenCalled();
    expect(skipped()).toBe('org-1');
  });

  it('keeps everything of the same user, a changed name included', async () => {
    pageLoadAfter(ada);
    const signedOut = onSignOut();
    identities(user({ ...ada, name: 'Ada King', email: 'king@example.com' }));

    await loadIdentity();

    expect(signedOut).not.toHaveBeenCalled();
    expect(skipped()).toBe('org-1');
    expect(useAuth().userName.value).toBe('Ada King');
  });

  it('cleans up before the app has another user, and remembers that one', async () => {
    pageLoadAfter(ada);
    const seen: unknown[] = [];
    onTestFinished(
      useNuxtApp().hook('sanctum:logout', () => {
        seen.push(useAuth().user.value);
      }),
    );
    identities(user(grace));

    await loadIdentity();

    expect(seen).toEqual([null]);
    expect(skipped()).toBeNull();
    expect(useAuth().userName.value).toBe('Grace Hopper');
    expect(JSON.parse(remembered()!)).toEqual({ uid: 'grace' });
  });

  it('waits while the API does not say who is there, until it does', async () => {
    pageLoadAfter(ada);
    const signedOut = onSignOut();
    identities(failure(500), failure(429), guest);

    await loadIdentity();
    await loadIdentity();
    expect(useAuth().isIdentityUnknown.value).toBe(true);
    expect(signedOut).not.toHaveBeenCalled();
    expect(skipped()).toBe('org-1');
    expect(remembered()).not.toBeNull();

    await loadIdentity();
    expect(signedOut).toHaveBeenCalledOnce();
    expect(skipped()).toBeNull();
  });

  it('cleans up for another user who signs in while that is still open', async () => {
    pageLoadAfter(ada);
    const order: string[] = [];
    onTestFinished(
      useNuxtApp().hook('sanctum:logout', () => void order.push('clean-up')),
    );
    onSignIn().mockImplementation(() => void order.push('sign-in'));
    identities(failure(500), user(grace));

    await loadIdentity();
    await useAuth().completeSignIn();

    expect(order).toEqual(['clean-up', 'sign-in']);
    expect(skipped()).toBeNull();
    expect(useAuth().userName.value).toBe('Grace Hopper');
  });

  it('has nothing left to do after a sign-out', async () => {
    signIn(ada);
    useSanctumAuth().user.value = null;
    await useAuth().signOut();
    expect(remembered()).toBeNull();
    await settle();
    const signedOut = onSignOut();
    identities(guest);

    await loadIdentity();

    expect(signedOut).not.toHaveBeenCalled();
  });

  it('has nothing left to do after a session that ended during use', async () => {
    signIn(ada);
    const signedOut = onSignOut();
    useSanctumAuth().user.value = null;
    await settle();
    expect(signedOut).toHaveBeenCalledOnce();
    expect(remembered()).toBeNull();
    identities(guest);

    await loadIdentity();

    expect(signedOut).toHaveBeenCalledOnce();
  });

  it.each(['not json', '"text"', '7'])(
    'takes a broken value (%s) for no reason to fail',
    async (value) => {
      sessionStorage.setItem(REMEMBERED, value);
      identities(user(grace));

      await expect(loadIdentity()).resolves.toBeUndefined();

      expect(useAuth().userName.value).toBe('Grace Hopper');
    },
  );

  it.each([
    ['a guest', guest, null],
    ['a user', user(grace), 'Grace Hopper'],
  ])('starts for %s where site data is blocked', async (_, answer, name) => {
    const original = Object.getOwnPropertyDescriptor(
      globalThis,
      'sessionStorage',
    )!;
    onTestFinished(() => {
      Object.defineProperty(globalThis, 'sessionStorage', original);
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      get() {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      },
    });
    const signedOut = onSignOut();
    identities(answer);

    await expect(loadIdentity()).resolves.toBeUndefined();

    expect(useAuth().userName.value ?? null).toBe(name);
    expect(useAuth().isIdentityUnknown.value).toBe(false);
    expect(signedOut).not.toHaveBeenCalled();
  });
});

describe('The clean-up at start-up and the plugins of the app', () => {
  useScenario(academy);

  function start() {
    const { provide } = identityPlugin(useNuxtApp()) as {
      provide: { identityReady: Promise<void> };
    };
    const ready = vi.fn();
    void provide.identityReady.then(ready);
    return ready;
  }

  it('reaches a hook of a plugin that runs after the answer', async () => {
    pageLoadAfter(ada);
    identities(guest);
    const ready = start();
    await settle();
    expect(ready).not.toHaveBeenCalled();

    const late = onSignOut();
    await useNuxtApp().hooks.callHook('app:created', useNuxtApp().vueApp);
    await settle();

    expect(late).toHaveBeenCalledOnce();
    expect(ready).toHaveBeenCalledOnce();
  });

  it('does not wait for them when there is nothing to clean up', async () => {
    identities(guest);
    const ready = start();
    await settle();

    expect(ready).toHaveBeenCalledOnce();
  });

  it('goes on after `identityTimeout` when a plugin waits for `$identityReady` itself', async () => {
    const settings = useCardanAuthConfig();
    settings.identityTimeout = 200;
    onTestFinished(() => void (settings.identityTimeout = 10_000));
    pageLoadAfter(ada);
    const signedOut = onSignOut();
    identities(guest);
    const ready = start();

    await vi.waitFor(() => expect(ready).toHaveBeenCalledOnce());
    expect(signedOut).toHaveBeenCalledOnce();
  });
});

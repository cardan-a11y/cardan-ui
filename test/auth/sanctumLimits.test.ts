import { afterEach, describe, it, expect, onTestFinished, vi } from 'vitest';
import { mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime';
import {
  useAuth,
  useNuxtApp,
  useRuntimeConfig,
  useSanctumAuth,
} from '#imports';
import { useScenario } from './fortify';
import { academy } from './scenarios';

/**
 * What nuxt-auth-sanctum itself does, on its real client, where the layer
 * works around a request that takes no time limit: a failure here says that a
 * workaround can go, or no longer does what the module does.
 */

mockNuxtImport('useSanctumClient', () => () => useNuxtApp().$sanctumClient);

const url = (path: string) =>
  `${(useRuntimeConfig().public.sanctum as { baseUrl: string }).baseUrl}${path}`;

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; path=/; max-age=0';
});

describe('refreshIdentity(), which completeSignIn() repeats with a time limit', () => {
  useScenario(academy);

  /** What `action` leaves behind: its requests, the user, the module's state and its hooks */
  async function traceOf(action: () => Promise<unknown>) {
    const nuxtApp = useNuxtApp();
    useSanctumAuth().user.value = null;
    // A sign-out, not an ended session
    await nuxtApp.callHook('sanctum:logout');

    const requests: string[] = [];
    const remove = registerEndpoint(url(academy.sanctum.endpoints.user), () => {
      requests.push('user');
      return { data: { email: 'ada@example.com' } };
    });
    const callHook = vi.spyOn(nuxtApp, 'callHook');

    try {
      await action();
      return {
        requests,
        hooks: callHook.mock.calls
          .map(([name]) => String(name))
          .filter((name) => name !== 'sanctum:login'),
        state: Object.fromEntries(
          Object.entries(nuxtApp.payload.state)
            .filter(([key]) => key.includes('sanctum'))
            .map(([key, value]) => [key, JSON.stringify(value)]),
        ),
      };
    } finally {
      callHook.mockRestore();
      remove();
    }
  }

  it('still takes no fetch options', () => {
    expect(useSanctumAuth().refreshIdentity).toHaveLength(0);
  });

  it('does nothing that completeSignIn() leaves out', async () => {
    const module = await traceOf(() => useSanctumAuth().refreshIdentity());
    const layer = await traceOf(() => useAuth().completeSignIn());

    expect(module.requests).toEqual(['user']);
    expect(module.hooks).toContain('sanctum:refresh');
    expect(layer).toEqual(module);
  });
});

describe('the CSRF request ahead of a write, which useSignInClient() races', () => {
  useScenario(academy);

  it('still gets no signal', async () => {
    document.cookie = 'XSRF-TOKEN=; path=/; max-age=0';
    onTestFinished(
      registerEndpoint(url('/api/login'), {
        method: 'POST',
        handler: () => ({ two_factor: false }),
      }),
    );
    const plainFetch = vi
      .spyOn(globalThis, '$fetch')
      .mockResolvedValue(undefined);
    onTestFinished(() => plainFetch.mockRestore());

    await useNuxtApp().$sanctumClient('/api/login', {
      method: 'POST',
      signal: new AbortController().signal,
    });

    expect(plainFetch).toHaveBeenCalledOnce();
    const [path, options] = plainFetch.mock.calls[0]!;
    expect(path).toBe('/sanctum/csrf-cookie');
    expect(options?.signal).toBeUndefined();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { useSanctumClient, useSanctumUser } from '#imports';
import { api, client, requests, resetApi } from './api';
import { expectConsole, installConsoleGuard, resetConsole } from './console';
import { fetchError } from './fetch';
import { loadIdentity } from './identity';

/**
 * What fails a vitest test by itself: a request no route answers (the API
 * fake) and a console message nobody named. The Playwright API fake has its
 * own spec, test/browser/api.spec.ts.
 */

// This file has no mockNuxtImport line of its own: test/api-setup.ts mocks
// the client for every test
describe('the vitest API fake', () => {
  it("is the app's Sanctum client, answering the routes a test names", async () => {
    api({ 'GET /api/things': ({ query }) => ({ data: [query] }) });

    expect(useSanctumClient()).toBe(client);
    await expect(
      useSanctumClient()('/api/things/', { query: { page: 2 } }),
    ).resolves.toEqual({ data: [{ page: 2 }] });
    expect(requests('GET /api/things')).toEqual([{ query: { page: 2 } }]);
    expect(requests()).toEqual(['GET /api/things']);
  });

  it('refuses a request to any other route and keeps it for the check after the test', async () => {
    api({});

    await expect(
      useSanctumClient()('/api/other', { method: 'post' }),
    ).rejects.toThrow('No route for POST /api/other');

    // What test/api-setup.ts finds after the test, and fails it on; taken
    // here so this test passes
    expect(resetApi()).toEqual(['POST /api/other']);
  });

  // Fails in test/api-setup.ts's afterEach, before `fails` applies; no
  // assertion of its own, which would count as the expected failure too
  it.fails('fails a test that leaves a request unanswered', async () => {
    api({});
    await useSanctumClient()('/api/other').catch(() => {});
  });

  it("answers the auth layer's identity request as a guest", async () => {
    await expect(useSanctumClient().raw('/api/user')).resolves.toMatchObject({
      ok: false,
      status: 401,
    });
  });

  it('answers the same routes through `client.raw`, as a response', async () => {
    api({
      'GET /api/user': () => ({ data: { id: 1 } }),
      'GET /api/invitations/7': () => {
        throw fetchError(410, { message: 'Expired' });
      },
    });
    const { raw } = useSanctumClient();

    await expect(raw('/api/user')).resolves.toEqual({
      ok: true,
      status: 200,
      _data: { data: { id: 1 } },
    });
    await expect(
      raw('/api/invitations/7', { ignoreResponseError: true }),
    ).resolves.toEqual({
      ok: false,
      status: 410,
      _data: { message: 'Expired' },
    });
    await expect(raw('/api/invitations/7')).rejects.toMatchObject({
      status: 410,
    });
    expect(requests()).toEqual([
      'GET /api/user',
      'GET /api/invitations/7',
      'GET /api/invitations/7',
    ]);
  });

  it('refuses `client.raw` to any other address than the identity request', async () => {
    await expect(
      useSanctumClient().raw('/api/invitations/7', {
        ignoreResponseError: true,
      }),
    ).rejects.toThrow('No route for GET /api/invitations/7');

    expect(resetApi()).toEqual(['GET /api/invitations/7']);
  });

  it('refuses a route key no request can match', () => {
    for (const key of ['get /api/user', 'GET /api/user/', 'GET', 'GET  /api']) {
      expect(() => api({ [key]: () => ({}) }), key).toThrow(
        `Route "${key}" never matches`,
      );
    }
  });

  it('takes the address as the app passes it, a query included', async () => {
    api({
      'GET /': () => 'home',
      'GET /api/audits?page=2': () => 'page 2',
    });

    await expect(useSanctumClient()('/')).resolves.toBe('home');
    await expect(useSanctumClient()('/api/audits?page=2')).resolves.toBe(
      'page 2',
    );
  });

  it("loads the identity through `client.raw`, as the auth layer's plugin does", async () => {
    const user = useSanctumUser();
    user.value = null;
    api({ 'GET /api/user': () => ({ data: { id: 1 } }) });

    try {
      await loadIdentity();

      expect(user.value).toEqual({ data: { id: 1 } });
      expect(requests()).toEqual(['GET /api/user']);
    } finally {
      user.value = null;
    }
  });
});

// test/console-setup.ts guards every test of the layer
describe('the vitest console guard', () => {
  // Fails in test/console-setup.ts's afterEach, before `fails` applies
  it.fails('fails a test that writes to console.error', () => {
    console.error('Something broke');
  });

  it.fails('fails a test that warns', () => {
    console.warn('Something is off');
  });

  it.fails('fails a test in which Vue warns', async () => {
    const NeedsLabel = defineComponent({
      props: { label: { type: String, required: true } },
      render: () => null,
    });
    await mountSuspended(NeedsLabel);
  });

  it('lets a test name the message it expects, and keeps it off the output', () => {
    expectConsole('warn', /has create-option and server-search/);
    console.warn('[ComboBox] "Topping" has create-option and server-search');
  });

  it.fails('fails a test whose expected message never came', () => {
    expectConsole('error', /Something broke/);
  });

  it.fails('fails on a named message that came more often than said', () => {
    expectConsole('warn', /Something is off/, 1);
    console.warn('Something is off');
    console.warn('Something is off');
  });

  it.fails('fails on a message other than the one named', () => {
    expectConsole('warn', /Something is off/);
    console.warn('Something else');
  });

  it("leaves a method the test spied on itself to the test's own assertions", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    console.warn('Something is off');
    expect(warn).toHaveBeenCalledOnce();
  });

  it('refuses expectConsole() where no guard is installed', () => {
    expect(resetConsole()).toEqual([]);
    expect(() => expectConsole('warn', /x/)).toThrow('needs the console guard');
    // For test/console-setup.ts's afterEach
    installConsoleGuard();
  });
});

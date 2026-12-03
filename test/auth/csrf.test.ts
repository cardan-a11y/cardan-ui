import { beforeEach, describe, it, expect, onTestFinished, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import {
  mockNuxtImport,
  mountSuspended,
  registerEndpoint,
} from '@nuxt/test-utils/runtime';
import { MfaSetup, ProfileForm } from '#components';
import {
  useAuth,
  useNuxtApp,
  useRuntimeConfig,
  useSanctumAuth,
} from '#imports';
import csrfMismatch from '../fixtures/api-errors/academy-csrf-mismatch.json';
import fortifyCsrfMismatch from '../fixtures/api-errors/academy-fortify-csrf-mismatch.json';
import {
  QR_CODE,
  RECOVERY_CODES,
  buttonNamed,
  signIn,
  useScenario,
  type ErrorFixture,
} from './fortify';
import { academy } from './scenarios';

// The real Sanctum client: the token it sends, and its 419, are what this is about
mockNuxtImport('useSanctumClient', () => () => useNuxtApp().$sanctumClient);

type Answer = (request: { headers: Headers }) => unknown;

/** The API's answer on a route (`'POST /api/login'`), for this test; counts its requests */
function answers(
  route: `${'GET' | 'POST' | 'PUT'} ${string}`,
  answer: Answer = () => null,
) {
  const { baseUrl } = useRuntimeConfig().public.sanctum as { baseUrl: string };
  const [method, path] = route.split(' ') as ['GET' | 'POST' | 'PUT', string];
  const handler = vi.fn(answer);
  onTestFinished(registerEndpoint(`${baseUrl}${path}`, { method, handler }));
  return handler;
}

const refusal = ({ status, headers, body }: ErrorFixture) =>
  new Response(JSON.stringify(body), { status, headers });

const CSRF = 'GET /sanctum/csrf-cookie';

/** What the browser does with the endpoint's `Set-Cookie`: Laravel's value is URL-encoded */
function csrfCookie(value: string) {
  document.cookie = `XSRF-TOKEN=${encodeURIComponent(value)}; path=/`;
}

const sentToken = (handler: ReturnType<typeof answers>) =>
  handler.mock.calls.map(([request]) => request.headers.get('x-xsrf-token'));

const alerts = () =>
  [...document.querySelectorAll('[role="alert"]')].filter((alert) =>
    alert.textContent?.trim(),
  );

beforeEach(() => {
  document.cookie = 'XSRF-TOKEN=; path=/; max-age=0';
});

describe('The CSRF token on the real client (Academy)', () => {
  useScenario(academy);

  const credentials = { email: 'ada@example.com', password: 'secret' };

  it('asks for the cookie before a first write, and sends its value, decoded, as X-XSRF-TOKEN', async () => {
    const order: string[] = [];
    const csrf = answers(CSRF, () => {
      order.push('csrf');
      csrfCookie('first=token');
      return null;
    });
    const login = answers('POST /api/login', () => {
      order.push('login');
      return { two_factor: false };
    });

    await useAuth().loginWithoutRedirect(credentials);

    expect(order).toEqual(['csrf', 'login']);
    expect(csrf).toHaveBeenCalledOnce();
    expect(sentToken(login)).toEqual(['first=token']);
  });

  it('sends the cookie it has on every write, without asking again', async () => {
    csrfCookie('kept-token');
    const csrf = answers(CSRF);
    const login = answers('POST /api/login', () => ({ two_factor: false }));

    await useAuth().loginWithoutRedirect(credentials);
    await useAuth().loginWithoutRedirect(credentials);

    expect(csrf).not.toHaveBeenCalled();
    expect(sentToken(login)).toEqual(['kept-token', 'kept-token']);
  });

  it('sends no token on a read, with the cookie or without, and asks for none', async () => {
    const csrf = answers(CSRF);
    const read = answers('GET /api/v1/session', () => ({ data: {} }));

    await useAuth().client('/api/v1/session');
    csrfCookie('kept-token');
    await useAuth().client('/api/v1/session');

    expect(csrf).not.toHaveBeenCalled();
    expect(sentToken(read)).toEqual([null, null]);
  });
});

// Pinned as it is: a retry or a renewed cookie changes these on purpose
describe('A 419 on a save, on the real client (Academy)', () => {
  useScenario(academy);

  beforeEach(() => csrfCookie('stale-token'));

  it("shows the API's message below the profile form, in its language, and leaves the rest alone", async () => {
    const user = academy.user({
      first_name: 'Ada',
      last_name: 'Lovelace',
      preferred_locale: 'en',
    });
    signIn(user);
    const csrf = answers(CSRF);
    const saved = answers('PUT /api/v1/profile', () => refusal(csrfMismatch));
    const wrapper = await mountSuspended(ProfileForm, {
      attachTo: document.body,
    });
    await flushPromises();

    await wrapper.get('[name="first_name"]').setValue('Augusta');
    await buttonNamed(wrapper, 'Save changes').trigger('click');
    await flushPromises();

    const [alert, ...others] = alerts();
    expect(others).toEqual([]);
    expect(alert!.textContent?.trim()).toBe(
      'Je sessie is verlopen. Vernieuw de pagina en probeer het opnieuw.',
    );
    expect(alert!.querySelector('[lang]')?.getAttribute('lang')).toBe('nl');
    expect(saved).toHaveBeenCalledOnce();
    expect(csrf).not.toHaveBeenCalled();
    expect(useSanctumAuth().user.value).toEqual({ data: user });
    expect(
      wrapper.get<HTMLInputElement>('[name="first_name"]').element.value,
    ).toBe('Augusta');
  });

  it("shows the API's message at the MFA code, and stays on that step", async () => {
    signIn(academy.user({ mfa_enabled: false }));
    const csrf = answers(CSRF);
    answers('GET /api/user/confirmed-password-status', () => ({
      confirmed: true,
    }));
    answers('POST /api/user/two-factor-authentication', () => ({}));
    answers('GET /api/user/two-factor-qr-code', () => QR_CODE);
    answers('GET /api/user/two-factor-recovery-codes', () => RECOVERY_CODES);
    const confirmed = answers(
      'POST /api/user/confirmed-two-factor-authentication',
      () => refusal(fortifyCsrfMismatch),
    );
    const wrapper = await mountSuspended(MfaSetup, {
      attachTo: document.body,
    });

    await buttonNamed(wrapper, 'Enable MFA').trigger('click');
    // Several requests in a row: more than one round of promises
    const next = await vi.waitFor(() => buttonNamed(wrapper, 'Continue'));
    await next.trigger('click');
    await flushPromises();
    await wrapper.get('input[name="code"]').setValue('123456');
    await buttonNamed(wrapper, 'Confirm').trigger('click');

    await vi.waitFor(() =>
      expect(alerts().map((alert) => alert.textContent?.trim())).toEqual([
        'Your session has expired. Refresh the page and try again.',
      ]),
    );
    expect(confirmed).toHaveBeenCalledOnce();
    expect(csrf).not.toHaveBeenCalled();
    expect(wrapper.get('h2').text()).toBe('Set up authentication app');
    expect(wrapper.find('input[name="code"]').exists()).toBe(true);
  });
});

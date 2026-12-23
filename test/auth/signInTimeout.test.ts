import type { Component } from 'vue';
import { beforeEach, describe, it, expect, onTestFinished, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import {
  mockNuxtImport,
  mountSuspended,
  registerEndpoint,
} from '@nuxt/test-utils/runtime';
import {
  LoginForm,
  MfaChallenge,
  PasswordForgotForm,
  PasswordResetForm,
  PasswordUpdateForm,
} from '#components';
import {
  useAuth,
  useCardanAuthConfig,
  useNuxtApp,
  usePasswordConfirmation,
  useRuntimeConfig,
} from '#imports';
import {
  client as fakeClient,
  fakeTimeoutSignal,
  fortify,
  navigate,
  pending,
  requests,
  useScenario,
  type Routes,
} from './fortify';
import { academy, allAccess } from './scenarios';

mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

const sanctumClient = vi.hoisted(() => ({ real: false }));
mockNuxtImport(
  'useSanctumClient',
  () => () => (sanctumClient.real ? useNuxtApp().$sanctumClient : fakeClient),
);

const GENERAL_ERROR = 'Something went wrong. Please try again later.';
const NEW_PASSWORD = 'correct horse battery';

const noAnswer = () => pending().handler;

const { endpoints } = academy.cardanAuth;
const policy: Routes = {
  [`GET ${endpoints.passwordPolicy}`]: () => ({
    data: { min_length: 14, max_length: 128 },
  }),
};

type Form = {
  component: Component;
  route: string;
  request: string;
  fields: Record<string, string>;
};

/** Mounts a form, fills it in and submits it, on timers the test moves */
async function submitted({ component, route, fields }: Omit<Form, 'request'>) {
  const wrapper = await mountSuspended(component, {
    route,
    attachTo: document.body,
  });
  await flushPromises();
  for (const [name, value] of Object.entries(fields)) {
    await wrapper.get(`input[name="${name}"]`).setValue(value);
  }

  fakeTimeoutSignal();
  const submit = async () => {
    await wrapper.get('form').trigger('submit');
    await flushPromises();
  };
  await submit();

  return {
    submit,
    alert: () => wrapper.get('[role="alert"]').text(),
    isBusy: () =>
      wrapper.get('button[type="submit"]').attributes('aria-busy') === 'true',
  };
}

describe('a request that never answers (Academy)', () => {
  useScenario(academy);

  const forms: [string, Form][] = [
    [
      'the sign-in',
      {
        component: LoginForm,
        route: '/login',
        request: 'POST /api/login',
        fields: { email: 'ada@example.com', password: 'secret' },
      },
    ],
    [
      'the challenge',
      {
        component: MfaChallenge,
        route: '/two-factor-authentication',
        request: `POST ${endpoints.twoFactorChallenge}`,
        fields: { code: '123456' },
      },
    ],
    [
      'the reset link',
      {
        component: PasswordForgotForm,
        route: '/forgot-password',
        request: `POST ${endpoints.forgotPassword}`,
        fields: { email: 'ada@example.com' },
      },
    ],
    [
      'the password reset',
      {
        component: PasswordResetForm,
        route: '/reset-password/abc?email=ada%40example.com',
        request: `POST ${endpoints.resetPassword}`,
        fields: {
          password: NEW_PASSWORD,
          password_confirmation: NEW_PASSWORD,
        },
      },
    ],
    [
      'the password change',
      {
        component: PasswordUpdateForm,
        route: '/',
        request: `PATCH ${endpoints.updatePassword}`,
        fields: {
          current_password: 'secret',
          password: NEW_PASSWORD,
          password_confirmation: NEW_PASSWORD,
        },
      },
    ],
  ];

  it.each(forms)(
    '%s: an error after 30 seconds, and the form can be sent again',
    async (_, { request, ...form }) => {
      fortify({ ...policy, [request]: noAnswer() });
      const { submit, alert, isBusy } = await submitted(form);

      await vi.advanceTimersByTimeAsync(29_999);
      expect(isBusy()).toBe(true);
      expect(alert()).toBe('');

      await vi.advanceTimersByTimeAsync(1);
      expect(isBusy()).toBe(false);
      expect(alert()).toContain(GENERAL_ERROR);

      await submit();
      expect(isBusy()).toBe(true);
      expect(requests(request)).toHaveLength(2);
    },
  );

  it('the password confirmation: an error after 30 seconds', async () => {
    fortify({ [`POST ${endpoints.confirmPassword}`]: noAnswer() });
    const { confirmPassword, passwordConfirmationError } =
      usePasswordConfirmation();
    fakeTimeoutSignal();

    const confirmed = confirmPassword('secret');
    await vi.advanceTimersByTimeAsync(30_000);

    expect(await confirmed).toBe(false);
    expect(passwordConfirmationError.value).toEqual({});
  });

  it('the user after an accepted sign-in: an error after 10 seconds', async () => {
    fortify({
      'POST /api/login': () => ({ two_factor: false }),
      [`GET ${academy.sanctum.endpoints.user}`]: noAnswer(),
    });
    // The fake answers no signal, the real client does
    fakeClient.mockImplementation(
      abortable(fakeClient.getMockImplementation()!),
    );
    const { alert, isBusy } = await submitted({
      component: LoginForm,
      route: '/login',
      fields: { email: 'ada@example.com', password: 'secret' },
    });
    expect(isBusy()).toBe(true);

    await vi.advanceTimersByTimeAsync(10_000);

    expect(isBusy()).toBe(false);
    expect(alert()).toContain(GENERAL_ERROR);
  });
});

type Send = (url: string, options?: { signal?: AbortSignal }) => unknown;

/** A client that gives up when its signal does, as ofetch */
const abortable =
  (send: Send): Send =>
  (url, options) =>
    Promise.race([
      send(url, options),
      new Promise((_, reject) =>
        options?.signal?.addEventListener('abort', () =>
          reject(options.signal!.reason),
        ),
      ),
    ]);

describe('the first step of a sign-in in steps (All-Access)', () => {
  useScenario(allAccess);

  it('shows the address and an error when its state does not load within `cardanAuth.signInTimeout`', async () => {
    fortify({
      'GET /sanctum/csrf-cookie': () => null,
      'GET /api/v1/auth/login/state': noAnswer(),
    });
    const settings = useCardanAuthConfig();
    settings.signInTimeout = 50;
    onTestFinished(() => void (settings.signInTimeout = 30_000));

    const wrapper = await mountSuspended(LoginForm, { route: '/login' });
    expect(wrapper.find('input[name="email"]').exists()).toBe(false);

    await vi.waitFor(() =>
      expect(wrapper.find('input[name="email"]').exists()).toBe(true),
    );
    expect(wrapper.get('[role="alert"]').text()).toContain(GENERAL_ERROR);
  });
});

describe('the CSRF cookie nuxt-auth-sanctum asks for first', () => {
  useScenario(academy);

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=; path=/; max-age=0';
    sanctumClient.real = true;
    return () => (sanctumClient.real = false);
  });

  it('counts in the 30 seconds', async () => {
    const { baseUrl } = useRuntimeConfig().public.sanctum as {
      baseUrl: string;
    };
    onTestFinished(
      registerEndpoint(
        `${baseUrl}/sanctum/csrf-cookie`,
        () => new Promise<never>(() => {}),
      ),
    );
    fakeTimeoutSignal();

    const signIn = useAuth()
      .loginWithoutRedirect({ email: 'ada@example.com', password: 'secret' })
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(30_000);

    expect(await signIn).toMatchObject({ name: 'TimeoutError' });
  });
});

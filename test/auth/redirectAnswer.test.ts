import type { Component } from 'vue';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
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
} from '#components';
import {
  useNuxtApp,
  useRuntimeConfig,
  useSignInClient,
  useToast,
} from '#imports';
import { isRedirectAnswer } from '../../auth/app/utils/auth';
import {
  client as fakeClient,
  fortify,
  navigate,
  redirectAnswer,
  requests,
  useScenario,
  type Routes,
} from './fortify';
import { academy, allAccess } from './scenarios';

/**
 * Laravel's `guest` middleware answers a signed-in session with a redirect,
 * which is no success: nothing was done.
 */

mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

let realClient = false;
mockNuxtImport(
  'useSanctumClient',
  () => () => (realClient ? useNuxtApp().$sanctumClient : fakeClient),
);

const GENERAL_ERROR = 'Something went wrong. Please try again later.';
const { endpoints } = academy.cardanAuth;

async function submit(
  component: Component,
  route: string,
  fields: Record<string, string>,
) {
  const wrapper = await mountSuspended(component, {
    route,
    attachTo: document.body,
  });
  await flushPromises();
  for (const [name, value] of Object.entries(fields)) {
    await wrapper.get(`input[name="${name}"]`).setValue(value);
  }
  await wrapper.get('form').trigger('submit');
  await flushPromises();
  return wrapper;
}

describe('a form whose request is answered with a redirect', () => {
  useScenario(academy);

  const newPassword = 'correct horse battery';
  const forms: [string, Component, string, string, Record<string, string>][] = [
    [
      'the sign-in',
      LoginForm,
      '/login',
      'POST /api/login',
      { email: 'ada@example.com', password: 'secret' },
    ],
    [
      'the challenge',
      MfaChallenge,
      '/two-factor-authentication',
      `POST ${endpoints.twoFactorChallenge}`,
      { code: '123456' },
    ],
    [
      'the reset link',
      PasswordForgotForm,
      '/forgot-password',
      `POST ${endpoints.forgotPassword}`,
      { email: 'ada@example.com' },
    ],
    [
      'the password reset',
      PasswordResetForm,
      '/reset-password/abc?email=ada%40example.com',
      `POST ${endpoints.resetPassword}`,
      { password: newPassword, password_confirmation: newPassword },
    ],
  ];

  it.each(forms)(
    '%s: the general error, no success and no navigation',
    async (_, component, route, request, fields) => {
      const policy: Routes = {
        [`GET ${endpoints.passwordPolicy}`]: () => ({
          data: { min_length: 14, max_length: 128 },
        }),
      };
      fortify(policy);
      redirectAnswer(request);

      const wrapper = await submit(component, route, fields);

      expect(requests(request)).toHaveLength(1);
      expect(wrapper.get('[role="alert"]').text()).toContain(GENERAL_ERROR);
      expect(wrapper.text()).not.toContain('We have emailed');
      expect(useToast().toasts.value).toEqual([]);
      expect(navigate).not.toHaveBeenCalled();
      if (component === PasswordResetForm) {
        expect(requests('POST /api/login')).toEqual([]);
      }
    },
  );
});

describe('the sign-in in steps (All-Access)', () => {
  useScenario(allAccess);

  it('shows the general error and stays on the step', async () => {
    fortify({
      'GET /sanctum/csrf-cookie': () => null,
      'GET /api/v1/auth/login/state': () => ({
        data: { step: 'email', email: null, sent_to: null },
      }),
    });
    redirectAnswer('POST /api/v1/auth/login/email');

    const wrapper = await submit(LoginForm, '/login', {
      email: 'ada@example.com',
    });

    expect(wrapper.get('[role="alert"]').text()).toContain(GENERAL_ERROR);
    expect(wrapper.find('input[name="email"]').exists()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('send() of useSignInClient(), with the real Sanctum client', () => {
  useScenario(academy);

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/';
    realClient = true;
    return () => (realClient = false);
  });

  function answer(respond: () => Response) {
    const { baseUrl } = useRuntimeConfig().public.sanctum as {
      baseUrl: string;
    };
    onTestFinished(
      registerEndpoint(`${baseUrl}/api/login`, {
        method: 'POST',
        handler: respond,
      }),
    );
    return useSignInClient()('/api/login', { method: 'POST' });
  }

  it('rejects a redirect, told apart from a refusal', async () => {
    const error = await answer(
      () => new Response(null, { status: 302, headers: { location: '/' } }),
    ).catch((e: unknown) => e);
    expect(isRedirectAnswer(error)).toBe(true);
  });

  it('passes on a refusal as the client throws it', async () => {
    const error = await answer(
      () => new Response('{"message":"No"}', { status: 422 }),
    ).catch((e: unknown) => e);
    expect(isRedirectAnswer(error)).toBe(false);
    expect(error).toMatchObject({ status: 422 });
  });

  it('resolves with an empty answer (204)', async () => {
    await expect(
      answer(() => new Response(null, { status: 204 })),
    ).resolves.toBeFalsy();
  });
});

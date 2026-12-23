import { describe, it, expect } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { MfaChallenge } from '#components';
import {
  useAuth,
  useLoginEmail,
  useMfa,
  useNuxtApp,
  useMfaSetupReminder,
  useToast,
} from '#imports';
import { accessibleName, expectFocused, expectNoViolations } from '../a11y';
import {
  fortify,
  navigate,
  onSignIn,
  refuse,
  refuseWith,
  requests,
  useScenario,
} from './fortify';
import academyExpired from '../fixtures/api-errors/academy-mfa-challenge-expired.json';
import allAccessExpired from '../fixtures/api-errors/all-access-mfa-challenge-expired.json';
import { scenarios } from './scenarios';

mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

const challenge = 'POST /api/two-factor-challenge';

/** The challenge page, reached from the login page with a `?redirect=` */
async function mountChallenge(redirect = '%2Fcourses%2F1') {
  const wrapper = await mountSuspended(MfaChallenge, {
    props: { card: false },
    route: `/two-factor-authentication?redirect=${redirect}`,
    attachTo: document.body,
  });

  const button = (name: string) => {
    const found = wrapper
      .findAll('button')
      .find((button) => accessibleName(button) === name);
    if (!found) throw new Error(`No button named ${name}`);
    return found;
  };

  return { wrapper, button, submit: () => button('Sign in') };
}

describe.each(scenarios)('MfaChallenge ($name)', (scenario) => {
  useScenario(scenario);

  const identity = `GET ${scenario.sanctum.endpoints.user}` as const;

  it('starts in a code field made for one-time codes', async () => {
    const { wrapper } = await mountChallenge();

    const code = wrapper.get('input[name="code"]');
    expectFocused(code);
    expect(accessibleName(code)).toMatch(/^Confirmation code/);
    expect(code.attributes('autocomplete')).toBe('one-time-code');
    expect(code.attributes('inputmode')).toBe('numeric');
    await expectNoViolations();
  });

  it('starts without the code and error of a challenge abandoned earlier', async () => {
    const { mfaCredentials, mfaError } = useMfa();
    mfaCredentials.value = { code: '123456', recovery_code: '' };
    mfaError.value = { message: 'The provided code was invalid.' };

    const { wrapper } = await mountChallenge();

    expect(
      (wrapper.get('input[name="code"]').element as HTMLInputElement).value,
    ).toBe('');
    expect(wrapper.text()).not.toContain('The provided code was invalid.');
  });

  it('keeps Sign in disabled until six digits are entered', async () => {
    // An owner's decision: Enter in the field submits nothing before that
    const { wrapper, submit } = await mountChallenge();
    const code = wrapper.get('input[name="code"]');

    expect(submit().attributes('disabled')).toBeDefined();
    await code.setValue('12345');
    expect(submit().attributes('disabled')).toBeDefined();
    await code.setValue('123456');
    expect(submit().attributes('disabled')).toBeUndefined();
  });

  it('moves focus to the recovery code field and back', async () => {
    const { wrapper, button } = await mountChallenge();

    await button('Use a recovery code').trigger('click');
    await flushPromises();

    const recovery = wrapper.get('input[name="recovery_code"]');
    expectFocused(recovery);
    expect(accessibleName(recovery)).toMatch(/^Recovery code/);
    expect(recovery.attributes('autocomplete')).toBe('off');
    expect(wrapper.text()).toContain('Enter one of your recovery codes');
    await expectNoViolations();

    await button('Use a verification code').trigger('click');
    await flushPromises();

    expectFocused(wrapper.get('input[name="code"]'));
  });

  it('posts the code, completes the sign-in without a setup detour and goes where it was headed', async () => {
    const userWithoutMfaFlag = scenario.user(
      scenario.mfaFlags ? { mfa_enabled: false } : {},
    );
    fortify({
      [challenge]: () => ({}),
      [identity]: () => ({ data: userWithoutMfaFlag }),
    });
    const signedIn = onSignIn();
    useLoginEmail().value = 'ada@example.com';
    const { wrapper, submit } = await mountChallenge();

    await wrapper.get('input[name="code"]').setValue('123456');
    await submit().trigger('click');
    await flushPromises();

    expect(requests(challenge)).toEqual([
      { code: '123456', recovery_code: '' },
    ]);
    expect(requests(identity)).toHaveLength(1);
    expect(signedIn).toHaveBeenCalledOnce();
    expect(signedIn.mock.invocationCallOrder[0]).toBeLessThan(
      navigate.mock.invocationCallOrder[0]!,
    );
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/courses/1');
    expect(useMfaSetupReminder().isReminderPending.value).toBe(false);
    await useNuxtApp().callHook('page:finish');
    expect(useLoginEmail().value).toBe('');
    expect(useMfa().mfaCredentials.value).toEqual({
      code: '',
      recovery_code: '',
    });
  });

  it('posts a recovery code instead', async () => {
    fortify({
      [challenge]: () => ({}),
      [identity]: () => ({ data: scenario.user() }),
    });
    const { wrapper, button, submit } = await mountChallenge();

    await button('Use a recovery code').trigger('click');
    await flushPromises();
    await wrapper.get('input[name="recovery_code"]').setValue('abcde-fghij');
    await submit().trigger('click');
    await flushPromises();

    expect(requests(challenge)).toEqual([
      { code: '', recovery_code: 'abcde-fghij' },
    ]);
  });

  it('goes to the unreachable page, on the way to where it was headed, when the API does not say who signed in', async () => {
    fortify({ [challenge]: () => ({}), [identity]: refuse(500) });
    const signedIn = onSignIn();
    const { wrapper, submit } = await mountChallenge();

    await wrapper.get('input[name="code"]').setValue('123456');
    await submit().trigger('click');
    await flushPromises();

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      '/unreachable?redirect=%2Fcourses%2F1',
    );
    expect(useAuth().isIdentityUnknown.value).toBe(true);
    expect(signedIn).not.toHaveBeenCalled();
    expect(wrapper.get('[role="alert"]').text()).toBe('');
  });

  it('continues when the code was accepted but the identity is refused', async () => {
    fortify({ [challenge]: () => ({}), [identity]: refuse(403) });
    const signedIn = onSignIn();
    const { wrapper, submit } = await mountChallenge();

    await wrapper.get('input[name="code"]').setValue('123456');
    await submit().trigger('click');
    await flushPromises();

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/courses/1');
    expect(signedIn).not.toHaveBeenCalled();
    expect(wrapper.get('[role="alert"]').text()).toBe('');
  });

  it('falls back to onLogin for a redirect to another site', async () => {
    fortify({
      [challenge]: () => ({}),
      [identity]: () => ({ data: scenario.user() }),
    });
    const { wrapper, submit } = await mountChallenge('https%3A%2F%2Fevil.com');

    await wrapper.get('input[name="code"]').setValue('123456');
    await submit().trigger('click');
    await flushPromises();

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      scenario.sanctum.redirect.onLogin,
    );
  });

  it.each([
    ['the Academy', academyExpired],
    ['All-Access', allAccessExpired],
  ])(
    'sends an expired challenge of %s back to the login page, not as a wrong code',
    async (_, fixture) => {
      fortify({ [challenge]: refuseWith(fixture) });
      const { wrapper, submit } = await mountChallenge();

      await wrapper.get('input[name="code"]').setValue('123456');
      await submit().trigger('click');
      await flushPromises();

      expect(navigate).toHaveBeenCalledExactlyOnceWith({
        path: '/login',
        query: { redirect: '/courses/1' },
      });
      expect(wrapper.get('[role="alert"]').text()).toBe('');
      expect(useToast().toasts.value.map((toast) => toast.label)).toEqual([
        'Your session has expired. Sign in again to continue.',
      ]);
    },
  );

  it('shows a refused code in the alert and keeps focus', async () => {
    const message = 'The provided two factor authentication code was invalid.';
    fortify({
      [challenge]: refuseWith(scenario.fortifyRouteError('code', message)),
    });
    const { wrapper, submit } = await mountChallenge();
    const code = wrapper.get('input[name="code"]');

    await code.setValue('000000');
    await submit().trigger('click');
    await flushPromises();

    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toBe(message);
    expect(alert.get('[lang]').attributes('lang')).toBe(scenario.errorLanguage);
    // An owner's decision: the server's error is in the alert, not on the field
    expect(code.attributes('aria-invalid')).toBeUndefined();
    expectFocused(code);
    expect(navigate).not.toHaveBeenCalled();
    expect(submit().attributes('aria-busy')).toBeUndefined();
  });

  it('sends an expired sign-in back to the login page, with the redirect and a word why', async () => {
    fortify({ [challenge]: refuse(401, { message: 'Unauthenticated.' }) });
    const { wrapper, submit } = await mountChallenge();

    await wrapper.get('input[name="code"]').setValue('123456');
    await submit().trigger('click');
    await flushPromises();

    expect(navigate).toHaveBeenCalledExactlyOnceWith({
      path: '/login',
      query: { redirect: '/courses/1' },
    });
    expect(useToast().toasts.value.map((toast) => toast.label)).toEqual([
      'Your session has expired. Sign in again to continue.',
    ]);
  });
});

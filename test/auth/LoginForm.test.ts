import { describe, it, expect, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { LoginForm } from '#components';
import {
  useAuth,
  useLoginEmail,
  useMfaSetupReminder,
  useNuxtApp,
} from '#imports';
import {
  accessibleName,
  description,
  expectFocused,
  expectNoViolations,
} from '../a11y';
import { fetchError } from '../fetch';
import {
  client,
  fortify,
  navigate,
  onSignIn,
  pending,
  refuse,
  refuseWith,
  requests,
  useScenario,
} from './fortify';
import { scenarios } from './scenarios';

mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

async function mountForm(
  props: Record<string, unknown> = {},
  route = '/login',
) {
  const wrapper = await mountSuspended(LoginForm, {
    props: { autofocus: false, ...props },
    route,
    attachTo: document.body,
  });

  const email = wrapper.get<HTMLInputElement>('input[name="email"]');
  const password = wrapper.get<HTMLInputElement>('input[name="password"]');
  const submit = wrapper.get<HTMLButtonElement>('button[type="submit"]');

  /** Fills in the credentials and submits, as a click on Sign in does */
  async function signIn() {
    await email.setValue('ada@example.com');
    await password.setValue('secret');
    submit.element.focus();
    await wrapper.get('form').trigger('submit');
    await flushPromises();
  }

  return { wrapper, email, password, submit, signIn };
}

describe.each(scenarios)('LoginForm ($name)', (scenario) => {
  useScenario(scenario);

  const login = `POST ${scenario.sanctum.endpoints.login}` as const;
  const identity = `GET ${scenario.sanctum.endpoints.user}` as const;

  it('names its fields for people and password managers', async () => {
    const { wrapper, email, password } = await mountForm();

    expect(accessibleName(email)).toMatch(/^Email/);
    expect(email.attributes('autocomplete')).toBe('username');
    expect(accessibleName(password)).toMatch(/^Password/);
    expect(password.attributes('autocomplete')).toBe('current-password');

    const reveal = wrapper
      .findAll('button')
      .find((button) => accessibleName(button) === 'Show password');
    expect(reveal?.attributes('aria-pressed')).toBe('false');
    await reveal!.trigger('click');
    expect(reveal!.attributes('aria-pressed')).toBe('true');
    expect(password.attributes('type')).toBe('text');

    await expectNoViolations();
  });

  it('shows an empty field as an error on the field and focuses it', async () => {
    const { email, submit } = await mountForm();

    await submit.trigger('click');
    await flushPromises();

    expectFocused(email);
    expect(email.attributes('aria-invalid')).toBe('true');
    expect(description(email)).not.toBe('');
    expect(requests(login)).toEqual([]);
  });

  it('shows the API error in the alert, in its language, not on the fields', async () => {
    fortify({ [login]: refuseWith(scenario.loginRefused) });
    const signedIn = onSignIn();
    const { wrapper, email, password, submit, signIn } = await mountForm();

    await signIn();

    const alert = wrapper.get('[role="alert"]');
    const [message] = (
      scenario.loginRefused.body as { errors: { email: string[] } }
    ).errors.email;
    expect(alert.text()).toContain(message);
    expect(alert.get('[lang]').attributes('lang')).toBe(scenario.errorLanguage);

    // An owner's decision: the server's errors go to the one alert, focus stays put
    expect(email.attributes('aria-invalid')).toBeUndefined();
    expect(password.attributes('aria-invalid')).toBeUndefined();
    expectFocused(submit);
    expect(wrapper.emitted('error')).toHaveLength(1);
    expect(navigate).not.toHaveBeenCalled();
    expect(signedIn).not.toHaveBeenCalled();
    await expectNoViolations();
  });

  it('says so when the browser was offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    fortify({
      [login]: () => {
        throw new TypeError('Failed to fetch');
      },
    });
    const { wrapper, signIn } = await mountForm();

    await signIn();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      'You are offline. Check your connection and try again.',
    );
    vi.restoreAllMocks();
  });

  it('refreshes the identity, then goes where the sign-in was headed', async () => {
    fortify({
      [login]: () => ({}),
      [identity]: () => ({ data: scenario.user() }),
    });
    const { wrapper, signIn } = await mountForm(
      {},
      '/login?redirect=%2Fcourses%2F1',
    );

    await signIn();

    expect(requests(login)).toEqual([
      { email: 'ada@example.com', password: 'secret' },
    ]);
    expect(wrapper.emitted('success')).toHaveLength(1);
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/courses/1');

    const identityCall = client.mock.calls.findIndex(
      ([url]) => url === scenario.sanctum.endpoints.user,
    );
    expect(client.mock.invocationCallOrder[identityCall]).toBeLessThan(
      navigate.mock.invocationCallOrder[0]!,
    );
  });

  it('completes the sign-in: sanctum:login once the identity is in, the setup reminder, the address forgotten on the next page', async () => {
    const user = scenario.user(scenario.mfaFlags ? { mfa_enabled: false } : {});
    fortify({
      [login]: () => ({}),
      [identity]: () => ({ data: user }),
    });
    const signedIn = onSignIn();
    useLoginEmail().value = 'ada@example.com';
    const { signIn } = await mountForm();

    await signIn();

    expect(signedIn).toHaveBeenCalledOnce();
    const identityCall = client.mock.calls.findIndex(
      ([url]) => url === scenario.sanctum.endpoints.user,
    );
    expect(client.mock.invocationCallOrder[identityCall]).toBeLessThan(
      signedIn.mock.invocationCallOrder[0]!,
    );
    expect(signedIn.mock.invocationCallOrder[0]).toBeLessThan(
      navigate.mock.invocationCallOrder[0]!,
    );
    expect(useMfaSetupReminder().isReminderPending.value).toBe(
      scenario.mfaFlags,
    );
    expect(useLoginEmail().value).toBe('ada@example.com');
    await useNuxtApp().callHook('page:finish');
    expect(useLoginEmail().value).toBe('');
  });

  it('goes to the unreachable page, on the way to where it was headed, when the API does not say who signed in', async () => {
    fortify({ [login]: () => ({}), [identity]: refuse(500) });
    const signedIn = onSignIn();
    const { wrapper, signIn } = await mountForm(
      {},
      '/login?redirect=%2Fcourses%2F1%3Ftab%3D2',
    );

    await signIn();

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      '/unreachable?redirect=%2Fcourses%2F1%3Ftab%3D2',
    );
    expect(useAuth().isIdentityUnknown.value).toBe(true);
    expect(wrapper.get('[role="alert"]').text()).toBe('');
    expect(signedIn).not.toHaveBeenCalled();
    expect(wrapper.emitted('success')).toBeUndefined();
  });

  it('shows an identity the API refuses as an error, without completing the sign-in', async () => {
    fortify({ [login]: () => ({}), [identity]: refuse(403) });
    const signedIn = onSignIn();
    const { wrapper, signIn } = await mountForm();

    await signIn();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Something went wrong. Please try again later.',
    );
    expect(signedIn).not.toHaveBeenCalled();
    expect(wrapper.emitted('success')).toBeUndefined();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sends what a password manager filled in without an input event', async () => {
    fortify({
      [login]: () => ({}),
      [identity]: () => ({ data: scenario.user() }),
    });
    const { wrapper, email, password } = await mountForm();

    // iCloud Passwords sets the values only: the models never hear of them
    email.element.value = 'ada@example.com';
    password.element.value = 'secret';
    password.element.focus();
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(requests(login)).toEqual([
      { email: 'ada@example.com', password: 'secret' },
    ]);
  });

  it('sends a filled-in address also when the page binds it, as the login page does', async () => {
    fortify({
      [login]: () => ({}),
      [identity]: () => ({ data: scenario.user() }),
    });
    const address = ref('');
    const wrapper = await mountSuspended(
      defineComponent({
        setup: () => () =>
          h(LoginForm, {
            autofocus: false,
            email: address.value,
            'onUpdate:email': (value: string) => (address.value = value),
          }),
      }),
      { route: '/login', attachTo: document.body },
    );

    wrapper.get<HTMLInputElement>('input[name="email"]').element.value =
      'ada@example.com';
    wrapper.get<HTMLInputElement>('input[name="password"]').element.value =
      'secret';
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(requests(login)).toEqual([
      { email: 'ada@example.com', password: 'secret' },
    ]);
  });

  it('offers “Remember me”, unticked, and remembers the session only when ticked', async () => {
    fortify({
      [login]: () => ({}),
      [identity]: () => ({ data: scenario.user() }),
    });
    const { wrapper, signIn } = await mountForm({ remember: true });
    const box = wrapper.get<HTMLInputElement>('input[type="checkbox"]');

    expect(accessibleName(box)).toBe('Remember me');
    expect(box.element.checked).toBe(false);
    await expectNoViolations();

    await signIn();
    await box.setValue(true);
    await signIn();

    expect(requests(login)).toEqual([
      { email: 'ada@example.com', password: 'secret' },
      { email: 'ada@example.com', password: 'secret', remember: true },
    ]);
  });

  it('has no “Remember me” without the remember prop', async () => {
    const { wrapper } = await mountForm();

    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false);
  });

  it('asks the API nothing before a submit: one step, as without the steps endpoints', async () => {
    const { wrapper } = await mountForm();

    expect(client).not.toHaveBeenCalled();
    expect(wrapper.findAll('input[name="password"]')).toHaveLength(1);
    expect(wrapper.find('h2').exists()).toBe(false);
  });

  it.each([
    ['another site', 'https%3A%2F%2Fevil.com'],
    ['a protocol-relative address', '%2F%2Fevil.com'],
  ])('falls back to onLogin for a redirect to %s', async (_, redirect) => {
    fortify({
      [login]: () => ({}),
      [identity]: () => ({ data: scenario.user() }),
    });
    const { signIn } = await mountForm({}, `/login?redirect=${redirect}`);

    await signIn();

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      scenario.sanctum.redirect.onLogin,
    );
  });

  it('goes to the app’s onLogin without a requested route', async () => {
    fortify({
      [login]: () => ({}),
      [identity]: () => ({ data: scenario.user() }),
    });
    const { signIn } = await mountForm();

    await signIn();

    expect(requests(login)).toEqual([
      { email: 'ada@example.com', password: 'secret' },
    ]);
    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      scenario.sanctum.redirect.onLogin,
    );
  });

  it('sends a second factor to the challenge, carrying the redirect, without reading the identity', async () => {
    fortify({ [login]: () => ({ two_factor: true }) });
    const signedIn = onSignIn();
    const { wrapper, signIn } = await mountForm(
      {},
      '/login?redirect=%2Fcourses%2F1',
    );

    await signIn();

    expect(wrapper.emitted('twoFactor')).toHaveLength(1);
    expect(wrapper.emitted('success')).toBeUndefined();
    expect(navigate).toHaveBeenCalledExactlyOnceWith({
      path: '/two-factor-authentication',
      query: { redirect: '/courses/1' },
    });
    expect(requests(identity)).toEqual([]);
    expect(signedIn).not.toHaveBeenCalled();
  });

  it('is no longer busy once a sign-in fails, also with a loading delay', async () => {
    fortify({ [login]: refuseWith(scenario.loginRefused) });
    const { wrapper, submit, signIn } = await mountForm({ loadingDelay: 1000 });

    await signIn();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(submit.attributes('aria-busy')).toBeUndefined();
  });

  it('is busy while the API answers, and a second click sends nothing', async () => {
    const answer = pending({});
    fortify({ [login]: answer.handler, [identity]: refuse(500) });
    const { wrapper, submit, signIn } = await mountForm();

    await signIn();

    expect(submit.attributes('aria-busy')).toBe('true');
    expect(submit.attributes('aria-disabled')).toBe('true');
    expect(submit.attributes('disabled')).toBeUndefined();

    await submit.trigger('click');
    await flushPromises();
    expect(requests(login)).toHaveLength(1);

    answer.fail(fetchError(500, {}));
    await flushPromises();

    expect(submit.attributes('aria-busy')).toBeUndefined();
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Something went wrong. Please try again later.',
    );
  });
});

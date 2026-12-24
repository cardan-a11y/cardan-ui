import { describe, it, expect, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { LoginForm } from '#components';
import { useLoginEmail } from '#imports';
import {
  accessibleName,
  description,
  expectFocused,
  expectNoViolations,
} from '../a11y';
import emailInvalid from '../fixtures/api-errors/all-access-sign-in-email-invalid.json';
import throttled from '../fixtures/api-errors/all-access-sign-in-throttled.json';
import {
  buttonNamed,
  fortify,
  navigate,
  onSignIn,
  pending,
  refuse,
  refuseWith,
  requests,
  useScenario,
  type Routes,
} from './fortify';
import { allAccess as scenario } from './scenarios';
import { CSRF_ROUTE, MASKED, signInStepsApi, stepRoute } from './signInSteps';

mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

const login = `POST ${scenario.sanctum.endpoints.login}` as const;
const identity = `GET ${scenario.sanctum.endpoints.user}` as const;
const emailStep = stepRoute(scenario, 'signInEmail');
const firstTimeStep = stepRoute(scenario, 'signInFirstTime');

const ADA = 'ada@example.com';

/** The login page's form, opened at `route` on the API's `routes` */
async function mountSteps(
  routes: Routes,
  { route = '/login', autofocus = true } = {},
) {
  fortify(routes);
  const wrapper = await mountSuspended(LoginForm, {
    props: { autofocus },
    route,
    attachTo: document.body,
  });
  await flushPromises();

  const field = (name: string) =>
    wrapper.find<HTMLInputElement>(`input[name="${name}"]`);
  const visibleField = (name: string) =>
    wrapper
      .findAll<HTMLInputElement>(`input[name="${name}"]`)
      .find((input) => input.attributes('aria-hidden') !== 'true');

  return { wrapper, field, visibleField };
}

async function submit(wrapper: {
  get: (s: string) => { trigger: (e: string) => Promise<void> };
}) {
  await wrapper.get('form').trigger('submit');
  await flushPromises();
}

describe('LoginForm in steps (All-Access)', () => {
  useScenario(scenario);

  it('opens on the address, with a hidden password field for a password manager, in one form', async () => {
    const { wrapper, field } = await mountSteps(signInStepsApi(scenario));

    expect(requests(CSRF_ROUTE)).toHaveLength(1);
    expect(requests(stepRoute(scenario, 'signInState'))).toHaveLength(1);
    expect(wrapper.findAll('form')).toHaveLength(1);

    const email = field('email');
    expect(accessibleName(email)).toMatch(/^Email/);
    expect(description(email)).toBe(
      'Signing in for the first time? Enter your email address here too: in the next step you can set a password.',
    );
    expect(email.attributes('autocomplete')).toBe('username');
    expect(email.attributes('readonly')).toBeUndefined();
    expectFocused(email);

    const hidden = field('password');
    expect(hidden.attributes('type')).toBe('password');
    expect(hidden.attributes('autocomplete')).toBe('current-password');
    expect(hidden.attributes('tabindex')).toBe('-1');
    expect(hidden.attributes('aria-hidden')).toBe('true');

    expect(buttonNamed(wrapper, 'Next').attributes('type')).toBe('submit');
    await expectNoViolations();
  });

  it('opens on the step the API names after a reload: the password, with the address read-only', async () => {
    const { wrapper, field } = await mountSteps(
      signInStepsApi(scenario, {
        start: { step: 'password', email: ADA, sent_to: null },
      }),
    );

    expect(wrapper.get('h2').text()).toBe('Enter your password');
    expect(wrapper.findAll('form')).toHaveLength(1);

    const email = field('email');
    expect(email.element.value).toBe(ADA);
    expect(email.attributes('readonly')).toBeDefined();
    expect(email.attributes('autocomplete')).toBe('username');

    const password = field('password');
    expect(password.attributes('autocomplete')).toBe('current-password');
    expect(password.attributes('aria-hidden')).toBeUndefined();
    expectFocused(password);

    expect(buttonNamed(wrapper, 'Sign in').attributes('type')).toBe('submit');
    const buttons = wrapper.findAll('button').map(accessibleName);
    expect(buttons.indexOf('Use a different email address')).toBeGreaterThan(
      buttons.indexOf('Sign in'),
    );
    await expectNoViolations();
  });

  it('opens on the first-time step after a reload, with the link already sent', async () => {
    const { wrapper } = await mountSteps(
      signInStepsApi(scenario, {
        start: { step: 'first_time', email: ADA, sent_to: MASKED },
      }),
    );

    const heading = wrapper.get('h2');
    expect(heading.text()).toBe('Signing in for the first time');
    expectFocused(heading);
    expect(wrapper.text()).toContain(
      `An account has already been created for ${ADA}`,
    );
    expect(wrapper.get('form [role="status"]').text()).toContain(
      `We have sent an email to ${MASKED}`,
    );
    buttonNamed(wrapper, 'Send the link again');
    await expectNoViolations();
  });

  it('says it is loading while the API names the step', async () => {
    const state = pending({
      data: {
        id: 'current',
        type: 'sign-in-state',
        step: 'email',
        email: null,
        sent_to: null,
      },
    });
    const { wrapper, field } = await mountSteps({
      ...signInStepsApi(scenario),
      [stepRoute(scenario, 'signInState')]: state.handler,
    });

    const status = wrapper.get('[role="status"]');
    expect(status.text()).toBe('');
    await vi.waitFor(() => expect(status.text()).toBe('Loading'));
    expect(field('email').exists()).toBe(false);

    state.answer();
    await flushPromises();
    expect(field('email').exists()).toBe(true);
    expect(status.element.isConnected).toBe(true);
    expect(status.text()).toBe('');
  });

  it('empties the sent text while a second link goes out, so it is announced again', async () => {
    const { wrapper } = await mountSteps(
      signInStepsApi(scenario, {
        start: { step: 'first_time', email: ADA, sent_to: MASKED },
      }),
    );
    const status = () => wrapper.get('form [role="status"]').text();
    expect(status()).toContain(MASKED);

    await wrapper.get('form').trigger('submit');
    expect(status()).toBe('');
    await flushPromises();
    expect(status()).toContain(MASKED);
  });

  it('moves focus to each new step without autofocus too, as the control that was used is gone', async () => {
    const { wrapper, field, visibleField } = await mountSteps(
      signInStepsApi(scenario, { firstTime: [ADA] }),
      { autofocus: false },
    );
    expect(document.activeElement).toBe(document.body);

    await field('email').setValue(ADA);
    await submit(wrapper);
    expectFocused(wrapper.get('h2'));

    await buttonNamed(wrapper, 'I already have a password').trigger('click');
    await flushPromises();
    expectFocused(visibleField('password')!);

    await buttonNamed(wrapper, 'Use a different email address').trigger(
      'click',
    );
    await flushPromises();
    expectFocused(field('email'));
  });

  it('leaves focus where the page frame put it after a navigation', async () => {
    const frame = document.createElement('div');
    frame.tabIndex = -1;
    document.body.append(frame);
    frame.focus();

    await mountSteps(signInStepsApi(scenario));

    expect(document.activeElement).toBe(frame);
    frame.remove();
  });

  it('goes from the address to the password, focused, and signs in where it was headed', async () => {
    const signedIn = onSignIn();
    const { wrapper, field, visibleField } = await mountSteps(
      {
        ...signInStepsApi(scenario),
        [login]: () => ({}),
        [identity]: () => ({ data: scenario.user() }),
      },
      { route: '/login?redirect=%2Faudits%2F1' },
    );

    await field('email').setValue(ADA);
    await submit(wrapper);

    expect(requests(emailStep)).toEqual([{ email: ADA }]);
    expect(requests(login)).toEqual([]);
    const password = visibleField('password')!;
    expectFocused(password);

    await password.setValue('secret');
    await submit(wrapper);

    expect(requests(login)).toEqual([{ email: ADA, password: 'secret' }]);
    expect(signedIn).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/audits/1');
  });

  it.each([
    ['another site', 'https%3A%2F%2Fevil.com'],
    ['a protocol-relative address', '%2F%2Fevil.com'],
  ])('falls back to onLogin for a redirect to %s', async (_, redirect) => {
    const { wrapper, field, visibleField } = await mountSteps(
      {
        ...signInStepsApi(scenario),
        [login]: () => ({}),
        [identity]: () => ({ data: scenario.user() }),
      },
      { route: `/login?redirect=${redirect}` },
    );

    await field('email').setValue(ADA);
    await submit(wrapper);
    await visibleField('password')!.setValue('secret');
    await submit(wrapper);

    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      scenario.sanctum.redirect.onLogin,
    );
  });

  it('goes on to the challenge from the password step, carrying the redirect', async () => {
    const { wrapper, visibleField } = await mountSteps(
      {
        ...signInStepsApi(scenario, {
          start: { step: 'password', email: ADA, sent_to: null },
        }),
        [login]: () => ({ two_factor: true }),
      },
      { route: '/login?redirect=%2Faudits%2F1' },
    );

    await visibleField('password')!.setValue('secret');
    await submit(wrapper);

    expect(navigate).toHaveBeenCalledExactlyOnceWith({
      path: '/two-factor-authentication',
      query: { redirect: '/audits/1' },
    });
  });

  it('signs in at once when a password manager filled both fields', async () => {
    const { wrapper, field } = await mountSteps({
      ...signInStepsApi(scenario),
      [login]: () => ({}),
      [identity]: () => ({ data: scenario.user() }),
    });

    field('email').element.value = ADA;
    field('password').element.value = 'secret';
    await submit(wrapper);

    expect(requests(emailStep)).toEqual([]);
    expect(requests(login)).toEqual([{ email: ADA, password: 'secret' }]);
    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      scenario.sanctum.redirect.onLogin,
    );
  });

  it('shows a filled-in password the API refused, and then takes the steps', async () => {
    const { wrapper, field } = await mountSteps({
      ...signInStepsApi(scenario),
      [login]: refuseWith(scenario.loginRefused),
    });

    field('email').element.value = ADA;
    field('password').element.value = 'stale';
    await submit(wrapper);

    expect(wrapper.get('[role="alert"]').text()).toContain('inactief');
    expect(field('password').element.value).toBe('');

    await submit(wrapper);
    expect(requests(emailStep)).toEqual([{ email: ADA }]);
  });

  it('shows the reason an account may not sign in as the API gives it', async () => {
    const { wrapper, visibleField } = await mountSteps({
      ...signInStepsApi(scenario, {
        start: { step: 'password', email: ADA, sent_to: null },
      }),
      [login]: refuseWith(scenario.loginRefused),
    });

    await visibleField('password')!.setValue('secret');
    await submit(wrapper);

    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toBe(
      (scenario.loginRefused.body as { message: string }).message,
    );
    expect(alert.get('[lang]').attributes('lang')).toBe('nl');
  });

  it.each([
    ['a refused address (422)', emailInvalid],
    ['too many attempts (429)', throttled],
  ])(
    'shows %s as the API words it, alike for every address',
    async (_, fixture) => {
      const texts: string[] = [];

      for (const address of [ADA, 'nobody@example.com']) {
        const { wrapper, field } = await mountSteps({
          ...signInStepsApi(scenario, { firstTime: [ADA] }),
          [emailStep]: refuseWith(fixture),
        });

        await field('email').setValue(address);
        await submit(wrapper);

        texts.push(wrapper.get('[role="alert"]').text());
        expect(wrapper.find('h2').exists()).toBe(false);
        wrapper.unmount();
      }

      const [detail] = (fixture.body as { errors: { detail: string }[] })
        .errors;
      expect(texts).toEqual([detail!.detail, detail!.detail]);
    },
  );

  it('starts at the address with the error when the state cannot be read', async () => {
    const { wrapper, field } = await mountSteps({
      ...signInStepsApi(scenario),
      [stepRoute(scenario, 'signInState')]: refuse(500),
    });

    expect(field('email').exists()).toBe(true);
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Something went wrong. Please try again later.',
    );
  });

  it('sends the first-time link and says where it went, without moving focus', async () => {
    const { wrapper, field } = await mountSteps(
      signInStepsApi(scenario, { firstTime: [ADA] }),
    );

    await field('email').setValue(ADA);
    await submit(wrapper);
    expectFocused(wrapper.get('h2'));

    const send = buttonNamed(wrapper, 'Send me the link');
    send.element.focus();
    await submit(wrapper);

    expect(requests(firstTimeStep)).toHaveLength(1);
    expect(wrapper.get('form [role="status"]').text()).toBe(
      `We have sent an email to ${MASKED}. Click the link in it to set your password. Not there yet? Check your spam folder too.`,
    );
    expectFocused(buttonNamed(wrapper, 'Send the link again'));
    await expectNoViolations();
  });

  it('goes where the API says when the first-time step is gone (409)', async () => {
    const { wrapper, field, visibleField } = await mountSteps({
      ...signInStepsApi(scenario, { firstTime: [ADA] }),
      // The session moved on in another tab
      [firstTimeStep]: refuse(409, {
        data: {
          id: 'current',
          type: 'sign-in-state',
          step: 'password',
          email: ADA,
          sent_to: null,
        },
      }),
    });

    await field('email').setValue(ADA);
    await submit(wrapper);
    await submit(wrapper);

    expectFocused(visibleField('password')!);
    expect(wrapper.find('[role="alert"]').text()).toBe('');
  });

  it('goes from the first-time step to the password, and back to the address', async () => {
    const { wrapper, field, visibleField } = await mountSteps(
      signInStepsApi(scenario, { firstTime: [ADA] }),
    );

    await field('email').setValue(ADA);
    await submit(wrapper);

    await buttonNamed(wrapper, 'I already have a password').trigger('click');
    await flushPromises();
    expectFocused(visibleField('password')!);
    await visibleField('password')!.setValue('typed');

    await buttonNamed(wrapper, 'Use a different email address').trigger(
      'click',
    );
    await flushPromises();

    expectFocused(field('email'));
    expect(requests(stepRoute(scenario, 'signInRestart'))).toHaveLength(1);
    expect(field('password').element.value).toBe('');
  });

  it('shares the address the API holds with the forgot-password page', async () => {
    const wrapper = await (async () => {
      fortify(
        signInStepsApi(scenario, {
          start: { step: 'password', email: ADA, sent_to: null },
        }),
      );
      const email = useLoginEmail();
      return mountSuspended(
        defineComponent({
          setup: () => () =>
            h(LoginForm, {
              autofocus: false,
              email: email.value,
              'onUpdate:email': (value: string) => (email.value = value),
            }),
        }),
        { route: '/login', attachTo: document.body },
      );
    })();
    await flushPromises();

    expect(useLoginEmail().value).toBe(ADA);
    wrapper.unmount();
  });
});

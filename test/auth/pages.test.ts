import { describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import { useAuth, useCardanAuthConfig, useRouter } from '#imports';
import ForgotPasswordPage from '../../auth/app/pages/forgot-password.vue';
import ResetPasswordPage from '../../auth/app/pages/reset-password/[[token]].vue';
import {
  buttonNamed,
  fortify,
  navigate,
  onSignOut,
  refuse,
  signIn,
  useScenario,
} from './fortify';
import { academy } from './scenarios';
import { expectNoViolations } from '../a11y';

mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

/**
 * The layer's pages as nuxt-auth-sanctum's global middleware reads them: the
 * challenge for guests only, the password pages for anyone; the login page
 * is the module's `onAuthOnly` and needs no meta.
 */
describe('the auth pages’ meta', () => {
  it.each([
    ['/login', undefined],
    ['/two-factor-authentication', { guestOnly: true }],
    ['/forgot-password', { excluded: true }],
    ['/reset-password?token=abc&email=a%40b.nl', { excluded: true }],
    ['/reset-password/abc?first_password=1', { excluded: true }],
    ['/mfa-setup', undefined],
  ])('%s: %j', (path, sanctum) => {
    const route = useRouter().resolve(path);
    expect(route.matched).not.toHaveLength(0);
    expect(route.meta.sanctum).toEqual(sanctum);
  });
});

describe('the password page', () => {
  useScenario(academy);

  it.each([
    ['/reset-password/abc', 'Update password'],
    ['/reset-password/abc?first_password=1', 'Set your password'],
    ['/reset-password?token=abc&first_password=1', 'Set your password'],
  ])('%s is headed “%s”', async (route, heading) => {
    fortify({
      'GET /api/v1/password-policy': () => ({
        data: { min_length: 14, max_length: 128 },
      }),
    });
    const wrapper = await mountSuspended(ResetPasswordPage, { route });
    await flushPromises();

    expect(wrapper.get('h1').text()).toBe(heading);
    await vi.waitFor(() => expect(document.title).toContain(heading));
  });
});

describe('a password page for a signed-in visitor', () => {
  useScenario(academy);

  const logout = 'POST /api/logout';

  async function open(routes = {}) {
    signIn(academy.user({ name: 'Ada Lovelace', email: 'ada@example.com' }));
    fortify(routes);
    return await mountSuspended(ForgotPasswordPage, {
      route: '/forgot-password',
      attachTo: document.body,
    });
  }

  it('links to the page the app sets for changing the password, and to none without one', async () => {
    const wrapper = await open();
    expect(wrapper.text()).toContain(
      'You are signed in as Ada Lovelace (ada@example.com).',
    );
    expect(wrapper.findAll('a')).toHaveLength(0);
    wrapper.unmount();

    const settings = useCardanAuthConfig();
    settings.changePasswordPage = '/account/password';
    try {
      const link = (await open()).get('a');
      expect(link.text()).toBe('Change your password');
      expect(link.attributes('href')).toBe('/account/password');
      await expectNoViolations();
    } finally {
      settings.changePasswordPage = false;
    }
  });

  it.each([
    ['accepted', () => null],
    ['a session that has ended', refuse(401)],
  ])('signs out on the page: %s', async (_, answer) => {
    const signedOut = onSignOut();
    const wrapper = await open({ [logout]: answer });

    await buttonNamed(wrapper, 'Sign out').trigger('click');
    await flushPromises();

    expect(useAuth().isAuthenticated.value).toBe(false);
    expect(signedOut).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
    expect(wrapper.find('input[name="email"]').exists()).toBe(true);
  });

  it('says so when the sign-out is refused, still signed in', async () => {
    const wrapper = await open({ [logout]: refuse(500) });

    await buttonNamed(wrapper, 'Sign out').trigger('click');
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toContain(
      'Something went wrong.',
    );
    expect(wrapper.find('input').exists()).toBe(false);
  });

  it('keeps the form for the user of the page’s own sign-in', async () => {
    fortify({});
    const wrapper = await mountSuspended(ForgotPasswordPage, {
      route: '/forgot-password',
    });

    signIn(academy.user());
    await flushPromises();

    expect(wrapper.find('input[name="email"]').exists()).toBe(true);
    expect(wrapper.text()).not.toContain('You are signed in as');
  });
});

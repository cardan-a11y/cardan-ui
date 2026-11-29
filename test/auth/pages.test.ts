import { describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mountSuspended } from '@nuxt/test-utils/runtime';
import { useRouter } from '#imports';
import ResetPasswordPage from '../../auth/app/pages/reset-password/[[token]].vue';
import { fortify, useScenario } from './fortify';
import { academy } from './scenarios';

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

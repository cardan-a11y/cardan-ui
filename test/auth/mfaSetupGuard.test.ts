import type { RouteLocationNormalized } from 'vue-router';
import { describe, it, expect, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport } from '@nuxt/test-utils/runtime';
import {
  useCardanAuthConfig,
  useMfaSetupReminder,
  useNuxtApp,
  useRouter,
} from '#imports';
import mfaSetupMiddleware from '../../auth/app/middleware/mfa-setup.global';
import { addRoutes } from '../dom';
import { fetchError } from '../fetch';
import {
  fortify,
  navigate,
  refuse,
  requests,
  signIn,
  useScenario,
} from './fortify';
import { academy } from './scenarios';

mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

addRoutes(
  '/courses/:id',
  '/profile',
  '/dashboard',
  '/audits',
  '/invitations/:invitation',
);

/** Runs the global middleware for a navigation to `path` */
function navigateToPath(path: string) {
  const to = useRouter().resolve(path) as RouteLocationNormalized;
  return mfaSetupMiddleware(to, useRouter().currentRoute.value);
}

const toSetup = (redirect: string) => ({
  path: '/mfa-setup',
  query: { redirect },
});

describe('mfa-setup middleware (Academy)', () => {
  useScenario(academy);

  it('lets a guest through', async () => {
    await navigateToPath('/courses/1');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sends a user who must set up MFA to the setup page, on every navigation', async () => {
    signIn(academy.user({ mfa_enabled: false, mfa_required: true }));

    await navigateToPath('/courses/1?tab=2');
    await navigateToPath('/profile');

    expect(navigate.mock.calls).toEqual([
      [toSetup('/courses/1?tab=2')],
      [toSetup('/profile')],
    ]);
  });

  it('never sends an exempted account, whatever its role requires', async () => {
    signIn(
      academy.user({
        mfa_enabled: false,
        mfa_required: true,
        mfa_exempt: true,
      }),
    );
    await navigateToPath('/courses/1');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('leaves the setup page itself alone', async () => {
    signIn(academy.user({ mfa_enabled: false, mfa_required: true }));
    await navigateToPath('/mfa-setup');
    expect(navigate).not.toHaveBeenCalled();
  });

  it.each([
    ['required', { mfa_required: true }],
    ['a pending reminder', {}],
  ])(
    'leaves an address with a secret alone, with MFA setup %s',
    async (_, fields) => {
      useCardanAuthConfig().authPages = ['/invitations/'];
      signIn(academy.user({ mfa_enabled: false, ...fields }));
      useMfaSetupReminder().remindMfaSetup();

      await navigateToPath('/invitations/inv-1#token=secret');
      await navigateToPath('/reset-password/secret?email=ada@example.com');
      expect(navigate).not.toHaveBeenCalled();

      await navigateToPath('/dashboard');
      expect(navigate).toHaveBeenCalledExactlyOnceWith(toSetup('/dashboard'));
    },
  );

  it.each([
    '/Invitations/inv-1#token=secret',
    '/INVITATIONS/inv-1/#token=secret',
    '/Reset-Password/secret?email=ada@example.com',
    '/reset-password/secret/',
  ])(
    'leaves %s alone, which opens the same page as the usual address',
    async (path) => {
      useCardanAuthConfig().authPages = ['/invitations/'];
      signIn(academy.user({ mfa_enabled: false, mfa_required: true }));
      expect(useRouter().resolve(path).matched).toHaveLength(1);

      await navigateToPath(path);
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it('reminds once after a sign-in without MFA, for that account only', async () => {
    signIn(academy.user({ mfa_enabled: false }));
    useMfaSetupReminder().remindMfaSetup();

    await navigateToPath('/dashboard');
    expect(navigate).toHaveBeenCalledExactlyOnceWith(toSetup('/dashboard'));

    navigate.mockClear();
    signIn(academy.user({ email: 'grace@example.com', mfa_enabled: false }));
    await navigateToPath('/dashboard');
    expect(navigate).not.toHaveBeenCalled();

    signIn(academy.user({ mfa_enabled: false }));
    useMfaSetupReminder().dismissMfaSetup();
    await navigateToPath('/dashboard');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('leaves a user with MFA alone', async () => {
    signIn(academy.user({ mfa_enabled: true, mfa_required: true }));
    useMfaSetupReminder().remindMfaSetup();
    await navigateToPath('/dashboard');
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('mfa-setup middleware (no MFA flags)', () => {
  useScenario(academy);

  it('stays off for an API whose user payload has no MFA flags', async () => {
    signIn({ email: 'ada@example.com' });
    useMfaSetupReminder().remindMfaSetup();
    await navigateToPath('/dashboard');
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('mfa-setup-required plugin (Academy)', () => {
  useScenario(academy);

  const identity = `GET ${academy.sanctum.endpoints.user}` as const;
  const required = academy.user({ mfa_enabled: false, mfa_required: true });

  /** What nuxt-auth-sanctum's client reports for a refused request */
  async function refused(status: number, body: unknown) {
    await useNuxtApp().callHook('sanctum:error:response', {
      response: { status, _data: body },
    } as never);
    await flushPromises();
  }

  /** The Academy's JSON:API answer to a session without the MFA it needs */
  const jsonApi = (code: string) => ({
    errors: [{ status: '403', title: 'Forbidden', code }],
  });

  it('re-reads the user and goes to the setup page, back to where they were', async () => {
    signIn(academy.user({ mfa_enabled: false }));
    fortify({ [identity]: () => ({ data: required }) });
    // A light page: /form's imports timed out in a busy full run
    await useRouter().push('/accessibility?step=2');

    await refused(403, jsonApi('mfa_setup_required'));

    expect(requests(identity)).toHaveLength(1);
    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      toSetup('/accessibility?step=2'),
    );
  });

  it('lets the refused request reject before the navigation finishes', async () => {
    fortify({ [identity]: () => ({ data: required }) });

    let rejectRequest!: () => void;
    const rejected = new Promise<void>((resolve) => (rejectRequest = resolve));
    navigate.mockImplementation(() => rejected);

    const outcome = await Promise.race([
      Promise.resolve(
        useNuxtApp().callHook('sanctum:error:response', {
          response: { status: 403, _data: jsonApi('mfa_setup_required') },
        } as never),
      ).then(() => {
        rejectRequest();
        return 'rejected';
      }),
      new Promise((resolve) => setTimeout(() => resolve('deadlock'), 100)),
    ]);

    expect(outcome).toBe('rejected');
    await flushPromises();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(toSetup('/'));
  });

  it('reads the code of a plain body, for the back office', async () => {
    fortify({ [identity]: () => ({ data: required }) });
    await refused(403, { code: 'backoffice_mfa_required' });
    expect(navigate).toHaveBeenCalledExactlyOnceWith(toSetup('/'));
  });

  it('goes to the setup page when the user cannot be re-read', async () => {
    fortify({ [identity]: refuse(500) });
    await refused(403, jsonApi('mfa_setup_required'));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(toSetup('/'));
  });

  it.each([
    ['another 403', 403, jsonApi('forbidden')],
    ['a 403 without a code', 403, { message: 'This action is unauthorized.' }],
    ['the code on another status', 401, jsonApi('mfa_setup_required')],
  ])('ignores %s', async (_, status, body) => {
    await refused(status, body);
    expect(navigate).not.toHaveBeenCalled();
    expect(requests(identity)).toEqual([]);
  });

  it.each(['/mfa-setup', '/MFA-Setup'])(
    'stays on the setup page: %s',
    async (path) => {
      signIn(required);
      await useRouter().push(path);
      navigate.mockClear();

      await refused(403, jsonApi('mfa_setup_required'));
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it.each([
    '/invitations/inv-1#token=secret',
    '/Invitations/inv-1#token=secret',
  ])(
    'stays on a page of the app that is open to guests, such as an invitation: %s',
    async (path) => {
      useCardanAuthConfig().authPages = ['/invitations/'];
      signIn(required);
      await useRouter().push(path);
      navigate.mockClear();

      await refused(403, jsonApi('mfa_setup_required'));
      expect(navigate).not.toHaveBeenCalled();
      expect(requests(identity)).toEqual([]);
    },
  );

  it.each([
    '/reset-password/secret?redirect=/courses/1',
    '/Reset-Password/secret?redirect=/courses/1',
  ])(
    'goes on from a password reset without its token, to the page it was for: %s',
    async (path) => {
      fortify({ [identity]: () => ({ data: required }) });
      await useRouter().push(path);
      navigate.mockClear();

      await refused(403, jsonApi('mfa_setup_required'));
      expect(navigate).toHaveBeenCalledExactlyOnceWith(toSetup('/courses/1'));
    },
  );

  it('does not go round when re-reading the user is refused the same way', async () => {
    fortify({
      [identity]: async () => {
        await refused(403, jsonApi('mfa_setup_required'));
        throw fetchError(403, jsonApi('mfa_setup_required'));
      },
    });

    await refused(403, jsonApi('mfa_setup_required'));
    // The identity request waits out its own refusal, a turn more than above
    await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
    await flushPromises();

    expect(requests(identity)).toHaveLength(1);
    expect(navigate).toHaveBeenCalledOnce();
  });
});

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime';
import {
  useAuth,
  useNuxtApp,
  useRouter,
  useRuntimeConfig,
  useSanctumAuth,
} from '#imports';
import { ORGANIZATION_ONBOARDING_SKIPPED_STORAGE } from '../../auth/app/composables/useOnboarding';
import { isSameUser } from '../../auth/app/utils/auth';
import { navigate, signIn, useScenario } from './fortify';
import { academy, auditor } from './scenarios';

// The real Sanctum client: its `sanctum:request` hook is what holds a request
mockNuxtImport('useSanctumClient', () => () => useNuxtApp().$sanctumClient);
mockNuxtImport(
  'navigateTo',
  () =>
    (...args: unknown[]) =>
      navigate(...args),
);

/** The page load for another user: the start page, in place of this address */
const startPageLoad = ['/dashboard', { external: true, replace: true }];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const unauthenticated = () => json({ message: 'Unauthenticated.' }, 401);

/** The API answers this path, for this test; counts its requests */
function answer(
  path: string,
  respond: () => Response | Promise<Response>,
  method: 'GET' | 'POST' | 'PUT' = 'GET',
) {
  const { baseUrl } = useRuntimeConfig().public.sanctum as { baseUrl: string };
  const handler = vi.fn(respond);
  onTestFinished(registerEndpoint(`${baseUrl}${path}`, { method, handler }));
  return handler;
}

/** An answer that waits until the test gives it */
function later() {
  let give!: (response: Response) => void;
  const response = new Promise<Response>((resolve) => (give = resolve));
  return { respond: () => response, give };
}

/** How the window stands: in front, visible beside another window, or behind another tab */
let shown: 'front' | 'beside' | 'hidden' = 'front';

const visibilityChange = () =>
  document.dispatchEvent(new Event('visibilitychange'));

function leaveTab() {
  shown = 'hidden';
  window.dispatchEvent(new Event('blur'));
  visibilityChange();
}

/** As a browser does: visible first, then the window's focus */
function returnToTab() {
  shown = 'beside';
  visibilityChange();
  shown = 'front';
  window.dispatchEvent(new Event('focus'));
}

/** Lets the requests under way settle, and the ended session's task after them */
async function settle() {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve));
    await flushPromises();
  }
}

const endpoint = academy.sanctum.endpoints.user;
const ada = academy.user({ uid: 'ada' });
const grace = academy.user({
  uid: 'grace',
  name: 'Grace Hopper',
  email: 'grace@example.com',
});

beforeEach(() => {
  document.cookie = 'XSRF-TOKEN=test-token; path=/';
  shown = 'front';
  vi.spyOn(document, 'hidden', 'get').mockImplementation(
    () => shown === 'hidden',
  );
  vi.spyOn(document, 'hasFocus').mockImplementation(() => shown === 'front');
});

// A test for another user leaves the plugin waiting for its page load: a
// return as a user the API still knows ends that
afterEach(async () => {
  signIn(ada);
  const { baseUrl } = useRuntimeConfig().public.sanctum as { baseUrl: string };
  const stop = registerEndpoint(`${baseUrl}${endpoint}`, () =>
    json({ data: ada }),
  );
  leaveTab();
  returnToTab();
  await settle();
  stop();
});

describe('A signed-in tab that comes back', () => {
  useScenario(academy);

  beforeEach(async () => {
    signIn(ada);
    await useRouter().push('/buttons');
    navigate.mockClear();
  });

  it('loads the app’s start page for another user, and sends nothing of the previous one', async () => {
    const { respond, give } = later();
    answer(endpoint, respond);
    const save = answer('/api/v1/profile/save', () => json({}), 'PUT');
    const settled = vi.fn();

    leaveTab();
    returnToTab();
    void useAuth()
      .client('/api/v1/profile/save', { method: 'PUT', body: { name: 'Ada' } })
      .finally(settled);
    await settle();
    expect(save).not.toHaveBeenCalled();

    give(json({ data: grace }));
    await settle();

    expect(navigate).toHaveBeenCalledExactlyOnceWith(...startPageLoad);
    expect(save).not.toHaveBeenCalled();
    expect(settled).not.toHaveBeenCalled();
  });

  it.each([undefined, false as const])(
    'loads the home page when the app names no start page (onLogin: %s)',
    async (onLogin) => {
      const { redirect } = useRuntimeConfig().public.sanctum as {
        redirect: { onLogin?: string | false };
      };
      redirect.onLogin = onLogin;
      answer(endpoint, () => json({ data: grace }));

      leaveTab();
      returnToTab();
      await settle();

      expect(navigate).toHaveBeenCalledExactlyOnceWith('/', startPageLoad[1]);
    },
  );

  it('forgets what the tab kept of the previous user before that load', async () => {
    answer(endpoint, () => json({ data: grace }));
    sessionStorage.setItem(ORGANIZATION_ONBOARDING_SKIPPED_STORAGE, 'org-1');
    const kept: (string | null)[] = [];
    navigate.mockImplementation(() =>
      kept.push(
        sessionStorage.getItem(ORGANIZATION_ONBOARDING_SKIPPED_STORAGE),
      ),
    );
    const signedOut = vi.fn();
    onTestFinished(useNuxtApp().hook('sanctum:logout', signedOut));

    leaveTab();
    returnToTab();
    await settle();

    expect(signedOut).toHaveBeenCalledOnce();
    expect(kept).toEqual([null]);
  });

  it('changes nothing for the same user, a changed name included, and lets a save go on', async () => {
    const { respond, give } = later();
    const identity = answer(endpoint, respond);
    const save = answer('/api/v1/profile/save', () => json({}), 'PUT');
    const { user } = useSanctumAuth();
    const before = user.value;

    leaveTab();
    returnToTab();
    const saved = useAuth().client('/api/v1/profile/save', { method: 'PUT' });
    await settle();
    expect(save).not.toHaveBeenCalled();
    give(json({ data: { ...ada, name: 'Ada King' } }));
    await saved;

    expect(save).toHaveBeenCalledOnce();
    expect(identity).toHaveBeenCalledOnce();
    expect(user.value).toBe(before);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('goes the way of an ended session on a 401, and a waiting request fails unsent', async () => {
    const { respond, give } = later();
    answer(endpoint, respond);
    const save = answer('/api/v1/profile/save', () => json({}), 'PUT');

    leaveTab();
    returnToTab();
    const saved = useAuth().client('/api/v1/profile/save', { method: 'PUT' });
    const refused = expect(saved).rejects.toMatchObject({ statusCode: 401 });
    await settle();
    give(unauthenticated());
    await refused;
    await settle();

    expect(save).not.toHaveBeenCalled();
    expect(useSanctumAuth().user.value).toBeNull();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      { path: '/login', query: { redirect: '/buttons', locale: 'en' } },
      { external: true },
    );
  });

  it('lets a sign-out finish that waited for a 401: no ended session', async () => {
    const { respond, give } = later();
    answer(endpoint, respond);
    const logout = answer('/api/logout', () => json({}), 'POST');

    leaveTab();
    returnToTab();
    const signedOut = useAuth().signOut();
    await settle();
    give(unauthenticated());
    await signedOut;
    await settle();

    expect(logout).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/login');
  });

  it.each([
    ['a server error', () => json({ message: 'Server Error' }, 500)],
    ['a 419', () => json({ message: 'CSRF token mismatch.' }, 419)],
    ['no connection', () => Response.error()],
    [
      'an HTML page',
      () =>
        new Response('<!doctype html><title>App</title>', {
          headers: { 'content-type': 'text/html' },
        }),
    ],
  ])('changes nothing on %s, and lets a request go on', async (_, respond) => {
    const identity = answer(endpoint, respond);
    const read = answer('/api/v1/courses', () => json({ data: [] }));
    const before = useSanctumAuth().user.value;

    leaveTab();
    returnToTab();
    await useAuth().client('/api/v1/courses');
    await settle();

    expect(identity).toHaveBeenCalledOnce();
    expect(read).toHaveBeenCalledOnce();
    expect(useSanctumAuth().user.value).toBe(before);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('asks once per return, and not without one', async () => {
    const identity = answer(endpoint, () => json({ data: ada }));

    window.dispatchEvent(new Event('focus'));
    visibilityChange();
    await settle();
    expect(identity).not.toHaveBeenCalled();

    leaveTab();
    returnToTab();
    await settle();
    window.dispatchEvent(new Event('focus'));
    await settle();
    expect(identity).toHaveBeenCalledTimes(1);

    leaveTab();
    returnToTab();
    await settle();
    expect(identity).toHaveBeenCalledTimes(2);
  });

  it('asks when the window beside another gets focus, visible all along', async () => {
    const identity = answer(endpoint, () => json({ data: grace }));

    shown = 'beside';
    window.dispatchEvent(new Event('blur'));
    await settle();
    expect(identity).not.toHaveBeenCalled();
    shown = 'front';
    window.dispatchEvent(new Event('focus'));
    await settle();

    expect(identity).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledExactlyOnceWith(...startPageLoad);
  });

  it('asks again on a second return while the first answer is still out, which no longer counts', async () => {
    const first = later();
    const answers = [first.respond, () => json({ data: grace })];
    answer(endpoint, () => answers.shift()!());

    leaveTab();
    returnToTab();
    await settle();
    leaveTab();
    returnToTab();
    await settle();
    first.give(json({ data: ada }));
    await settle();

    expect(answers).toEqual([]);
    expect(navigate).toHaveBeenCalledExactlyOnceWith(...startPageLoad);
  });
});

describe('A visitor’s tab that comes back', () => {
  useScenario(academy);

  it.each(['/login', '/two-factor-authentication'])(
    'loads the home page from %s when someone has signed in meanwhile, and sends nothing',
    async (page) => {
      await useRouter().push(page);
      const { respond, give } = later();
      answer(endpoint, respond);
      const login = answer('/api/login', () => json({}), 'POST');
      const signedOut = vi.fn();
      onTestFinished(useNuxtApp().hook('sanctum:logout', signedOut));

      leaveTab();
      returnToTab();
      void useAuth().loginWithoutRedirect({ email: 'a@b.nl', password: 'x' });
      await settle();
      give(json({ data: ada }));
      await settle();

      const { redirect } = useRuntimeConfig().public.sanctum as {
        redirect: { onGuestOnly: string };
      };
      expect(navigate).toHaveBeenCalledExactlyOnceWith(
        redirect.onGuestOnly,
        startPageLoad[1],
      );
      expect(login).not.toHaveBeenCalled();
      expect(signedOut).not.toHaveBeenCalled();
    },
  );

  it('stays on the login page as a guest, and lets a sign-in go on', async () => {
    await useRouter().push('/login');
    const identity = answer(endpoint, unauthenticated);
    const login = answer(
      '/api/login',
      () => json({ two_factor: true }),
      'POST',
    );

    leaveTab();
    returnToTab();
    await useAuth().loginWithoutRedirect({ email: 'a@b.nl', password: 'x' });
    await settle();

    expect(identity).toHaveBeenCalledOnce();
    expect(login).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('asks nothing while this tab signs in itself', async () => {
    await useRouter().push('/login');
    const { respond, give } = later();
    answer('/api/login', respond, 'POST');
    const identity = answer(endpoint, () => json({ data: ada }));

    const signedIn = useAuth().loginWithoutRedirect({
      email: 'a@b.nl',
      password: 'x',
    });
    await settle();
    leaveTab();
    returnToTab();
    await settle();
    expect(identity).not.toHaveBeenCalled();

    give(json({}));
    await signedIn;
  });

  it('asks nothing itself while this tab reads the user of its own sign-in', async () => {
    await useRouter().push('/login');
    const { respond, give } = later();
    const identity = answer(endpoint, respond);

    const completed = useAuth().completeSignIn();
    await settle();
    leaveTab();
    returnToTab();
    await settle();
    expect(identity).toHaveBeenCalledOnce();

    give(json({ data: ada }));
    await expect(completed).resolves.toBe('/dashboard');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('asks nothing on a page that is not for guests only', async () => {
    const identity = answer(endpoint, () => json({ data: ada }));

    leaveTab();
    returnToTab();
    await settle();

    expect(identity).not.toHaveBeenCalled();
    expect(useSanctumAuth().user.value).toBeNull();
  });
});

describe('isSameUser', () => {
  const user = (fields: Record<string, unknown>) => ({ data: fields });

  it.each([
    ['the Academy and All-Access: uid', { uid: 'a' }, { uid: 'b' }, false],
    [
      'the Auditor: id',
      auditor.user({ id: 1 }),
      auditor.user({ id: 2 }),
      false,
    ],
    [
      'one account with a new address',
      { uid: 'a', email: 'a@example.com' },
      { uid: 'a', email: 'b@example.com' },
      true,
    ],
    [
      'an account without a uid: its id',
      { uid: null, id: '1', email: 'a@example.com' },
      { uid: null, id: '2', email: 'a@example.com' },
      false,
    ],
    [
      'a payload without a key: the address',
      { email: 'a@example.com' },
      { email: 'b@example.com' },
      false,
    ],
    ['nothing to compare by', { name: 'Ada' }, { name: 'Grace' }, true],
  ])('%s', (_, one, other, same) => {
    expect(isSameUser(user(one), user(other))).toBe(same);
  });
});

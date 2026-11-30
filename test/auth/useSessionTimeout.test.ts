import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime';
import {
  useCardanAuthConfig,
  useNuxtApp,
  useSanctumAuth,
  useSessionTimeout,
} from '#imports';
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

const SESSION = 'GET /api/v1/session';
const EXTEND = 'POST /api/v1/session/extend';

function status(
  remaining: number,
  fields: Partial<AuthSessionStatus> = {},
): { data: AuthSessionStatus } {
  return {
    data: {
      signed_in: true,
      kind: 'customer',
      timeout_seconds: 28800,
      remaining_seconds: remaining,
      warning_seconds: 120,
      ends_at_limit: true,
      ...fields,
    } as AuthSessionStatus,
  };
}

const SIGNED_OUT = {
  data: {
    signed_in: false,
    kind: null,
    timeout_seconds: null,
    remaining_seconds: 0,
    warning_seconds: null,
    ends_at_limit: null,
  },
};

let session: ReturnType<typeof useSessionTimeout>;

const Probe = defineComponent({
  setup() {
    session = useSessionTimeout();
    return () => h('div');
  },
});

async function mountProbe() {
  await mountSuspended(Probe);
  await flushPromises();
}

/** What nuxt-auth-sanctum does on a 401 from any request */
function loseUser() {
  useSanctumAuth().user.value = null;
}

/** What nuxt-auth-sanctum's logout() does after the API signed the user out */
async function signOut() {
  loseUser();
  await useNuxtApp().callHook('sanctum:logout');
}

describe('useSessionTimeout', () => {
  useScenario(academy);

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setInterval',
        'clearInterval',
        'setTimeout',
        'clearTimeout',
        'Date',
      ],
    });
    signIn(academy.user());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows no ended session when the first answer is already signed out', async () => {
    fortify({ [SESSION]: () => SIGNED_OUT });
    await mountProbe();

    expect(session.state.value).toBe('active');
  });

  it('says the session ended once a session it saw alive is gone', async () => {
    let signedIn = true;
    fortify({ [SESSION]: () => (signedIn ? status(130) : SIGNED_OUT) });
    await mountProbe();
    expect(session.state.value).toBe('active');

    signedIn = false;
    await vi.advanceTimersByTimeAsync(11_000);
    expect(session.state.value).toBe('expired');
  });

  it('warns when the time left reaches the warning, with the seconds left', async () => {
    fortify({ [SESSION]: () => status(90) });
    await mountProbe();

    expect(session.state.value).toBe('warning');
    expect(session.secondsLeft.value).toBe(90);

    await vi.advanceTimersByTimeAsync(5_000);
    expect(session.secondsLeft.value).toBe(85);
  });

  it('gives no warning while "remember me" would sign the user straight back in', async () => {
    fortify({ [SESSION]: () => status(90, { ends_at_limit: false }) });
    await mountProbe();

    expect(session.state.value).toBe('active');
  });

  it('stops asking on an API without the endpoint', async () => {
    fortify({ [SESSION]: refuse(404) });
    await mountProbe();

    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(requests(SESSION)).toHaveLength(1);
  });

  it('closes an open warning when the endpoint answers 404 from then on', async () => {
    let gone = false;
    fortify({
      [SESSION]: () => {
        if (gone) refuse(404)(undefined);
        return status(60);
      },
    });
    await mountProbe();
    expect(session.state.value).toBe('warning');

    gone = true;
    await vi.advanceTimersByTimeAsync(16_000);

    expect(session.state.value).toBe('active');
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(requests(SESSION)).toHaveLength(2);
  });

  it('asks again a minute after a failed request', async () => {
    let fails = true;
    fortify({
      [SESSION]: () => {
        if (fails) refuse(503)(undefined);
        return status(90);
      },
    });
    await mountProbe();
    expect(session.state.value).toBe('active');

    fails = false;
    await vi.advanceTimersByTimeAsync(61_000);
    expect(requests(SESSION)).toHaveLength(2);
    expect(session.state.value).toBe('warning');
  });

  it.each([
    ['session', { session: false }],
    ['sessionExtend', { sessionExtend: false }],
  ] as const)(
    'sends nothing with endpoints.%s set to false',
    async (_, endpoints) => {
      Object.assign(useCardanAuthConfig().endpoints, endpoints);
      fortify({});
      await mountProbe();

      await vi.advanceTimersByTimeAsync(10 * 60_000);
      expect(await session.extend()).toBe(false);
      expect(session.state.value).toBe('active');
    },
  );

  it('plans by the clock, so a computer that slept still warns on time', async () => {
    fortify({ [SESSION]: () => status(3600) });
    await mountProbe();
    expect(requests(SESSION)).toHaveLength(1);

    vi.setSystemTime(Date.now() + 3600_000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(requests(SESSION)).toHaveLength(2);
  });

  it('shows no ended session after signing out', async () => {
    fortify({ [SESSION]: () => status(3600) });
    await mountProbe();

    await signOut();
    await vi.advanceTimersByTimeAsync(2 * 3600_000);
    expect(session.state.value).toBe('active');
    expect(requests(SESSION)).toHaveLength(1);
  });

  it('closes an open warning when the user signs out', async () => {
    fortify({ [SESSION]: () => status(60) });
    await mountProbe();
    expect(session.state.value).toBe('warning');

    await signOut();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(session.state.value).toBe('active');
    expect(requests(SESSION)).toHaveLength(1);
  });

  it('stops asking when the user is gone without a sign-out, and shows the end on end()', async () => {
    fortify({ [SESSION]: () => status(60) });
    await mountProbe();
    expect(session.state.value).toBe('warning');

    loseUser();
    await flushPromises();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(requests(SESSION)).toHaveLength(1);

    session.end();
    expect(session.state.value).toBe('expired');
  });

  it('starts again after the next sign-in', async () => {
    fortify({ [SESSION]: () => status(60) });
    await mountProbe();
    await signOut();

    signIn(academy.user());
    await flushPromises();

    expect(requests(SESSION)).toHaveLength(2);
    expect(session.state.value).toBe('warning');
  });

  it('extends once, and keeps the last time of a warning that closes', async () => {
    fortify({
      [SESSION]: () => status(60),
      [EXTEND]: () => status(8 * 3600),
    });
    await mountProbe();
    expect(session.state.value).toBe('warning');
    expect(session.secondsLeft.value).toBe(60);

    const first = session.extend();
    expect(session.extending.value).toBe(true);
    expect(await session.extend()).toBe(false);
    expect(await first).toBe(true);

    expect(requests(EXTEND)).toHaveLength(1);
    expect(session.extending.value).toBe(false);
    expect(session.state.value).toBe('active');
    expect(session.secondsLeft.value).toBe(60);
  });

  it('shows an extend refused because the session ended as the end, not as an error', async () => {
    let signedIn = true;
    fortify({
      [SESSION]: () => (signedIn ? status(60) : SIGNED_OUT),
      [EXTEND]: () => {
        signedIn = false;
        return refuse(401, { message: 'Unauthenticated.' })(undefined);
      },
    });
    await mountProbe();

    expect(await session.extend()).toBe(false);
    expect(session.state.value).toBe('expired');
    expect(session.errorData.value).toBeUndefined();
  });

  it('drops the error of a refused extend once the session has ended', async () => {
    let signedIn = true;
    fortify({
      [SESSION]: () => (signedIn ? status(60) : SIGNED_OUT),
      [EXTEND]: refuse(503, { message: 'Service Unavailable' }),
    });
    await mountProbe();
    await session.extend();
    expect(session.errorData.value?.message).toBe('Service Unavailable');

    signedIn = false;
    await vi.advanceTimersByTimeAsync(16_000);

    expect(session.state.value).toBe('expired');
    expect(session.errorData.value).toBeUndefined();
  });

  it('drops the error of a refused extend on end(), as after a 401 elsewhere', async () => {
    fortify({
      [SESSION]: () => status(60),
      [EXTEND]: refuse(503, { message: 'Service Unavailable' }),
    });
    await mountProbe();
    await session.extend();
    expect(session.errorData.value?.message).toBe('Service Unavailable');

    session.end();

    expect(session.state.value).toBe('expired');
    expect(session.errorData.value).toBeUndefined();
  });

  it('shows any other refusal of the extend, and the warning stays', async () => {
    fortify({
      [SESSION]: () => status(60),
      [EXTEND]: refuse(503, { message: 'Service Unavailable' }),
    });
    await mountProbe();

    expect(await session.extend()).toBe(false);
    expect(session.state.value).toBe('warning');
    expect(session.errorData.value?.message).toBe('Service Unavailable');
  });
});

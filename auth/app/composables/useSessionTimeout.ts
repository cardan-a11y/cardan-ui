const WARNING_POLL_SECONDS = 15;

const RETRY_AFTER_FAILURE_SECONDS = 60;

const TICK_MS = 1000;

const COUNTDOWN_TICK_MS = 250;

/**
 * The session's time limit (WCAG 2.2.1), read from `cardanAuth.endpoints.session`:
 * `warning` shortly before the API ends the session, `expired` once a session
 * it saw alive has ended. Reading the status is no activity; only the user
 * extends, with `extend()`. No warning while `ends_at_limit` is false, none
 * after a sign-out, and nothing at all without both endpoints or on an API
 * that answers 404. `SessionTimeoutDialog` calls it; call it once.
 */
export function useSessionTimeout() {
  const { client, isAuthenticated } = useAuth();
  const config = useCardanAuthConfig();
  const { run, loading: extending, errorData } = useApiAction();

  const state = ref<'active' | 'warning' | 'expired'>('active');
  const secondsLeft = ref(0);

  let endsAt = 0;
  let nextCheckAt = Infinity;
  let seenSignedIn = false;
  let latestRequest = 0;

  const endpoints = () => {
    const { session, sessionExtend } = config.endpoints;
    return session && sessionExtend ? { session, sessionExtend } : undefined;
  };

  const { pause, resume } = useIntervalFn(
    tick,
    () => (state.value === 'warning' ? COUNTDOWN_TICK_MS : TICK_MS),
    { immediate: false },
  );

  function tick() {
    const now = Date.now();

    if (state.value === 'warning') {
      secondsLeft.value = Math.max(0, Math.ceil((endsAt - now) / 1000));
    }

    if (now >= nextCheckAt) void check();
  }

  function apply(status: AuthSessionStatus) {
    const now = Date.now();

    if (!status.signed_in) {
      if (seenSignedIn) state.value = 'expired';
      stop();
      return;
    }

    seenSignedIn = true;

    const untilWarning = status.remaining_seconds - status.warning_seconds;
    const warns = untilWarning <= 0 && status.ends_at_limit;

    endsAt = now + status.remaining_seconds * 1000;
    state.value = warns ? 'warning' : 'active';

    if (warns) secondsLeft.value = status.remaining_seconds;

    const untilCheck =
      untilWarning > 0
        ? untilWarning
        : Math.max(2, Math.min(status.remaining_seconds, WARNING_POLL_SECONDS));

    nextCheckAt = now + untilCheck * 1000;
  }

  async function check() {
    const urls = endpoints();
    if (!urls) return stop();

    const request = ++latestRequest;
    nextCheckAt = Infinity;

    try {
      const { data } = await client<{ data: AuthSessionStatus }>(urls.session);

      if (request === latestRequest) apply(data);
    } catch (error) {
      if (request !== latestRequest) return;

      if (responseStatus(error) === 404) {
        stop();
        return;
      }

      const wait =
        state.value === 'warning'
          ? WARNING_POLL_SECONDS
          : RETRY_AFTER_FAILURE_SECONDS;

      nextCheckAt = Date.now() + wait * 1000;
    }
  }

  /**
   * Extends the session; resolves whether it did. A refusal shows in
   * `errorData`, unless the session has ended: `state` says so then.
   */
  async function extend() {
    const urls = endpoints();
    if (!urls) return false;

    const result = await run(() =>
      client<{ data: AuthSessionStatus }>(urls.sessionExtend, {
        method: 'POST',
      }),
    );

    if (result.ok) {
      latestRequest++;
      apply(result.data.data);
      return true;
    }

    if ('error' in result) {
      clearTimeout(confirmEndTimer);
      if (isAuthenticated.value) resume();
      await check();
      if (state.value === 'expired') errorData.value = undefined;
    }

    return false;
  }

  function start() {
    seenSignedIn = false;
    state.value = 'active';
    if (!endpoints()) return;

    resume();
    void check();
  }

  function stop() {
    latestRequest++;
    nextCheckAt = Infinity;
    pause();
  }

  /** The user is gone during the warning without a sign-out, such as after a 401 */
  async function confirmEnd() {
    if (!seenSignedIn || extending.value) return;

    await check();
    if (state.value !== 'expired') {
      stop();
      state.value = 'active';
    }
  }

  let confirmEndTimer: ReturnType<typeof setTimeout> | undefined;

  watch(isAuthenticated, (signedIn) => {
    clearTimeout(confirmEndTimer);
    if (signedIn) return start();

    const warned = state.value === 'warning';
    stop();
    // nuxt-auth-sanctum's logout() fires `sanctum:logout` in the task that empties the
    // user; test/browser/session.spec.ts fails once it does not
    if (warned) confirmEndTimer = setTimeout(confirmEnd);
  });

  const unhookLogout = useNuxtApp().hook('sanctum:logout', () => {
    seenSignedIn = false;
    stop();
    state.value = 'active';
  });

  onMounted(() => {
    if (isAuthenticated.value) start();
  });

  onBeforeUnmount(() => {
    clearTimeout(confirmEndTimer);
    unhookLogout();
    stop();
  });

  return {
    state: readonly(state),
    secondsLeft: readonly(secondsLeft),
    extending,
    errorData,
    extend,
  };
}

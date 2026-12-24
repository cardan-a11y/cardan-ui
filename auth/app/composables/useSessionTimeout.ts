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
 * that answers 404 (a warning open at that point closes).
 * `SessionTimeoutDialog` calls it; call it once.
 */
export function useSessionTimeout() {
  const { client, isAuthenticated } = useAuth();
  const config = useCardanAuthConfig();
  const { run, loading: extending, errorData } = useApiAction();
  const { endedSessionCleanUp, cleanUpEndedSession } = useUserCleanUp();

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
      stop();
      if (seenSignedIn) {
        showEnded();
        void cleanUpEndedSession();
      }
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
        // The endpoint is gone: an open warning closes, as its dialog has no other way out
        stop();
        if (state.value === 'warning') state.value = 'active';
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
      if (isAuthenticated.value) resume();
      await check();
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

  function showEnded() {
    state.value = 'expired';
    errorData.value = undefined;
  }

  /** Shows the session as ended, as after a 401 elsewhere, and stops asking */
  function end() {
    stop();
    showEnded();
  }

  watch(isAuthenticated, (signedIn) => (signedIn ? start() : stop()));

  const unhookLogout = useNuxtApp().hook('sanctum:logout', () => {
    // An ended session's own clean-up: the dialog that says it stays
    if (endedSessionCleanUp.value === 'running') return;

    stop();
    state.value = 'active';
  });

  onMounted(() => {
    if (isAuthenticated.value) start();
  });

  onBeforeUnmount(() => {
    unhookLogout();
    stop();
  });

  return {
    state: readonly(state),
    secondsLeft: readonly(secondsLeft),
    extending,
    errorData,
    extend,
    end,
  };
}

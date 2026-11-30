const STEP_ENDPOINTS = [
  'signInState',
  'signInEmail',
  'signInFirstTime',
  'signInPasswordStep',
  'signInRestart',
] as const;

function isSignInState(value: unknown): value is SignInState {
  const step = (value as SignInState | null)?.step;
  return step === 'email' || step === 'password' || step === 'first_time';
}

/** The `data` of a sign-in-state answer, also on the 409 of a step the session is not on. */
function stateFrom(error: unknown): SignInState | null {
  const source = error as {
    status?: number;
    data?: { data?: unknown };
  } | null;
  if (source?.status !== 409) return null;
  const data = source.data?.data;
  return isSignInState(data) ? data : null;
}

/**
 * The sign-in in steps, the address first, on the five `signIn*` endpoints of
 * `cardanAuth`: where the visitor's session stands and the calls that move it.
 * The password itself goes to the Sanctum login endpoint, as in one step.
 * Each call answers the new state; a refusal throws.
 */
export function useSignInSteps() {
  const { client } = useAuth();
  const { endpoints } = useCardanAuthConfig();
  const sanctumEndpoints = useSanctumConfig().endpoints;

  /** Whether the app signs in in steps: all five endpoints set. */
  const enabled = computed(() =>
    STEP_ENDPOINTS.every((key) => !!endpoints[key]),
  );

  const state = ref<SignInState | null>(null);

  async function call(
    key: (typeof STEP_ENDPOINTS)[number],
    method: 'GET' | 'POST',
    body?: Record<string, unknown>,
  ) {
    try {
      const answer = await client<{ data: SignInState }>(
        endpoints[key] as string,
        { method, body },
      );
      if (!isSignInState(answer?.data)) throw new Error('No sign-in state');
      state.value = answer.data;
    } catch (error) {
      // The session is on another step than the call: go where it is
      const current = stateFrom(error);
      if (!current) throw error;
      state.value = current;
    }
  }

  /** Where the session stands; the CSRF cookie first, as the steps live in the session. */
  async function load() {
    if (sanctumEndpoints.csrf) await client(sanctumEndpoints.csrf);
    await call('signInState', 'GET');
  }

  return {
    enabled,
    state,
    load,
    submitEmail: (email: string) => call('signInEmail', 'POST', { email }),
    sendFirstTimeLink: () => call('signInFirstTime', 'POST'),
    toPasswordStep: () => call('signInPasswordStep', 'POST'),
    restart: () => call('signInRestart', 'POST'),
  };
}

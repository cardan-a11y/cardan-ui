const IDENTITY_TIMEOUT_MS = 10_000;

type Identity = { data: AuthUser };

// Not ofetch's `timeout` (1.x), whose timer stops at the headers: a body that
// stalls would keep `$identityReady` pending
export const identitySignal = () => AbortSignal.timeout(IDENTITY_TIMEOUT_MS);

/** One request for the user; an API error is an answer, no answer throws */
export function requestIdentity(endpoint: string, signal = identitySignal()) {
  return useSanctumClient().raw<Identity>(endpoint, {
    ignoreResponseError: true,
    signal,
  });
}

/** The user in the answer; `undefined` for an API error or a body that is no payload */
export function answeredIdentity(
  response: Awaited<ReturnType<typeof requestIdentity>>,
): Identity | undefined {
  const data = response._data;
  return response.ok && data && typeof data === 'object' ? data : undefined;
}

/**
 * Asks the API once for the user, unless someone else has loaded one, and
 * never throws: without an answer the app goes on with a guest.
 */
export async function loadIdentity(): Promise<void> {
  try {
    const config = useSanctumConfig();
    const user = useSanctumUser<Identity>();
    if (user.value !== null || !config.endpoints.user) return;

    const identity = answeredIdentity(
      await requestIdentity(config.endpoints.user),
    );
    if (identity && user.value === null) user.value = identity;
  } catch {
    // A failed or timed-out request: a guest
  }
}

// In place of nuxt-auth-sanctum's initial request, which would cache one visitor's profile in a
// page; after the module's plugin, as module plugins come first (test/auth/identity.test.ts).
export default defineNuxtPlugin({
  name: 'cardan-auth:identity',
  setup() {
    if (!useSanctumClient()) {
      throw new Error(
        "[cardan-auth] The identity plugin ran before nuxt-auth-sanctum's: no Sanctum client.",
      );
    }
    return { provide: { identityReady: loadIdentity() } };
  },
});

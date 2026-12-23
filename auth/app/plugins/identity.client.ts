type Identity = { data: AuthUser };

// Not ofetch's `timeout` (1.x), whose timer stops at the headers: a body that
// stalls would keep `$identityReady` pending
export const identitySignal = (
  timeout = useCardanAuthConfig().identityTimeout,
) => AbortSignal.timeout(timeout);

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

/** Whether an answer without a user leaves open who asked; any other refusal is a guest */
const leavesUserOpen = ({ ok, status }: { ok: boolean; status: number }) =>
  ok || status >= 500 || status === 408 || status === 429;

/**
 * Asks the API once for the user, unless someone else has loaded one, and
 * never throws: `useAuth().isIdentityUnknown` tells a guest from no answer.
 */
export async function loadIdentity(): Promise<void> {
  const user = useSanctumUser<Identity>();
  const unknown = useIdentityUnknown();

  try {
    const { endpoints } = useSanctumConfig();
    if (user.value !== null || !endpoints.user) return;

    const response = await requestIdentity(endpoints.user);
    if (user.value !== null) return;

    const identity = answeredIdentity(response);
    if (identity) user.value = identity;
    unknown.value = !identity && leavesUserOpen(response);
  } catch {
    unknown.value = user.value === null;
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

    const unknown = useIdentityUnknown();
    watch(
      useSanctumUser(),
      (user) => {
        if (user) unknown.value = false;
      },
      { flush: 'sync' },
    );

    return { provide: { identityReady: loadIdentity() } };
  },
});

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

/**
 * Asks the API once for the user, unless someone else has loaded one, and
 * never throws: `useAuth().isIdentityUnknown` tells a guest from no answer.
 * A sign-in that was still waiting for this user is completed, and what the
 * tab kept of an earlier user is cleaned up first, once `ready`.
 */
export async function loadIdentity(
  ready?: () => Promise<unknown>,
): Promise<void> {
  const user = useSanctumUser<Identity>();
  const unknown = useIdentityUnknown();
  const { finishPendingSignIn } = usePendingSignIn();
  const { cleanUpRememberedUser } = useUserCleanUp();

  try {
    const { endpoints } = useSanctumConfig();
    if (user.value !== null || !endpoints.user) return;

    const response = await requestIdentity(endpoints.user);
    if (user.value !== null) return;

    const identity = answeredIdentity(response);
    const leftOpen =
      !identity && (response.ok || isIdentityLeftOpen(response.status));
    if (!leftOpen) {
      await cleanUpRememberedUser(identity, ready);
      if (user.value !== null) return;
    }

    if (identity) user.value = identity;
    unknown.value = leftOpen;
    if (!leftOpen) await finishPendingSignIn();
  } catch {
    unknown.value = user.value === null;
  }
}

// In place of nuxt-auth-sanctum's initial request, which would cache one visitor's profile in a
// page; after the module's plugin, as module plugins come first (test/auth/identity.test.ts).
export default defineNuxtPlugin({
  name: 'cardan-auth:identity',
  setup(nuxtApp) {
    if (!useSanctumClient()) {
      throw new Error(
        "[cardan-auth] The identity plugin ran before nuxt-auth-sanctum's: no Sanctum client.",
      );
    }

    const unknown = useIdentityUnknown();
    const mfaStatusUnknown = useMfaStatusUnknown();
    watch(
      useSanctumUser(),
      (user) => {
        mfaStatusUnknown.value = false;
        if (!user) return;
        unknown.value = false;
        rememberUser(user);
      },
      { flush: 'sync' },
    );

    const { identityTimeout } = useCardanAuthConfig();
    const pluginsRun = new Promise<void>((resolve) => {
      // Not a hook on it: the router's own waits there for the first page, which waits for the user
      nuxtApp.hooks.beforeEach(({ name }) => {
        if (name === 'app:created') resolve();
      });
    });
    // The app's plugins hook `sanctum:logout`; limited, for one that awaits `$identityReady` itself
    const ready = () =>
      Promise.race([
        pluginsRun,
        new Promise((resolve) => setTimeout(resolve, identityTimeout)),
      ]);

    return { provide: { identityReady: loadIdentity(ready) } };
  },
});

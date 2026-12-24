import type { RouteLocationNormalized } from 'vue-router';

/**
 * nuxt-auth-sanctum's client and identity, plus the login helpers the MFA
 * flow needs. `user` is typed by the global `AuthUser`, which each app augments.
 */
export function useAuth() {
  const nuxtApp = useNuxtApp();
  const client = useSanctumClient();
  const config = useSanctumConfig();
  const settings = useCardanAuthConfig();
  const send = useSignInClient();
  const identityUnknown = useIdentityUnknown();
  const signInsUnderWay = useSignInsUnderWay();

  const { user, isAuthenticated, init, login, logout } = useSanctumAuth<{
    data: AuthUser;
  }>();

  const signOuts = useState('cardan-auth:sign-outs', () => 0);
  const { pendingSignIn, announceSignIn } = usePendingSignIn();
  const { cleanUpRememberedUser } = useUserCleanUp();

  // Not declared on `AuthUser`: it would clash with an app's own required `name`
  const userName = computed(
    () => (user.value?.data as { name?: string } | undefined)?.name,
  );

  const userInitials = computed(() => nameInitials(userName.value));

  /**
   * Posts the credentials without fetching the identity or redirecting, as a
   * pending second factor needs; `completeSignIn()` ends an accepted sign-in.
   */
  async function loginWithoutRedirect(credentials: LoginCredentials) {
    if (!config.endpoints.login) {
      throw new Error('`sanctum.endpoints.login` is not configured');
    }

    return await send<LoginResponse>(config.endpoints.login, {
      method: 'POST',
      body: credentials,
    });
  }

  /**
   * Where a completed sign-in goes, by nuxt-auth-sanctum's rules: the requested
   * route when `keepRequestedRoute` is on and it is a path of this app, else
   * `onLogin`; `false` when the app opted out. Route middleware passes `to`.
   */
  function loginRedirectTarget(
    route: RouteLocationNormalized = useRoute(),
  ): string | false {
    if (config.redirect.keepRequestedRoute) {
      const requested = appPath(route.query.redirect);
      if (requested) return requested;
    }

    return config.redirect.onLogin ?? '/';
  }

  /**
   * Reads the user again, as nuxt-auth-sanctum's own does, within
   * `cardanAuth.identityTimeout`; throws, with the user as it was, when the
   * API does not answer one.
   */
  async function refreshIdentity(): Promise<void> {
    // nuxt-auth-sanctum 3.2.0's `refreshIdentity()` takes no signal: this is its body with one,
    // until it takes fetch options as `logout()` does; test/auth/sanctumLimits.test.ts pins both
    const identity = await client<{ data: AuthUser }>(config.endpoints.user!, {
      signal: AbortSignal.timeout(settings.identityTimeout),
    });
    if (!identity || typeof identity !== 'object') {
      throw new Error('The identity endpoint answered without a user');
    }

    await cleanUpRememberedUser(identity);
    user.value = identity;
    await nuxtApp.callHook('sanctum:refresh');
  }

  /**
   * The steps after the API accepted a sign-in, by password, challenge or
   * reset: refreshes the identity, fires `sanctum:login`, sets the MFA setup
   * reminder (not with `secondFactor`, after the challenge) and forgets the
   * typed address once the next page has rendered. Returns where to go on:
   * `loginRedirectTarget()`, or `/unreachable` on the way there when the API
   * does not say who the user is (`isIdentityUnknown`), where the first answer
   * completes the sign-in. Throws when the API refuses the identity.
   */
  async function completeSignIn(
    route: RouteLocationNormalized = useRoute(),
    { secondFactor = false } = {},
  ): Promise<string | false> {
    const target = loginRedirectTarget(route);
    pendingSignIn.value = null;

    // Not at once: the form still shows it, and a password manager reads it, as it leaves
    const forgetAddress = () =>
      nuxtApp.hooks.hookOnce('page:finish', () => {
        nuxtApp.runWithContext(() => (useLoginEmail().value = ''));
      });

    signInsUnderWay.value++;
    try {
      await refreshIdentity();
    } catch (error) {
      if (user.value || !isIdentityLeftOpen(responseStatus(error))) throw error;

      identityUnknown.value = true;
      pendingSignIn.value = { secondFactor };
      forgetAddress();
      return unreachableLocation(target || startPage());
    } finally {
      signInsUnderWay.value--;
    }

    await announceSignIn(secondFactor);
    forgetAddress();
    return target;
  }

  // nuxt-auth-sanctum 3.2.0's `logout()` throws on a 401 before its hook and redirect:
  // this is its cookie-mode remainder, until a release that signs out on a 401
  async function leaveAfterSignOut() {
    const target = config.redirect.onLogout;
    const { path } = nuxtApp.$router.currentRoute.value;
    if (!target || isSamePath(path, target)) return;

    await nuxtApp.callHook('sanctum:redirect', target);
    await nuxtApp.runWithContext(() => navigateTo(target));
  }

  /**
   * Signs out, also of a session the API has already ended (a 401) and for a
   * guest: `sanctum:logout` fires and the app goes to `redirect.onLogout`, as
   * after nuxt-auth-sanctum's `logout()`. Throws any other refusal, signed in.
   * With `stay` the app stays on the page it is on.
   */
  async function signOut({ stay = false } = {}) {
    signOuts.value++;

    try {
      if (isAuthenticated.value) {
        try {
          if (!stay) {
            await logout();
            return;
          }
          await send(config.endpoints.logout!, { method: 'POST' });
        } catch (error) {
          if (!isUnauthenticated(error)) throw error;
        }
        user.value = null;
      }

      await nuxtApp.callHook('sanctum:logout');
      if (!stay) await leaveAfterSignOut();
    } finally {
      signOuts.value--;
    }
  }

  return {
    client,
    user,
    userName,
    userInitials,
    isAuthenticated,
    /** No user, and the API did not say it is a guest: no answer in time, or a server error */
    isIdentityUnknown: readonly(identityUnknown),
    init,
    login,
    loginWithoutRedirect,
    logout,
    signOut,
    refreshIdentity,
    loginRedirectTarget,
    completeSignIn,
  };
}

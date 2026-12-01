import type { RouteLocationNormalized } from 'vue-router';

/**
 * nuxt-auth-sanctum's client and identity, plus the login helpers the MFA
 * flow needs. `user` is typed by the global `AuthUser`, which each app augments.
 */
export function useAuth() {
  const nuxtApp = useNuxtApp();
  const client = useSanctumClient();
  const config = useSanctumConfig();

  const { user, isAuthenticated, init, login, logout, refreshIdentity } =
    useSanctumAuth<{ data: AuthUser }>();

  const signOuts = useState('cardan-auth:sign-outs', () => 0);

  // Not declared on `AuthUser`: it would clash with an app's own required `name`
  const userName = computed(
    () => (user.value?.data as { name?: string } | undefined)?.name,
  );

  /**
   * The first letters of the first and the last word that start with a
   * letter: "Jan van Dam" is "JD", "Gemeente Duinhaven (demo)" is "GD".
   */
  const userInitials = computed(() => {
    const letters = (userName.value ?? '')
      .split(/\s+/)
      .map((word) => word.match(/^\p{L}/u)?.[0])
      .filter((letter): letter is string => letter !== undefined);
    if (!letters.length) return undefined;

    return letters.length > 1 ? letters[0]! + letters.at(-1)! : letters[0]!;
  });

  /**
   * Posts the credentials without fetching the identity or redirecting, as a
   * pending second factor needs; `completeSignIn()` ends an accepted sign-in.
   */
  async function loginWithoutRedirect(credentials: LoginCredentials) {
    if (!config.endpoints.login) {
      throw new Error('`sanctum.endpoints.login` is not configured');
    }

    return await client<LoginResponse>(config.endpoints.login, {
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
      const requested = route.query.redirect;

      if (typeof requested === 'string' && requested.startsWith('/')) {
        const base = 'http://localhost';
        const url = new URL(requested, base);

        let decoded: string;
        try {
          decoded = decodeURIComponent(url.pathname);
        } catch {
          decoded = '//';
        }

        if (url.origin === base && !/^\/\s*[/\\]/.test(decoded)) {
          return url.pathname + url.search + url.hash;
        }
      }
    }

    return config.redirect.onLogin ?? '/';
  }

  /**
   * The steps after the API accepted a sign-in, by password, challenge or
   * reset: refreshes the identity, fires `sanctum:login`, sets the MFA setup
   * reminder (not with `secondFactor`, after the challenge) and forgets the
   * typed address once the next page has rendered. Returns where to go on
   * (`loginRedirectTarget()`); throws when the identity cannot be read.
   */
  async function completeSignIn(
    route: RouteLocationNormalized = useRoute(),
    { secondFactor = false } = {},
  ): Promise<string | false> {
    const target = loginRedirectTarget(route);

    await refreshIdentity();
    await nuxtApp.callHook('sanctum:login');

    if (!secondFactor) {
      nuxtApp.runWithContext(() => useMfaSetupReminder().remindMfaSetup());
    }
    // Not at once: the form still shows it, and a password manager reads it, as it leaves
    nuxtApp.hooks.hookOnce('page:finish', () => {
      nuxtApp.runWithContext(() => (useLoginEmail().value = ''));
    });

    return target;
  }

  // nuxt-auth-sanctum 3.1.5's `logout()` throws on a 401 before its hook and redirect:
  // this is its cookie-mode remainder, until a release that signs out on a 401
  async function leaveAfterSignOut() {
    const target = config.redirect.onLogout;
    const { path } = nuxtApp.$router.currentRoute.value;
    const here = path.length > 1 ? path.replace(/\/$/, '') : path;
    if (!target || here === target) return;

    await nuxtApp.callHook('sanctum:redirect', target);
    await nuxtApp.runWithContext(() => navigateTo(target));
  }

  /**
   * Signs out, also of a session the API has already ended (a 401) and for a
   * guest: `sanctum:logout` fires and the app goes to `redirect.onLogout`, as
   * after nuxt-auth-sanctum's `logout()`. Throws any other refusal, signed in.
   */
  async function signOut() {
    signOuts.value++;

    try {
      if (isAuthenticated.value) {
        try {
          await logout();
          return;
        } catch (error) {
          if (!isUnauthenticated(error)) throw error;
          user.value = null;
        }
      }

      await nuxtApp.callHook('sanctum:logout');
      await leaveAfterSignOut();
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

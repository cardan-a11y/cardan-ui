import type { NuxtApp } from '#app';

// Throws where site data is blocked: the message is then lost with the page load
function storage<T>(use: (store: Storage) => T): T | undefined {
  try {
    return use(sessionStorage);
  } catch {
    return undefined;
  }
}

// Unless a handler says it (SessionTimeoutDialog), a full load of the login page tells it
async function endSession(nuxtApp: NuxtApp) {
  const ended = { announced: false };
  await nuxtApp.callHook('cardan-auth:session-ended', ended);
  if (ended.announced) return;

  await nuxtApp.runWithContext(async () => {
    useMfaSetupReminder().dismissMfaSetup();

    const { onAuthOnly, keepRequestedRoute } = useSanctumConfig().redirect;
    const { path, fullPath } = nuxtApp.$router.currentRoute.value;

    if (!onAuthOnly || path === onAuthOnly) {
      showSessionEnded(nuxtApp);
      return;
    }

    storage((store) => store.setItem(SESSION_ENDED_STORAGE, '1'));
    await navigateTo(
      signInAgainLocation(onAuthOnly, {
        from: fullPath,
        keepRoute: keepRequestedRoute,
        locale: nuxtApp.$i18n.locale.value,
      }),
      { external: true },
    );
  });
}

function showSessionEnded(nuxtApp: NuxtApp) {
  nuxtApp.runWithContext(() =>
    useToast().createToast({
      label: nuxtApp.$i18n.t('session.ended'),
      color: 'orange',
    }),
  );
}

/** After that page load: the message once the page has rendered, then forgotten */
export function announceEndedSession(nuxtApp: NuxtApp) {
  if (!storage((store) => store.getItem(SESSION_ENDED_STORAGE))) return;

  storage((store) => store.removeItem(SESSION_ENDED_STORAGE));
  nuxtApp.hooks.hookOnce('page:finish', () => showSessionEnded(nuxtApp));
}

export default defineNuxtPlugin({
  name: 'cardan-auth:session-ended',

  setup(nuxtApp) {
    const { user } = useSanctumAuth();
    const signOuts = useState('cardan-auth:sign-outs', () => 0);
    let pending: ReturnType<typeof setTimeout> | undefined;

    announceEndedSession(nuxtApp as NuxtApp);

    // nuxt-auth-sanctum's logout() fires `sanctum:logout` in the task that empties the user (its
    // `sanctum:error:response` cannot tell a sign-out's 401); test/auth/sessionEnded.test.ts pins it
    watch(
      user,
      (now, before) => {
        if (before && now === null && !signOuts.value) {
          pending = setTimeout(() => endSession(nuxtApp as NuxtApp));
        }
      },
      { flush: 'sync' },
    );

    nuxtApp.hook('sanctum:logout', () => clearTimeout(pending));
  },
});

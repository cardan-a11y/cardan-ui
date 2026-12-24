import type { NuxtApp } from '#app';

// Unless a handler says it (SessionTimeoutDialog), a full load of the login page tells it
async function endSession(nuxtApp: NuxtApp) {
  const ended = { announced: false };
  await nuxtApp.callHook('cardan-auth:session-ended', ended);

  // Before the message is stored: a sign-out's clean-up removes one
  await nuxtApp.runWithContext(() => useUserCleanUp().cleanUpEndedSession());
  if (ended.announced) return;

  await nuxtApp.runWithContext(async () => {
    const { onAuthOnly, keepRequestedRoute } = useSanctumConfig().redirect;
    const { path, fullPath } = nuxtApp.$router.currentRoute.value;

    if (!onAuthOnly || isSamePath(path, onAuthOnly)) {
      showSessionEnded(nuxtApp);
      return;
    }

    tabStorage((store) => store.setItem(SESSION_ENDED_STORAGE, '1'));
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
  if (!tabStorage((store) => store.getItem(SESSION_ENDED_STORAGE))) return;

  tabStorage((store) => store.removeItem(SESSION_ENDED_STORAGE));
  nuxtApp.hooks.hookOnce('page:finish', () => showSessionEnded(nuxtApp));
}

export default defineNuxtPlugin({
  name: 'cardan-auth:session-ended',

  setup(nuxtApp) {
    const { user } = useSanctumAuth();
    const signOuts = useState('cardan-auth:sign-outs', () => 0);
    const { endedSessionCleanUp } = useUserCleanUp();
    let pending: ReturnType<typeof setTimeout> | undefined;

    announceEndedSession(nuxtApp as NuxtApp);

    // nuxt-auth-sanctum's logout() fires `sanctum:logout` in the task that empties the user (its
    // `sanctum:error:response` cannot tell a sign-out's 401); test/auth/sessionEnded.test.ts pins it
    watch(
      user,
      (now, before) => {
        if (now && !before) endedSessionCleanUp.value = null;
        if (before && now === null && !signOuts.value) {
          pending = setTimeout(() => endSession(nuxtApp as NuxtApp));
        }
      },
      { flush: 'sync' },
    );

    nuxtApp.hook('sanctum:logout', () => clearTimeout(pending));
  },
});

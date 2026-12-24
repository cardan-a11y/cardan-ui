import {
  answeredIdentity,
  identitySignal,
  requestIdentity,
} from './identity.client';

type Outcome = 'unchanged' | 'ended';

export default defineNuxtPlugin({
  name: 'cardan-auth:identity-return',

  setup(nuxtApp) {
    const user = useSanctumUser<{ data: AuthUser }>();
    const { endpoints, redirect } = useSanctumConfig();
    const settings = useCardanAuthConfig();
    const { cleanUp } = useUserCleanUp();
    const signInsUnderWay = useSignInsUnderWay();

    let asksOnReturn = document.hidden || !document.hasFocus();
    let askedThisReturn = false;
    let reading: Promise<Outcome> | undefined;
    let latestSignal: AbortSignal | undefined;

    async function read(
      endpoint: string,
      signal: AbortSignal,
    ): Promise<Outcome> {
      const before = user.value;

      try {
        const response = await nuxtApp.runWithContext(() =>
          requestIdentity(endpoint, signal),
        );
        const signedInOrOut = !user.value !== !before;
        if (signal !== latestSignal || signedInOrOut) return 'unchanged';

        if (!before) {
          return answeredIdentity(response) ? leaveGuestPage() : 'unchanged';
        }

        if (response.status === 401) {
          user.value = null;
          return 'ended';
        }

        const identity = answeredIdentity(response);
        if (!identity || isSameUser(before, identity)) return 'unchanged';
      } catch {
        return 'unchanged';
      }

      return loadAsNewUser();
    }

    async function loadAsNewUser(): Promise<never> {
      await cleanUp();

      // Not this address, which can be the previous user's alone
      return loadPage(await nuxtApp.runWithContext(startPage));
    }

    /** Where nuxt-auth-sanctum's middleware sends a signed-in visitor of a page for guests */
    async function leaveGuestPage(): Promise<never> {
      return loadPage(
        redirect.onGuestOnly || (await nuxtApp.runWithContext(startPage)),
      );
    }

    /** Replaced, so Back does not lead to this address either; what waits for `read()` is never sent */
    async function loadPage(path: string): Promise<never> {
      await nuxtApp.runWithContext(() =>
        navigateTo(path, { external: true, replace: true }),
      );
      return new Promise<never>(() => {});
    }

    function isOnGuestPage() {
      const { path, meta } = nuxtApp.$router.currentRoute.value;
      return (
        meta.sanctum?.guestOnly === true ||
        (!!redirect.onAuthOnly && isSamePath(path, redirect.onAuthOnly))
      );
    }

    /** A guest only on a page for guests, and not while this tab signs in itself */
    const hasToAsk = () =>
      !!user.value || (isOnGuestPage() && !signInsUnderWay.value);

    function leave() {
      asksOnReturn = true;
      askedThisReturn = false;
    }

    function comeBack() {
      if (!asksOnReturn || document.hidden) return;
      asksOnReturn = !document.hasFocus();

      if (!endpoints.user || (reading && askedThisReturn) || !hasToAsk())
        return;

      askedThisReturn = true;
      latestSignal = identitySignal(settings.identityTimeout);
      const current = read(endpoints.user, latestSignal).finally(() => {
        if (reading === current) reading = undefined;
      });
      reading = current;
    }

    window.addEventListener('blur', leave);
    window.addEventListener('focus', comeBack);
    document.addEventListener('visibilitychange', () =>
      document.hidden ? leave() : comeBack(),
    );

    nuxtApp.hook('sanctum:request', async (_app, { options }) => {
      if (options.signal && options.signal === latestSignal) return;

      while (reading) {
        if ((await reading) === 'ended') {
          throw createError({ status: 401, statusText: 'Unauthorized' });
        }
      }
    });
  },
});

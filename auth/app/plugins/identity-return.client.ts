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
    const { endpoints } = useSanctumConfig();
    const settings = useCardanAuthConfig();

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
        if (signal !== latestSignal || user.value === null) return 'unchanged';

        if (response.status === 401) {
          user.value = null;
          return 'ended';
        }

        const identity = answeredIdentity(response);
        if (!identity || isSameUser(before, identity)) return 'unchanged';
      } catch {
        return 'unchanged';
      }

      return reloadAsNewUser();
    }

    async function reloadAsNewUser(): Promise<never> {
      try {
        // Fired without a sign-out: `sessionStorage` outlives the load, and this hook clears it
        await nuxtApp.callHook('sanctum:logout');
        await nextTick();
      } catch (error) {
        console.error(error);
      }

      reloadNuxtApp({ force: true });
      return new Promise<never>(() => {});
    }

    function leave() {
      asksOnReturn = true;
      askedThisReturn = false;
    }

    function comeBack() {
      if (!asksOnReturn || document.hidden) return;
      asksOnReturn = !document.hasFocus();

      if (!user.value || !endpoints.user || (reading && askedThisReturn))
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

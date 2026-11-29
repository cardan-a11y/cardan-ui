// Forgets the previous user's traces for the next person on a shared machine: the
// typed address, the MFA setup reminder and a "session ended" message not shown yet
export default defineNuxtPlugin({
  name: 'cardan-auth:sign-out',

  setup(nuxtApp) {
    nuxtApp.hook('sanctum:logout', () => {
      nuxtApp.runWithContext(() => {
        useLoginEmail().value = '';
        useMfaSetupReminder().dismissMfaSetup();
      });

      try {
        sessionStorage.removeItem(SESSION_ENDED_STORAGE);
      } catch {
        // No storage (the server, blocked site data): nothing to forget
      }
    });
  },
});

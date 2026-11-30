// The layer's own: a project's `useOnboarding` (the Academy's, until 2.7) shadows the name
import { useOnboarding } from '../composables/useOnboarding';

// Forgets the previous user's traces for the next person on a shared machine: the
// typed address, the MFA setup reminder, a skipped organisation onboarding and a
// "session ended" message not shown yet
export default defineNuxtPlugin({
  name: 'cardan-auth:sign-out',

  setup(nuxtApp) {
    nuxtApp.hook('sanctum:logout', () => {
      nuxtApp.runWithContext(() => {
        useLoginEmail().value = '';
        useMfaSetupReminder().dismissMfaSetup();
        useOnboarding().forgetOrganizationSkip();
      });

      try {
        sessionStorage.removeItem(SESSION_ENDED_STORAGE);
      } catch {
        // No storage (the server, blocked site data): nothing to forget
      }
    });
  },
});

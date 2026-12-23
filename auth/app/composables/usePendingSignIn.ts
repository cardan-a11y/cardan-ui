/**
 * The end of a sign-in the API accepted, `sanctum:login` and the MFA setup
 * reminder: at once, or once the API says who the user is.
 */
export function usePendingSignIn() {
  const nuxtApp = useNuxtApp();
  const user = useSanctumUser();

  /** An accepted sign-in whose user the API has not said yet */
  const pendingSignIn = useState<{ secondFactor: boolean } | null>(
    'cardan-auth:pending-sign-in',
    () => null,
  );

  async function announceSignIn(secondFactor: boolean) {
    await nuxtApp.callHook('sanctum:login');

    // After the challenge the account has MFA
    if (!secondFactor) {
      nuxtApp.runWithContext(() => useMfaSetupReminder().remindMfaSetup());
    }
  }

  /** Once the API has answered: completes a sign-in that waited for it, or drops it for a guest */
  async function finishPendingSignIn() {
    const pending = pendingSignIn.value;
    pendingSignIn.value = null;
    if (pending && user.value) await announceSignIn(pending.secondFactor);
  }

  return { pendingSignIn, announceSignIn, finishPendingSignIn };
}

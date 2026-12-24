/**
 * Whether a password page opened for a signed-in user, whose requests the API
 * refuses, until they sign out. The user of the page's own sign-in, after a
 * reset, does not count. Signing out moves focus to `page`.
 */
export function useSignedInOnOpen(
  page: Readonly<Ref<{ focusPage: () => void } | null>>,
) {
  const { isAuthenticated } = useAuth();
  const isSignedIn = ref(isAuthenticated.value);

  watch(isAuthenticated, async (now) => {
    if (now || !isSignedIn.value) return;
    isSignedIn.value = false;
    await nextTick();
    page.value?.focusPage();
  });

  return isSignedIn;
}

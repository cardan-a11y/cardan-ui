/**
 * What the layer and the app keep of a user beyond a page load goes on
 * `sanctum:logout`. This fires it for a user who leaves without a sign-out;
 * no function rejects.
 */
export function useUserCleanUp() {
  const nuxtApp = useNuxtApp();
  const user = useSanctumUser();

  /** The ended session's clean-up; `null` until one starts, and again after a sign-in */
  const endedSessionCleanUp = useState<'running' | 'done' | null>(
    'cardan-auth:ended-session-clean-up',
    () => null,
  );

  async function cleanUp() {
    try {
      await nuxtApp.callHook('sanctum:logout');
      // An app that stores its state in a watcher does so a flush later
      await nextTick();
    } catch (error) {
      console.error(error);
    }
  }

  /** Once per session, whether a 401 or the session check noticed the end */
  async function cleanUpEndedSession() {
    if (endedSessionCleanUp.value) return;

    endedSessionCleanUp.value = 'running';
    await cleanUp();
    endedSessionCleanUp.value = 'done';
  }

  /**
   * For the answer that says who is there, before the app has it: when the tab
   * still remembers another user, or any user and there is nobody now
   * (`undefined`). `ready` is awaited first, only when there is something to do.
   */
  async function cleanUpRememberedUser(
    identity?: unknown,
    ready?: () => Promise<unknown>,
  ) {
    const isDue = () => user.value === null && remembersOtherUser(identity);
    if (!isDue()) return;

    await ready?.();
    if (!isDue()) return;

    forgetRememberedUser();
    await cleanUp();
  }

  return {
    endedSessionCleanUp,
    cleanUp,
    cleanUpEndedSession,
    cleanUpRememberedUser,
  };
}

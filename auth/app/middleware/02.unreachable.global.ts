import type { RouteLocationNormalized } from 'vue-router';
import { loadIdentity } from '../plugins/identity.client';

const withoutTrailingSlash = (path: string) =>
  path.length > 1 ? path.replace(/\/$/, '') : path;

/** The page for signed-in users that any guard, the module's or an app's, redirected to the login page */
function pageTurnedAwayFrom(to: RouteLocationNormalized) {
  const asked = to.redirectedFrom;
  const loginPage = useSanctumConfig().redirect.onAuthOnly;

  if (!asked || withoutTrailingSlash(to.path) !== loginPage) return;
  if (withoutTrailingSlash(asked.path) === loginPage) return;

  const { guestOnly, excluded } = asked.meta.sanctum ?? {};
  return guestOnly || excluded ? undefined : asked;
}

/** `/unreachable` in place of the login page while `useAuth().isIdentityUnknown` */
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return;

  const { isIdentityUnknown } = useAuth();

  if (withoutTrailingSlash(to.path) === UNREACHABLE_PAGE) {
    if (isIdentityUnknown.value) return;
    return navigateTo(unreachableReturnTarget(to.query.redirect), {
      replace: true,
    });
  }

  if (!isIdentityUnknown.value) return;

  const asked = pageTurnedAwayFrom(to);
  if (!asked) return;

  const isStartUp = useNuxtApp().isHydrating;
  if (!isStartUp) {
    await loadIdentity();
    if (!isIdentityUnknown.value) {
      return navigateTo(asked.fullPath, { replace: true });
    }
  }

  return navigateTo(
    {
      path: UNREACHABLE_PAGE,
      query: { redirect: returnPath(asked.fullPath) },
    },
    { replace: true },
  );
});

// The playground turns nuxt-auth-sanctum's global middleware off, which does this in an app
export default defineNuxtRouteMiddleware((to) => {
  const { redirect } = useSanctumConfig();
  const isGuestPage =
    to.meta.sanctum?.guestOnly ||
    isSamePath(to.path, redirect.onAuthOnly || '');
  if (!isGuestPage || !useAuth().isAuthenticated.value) return;

  return navigateTo(redirect.onGuestOnly || '/', { replace: true });
});

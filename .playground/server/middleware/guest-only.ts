/** The routes behind Laravel's `guest` middleware on a real API */
const GUEST_ONLY = ['/api/login', '/api/two-factor-challenge', '/api/v1/auth/'];

// A signed-in session gets a redirect, also for a request that asks for JSON
export default defineEventHandler((event) => {
  const { pathname } = getRequestURL(event);
  const isGuestOnly = GUEST_ONLY.some((path) =>
    path.endsWith('/') ? pathname.startsWith(path) : pathname === path,
  );
  if (!isGuestOnly || !demoSessionStatus(event).data.signed_in) return;

  return sendRedirect(event, '/', 302);
});

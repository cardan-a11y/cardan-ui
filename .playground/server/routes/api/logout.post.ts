// Behind Fortify's `auth` middleware: an ended session gets a 401
export default defineEventHandler((event) => {
  const signedIn = demoSessionStatus(event).data.signed_in;

  deleteCookie(event, DEMO_SESSION_COOKIE, { path: '/' });
  deleteCookie(event, DEMO_SESSION_ENDS_COOKIE, { path: '/' });
  forgetDemoProfile(event);

  if (!signedIn) {
    setResponseStatus(event, 401);
    return { message: 'Unauthenticated.' };
  }

  setResponseStatus(event, 204);
  return null;
});

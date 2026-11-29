// Starts the session's clock again; refused once the session is gone
export default defineEventHandler((event) => {
  if (!demoSessionStatus(event).data.signed_in) {
    setResponseStatus(event, 401);
    return { message: 'Unauthenticated.' };
  }

  deleteCookie(event, DEMO_SESSION_ENDS_COOKIE, { path: '/' });
  return demoSessionStatus(event, { extended: true });
});

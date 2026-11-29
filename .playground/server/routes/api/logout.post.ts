export default defineEventHandler((event) => {
  deleteCookie(event, DEMO_SESSION_COOKIE, { path: '/' });
  deleteCookie(event, DEMO_SESSION_ENDS_COOKIE, { path: '/' });
  setResponseStatus(event, 204);
  return null;
});

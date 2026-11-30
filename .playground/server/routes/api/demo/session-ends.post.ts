/** The session demo: the mock session ends `seconds` from now */
export default defineEventHandler(async (event) => {
  const { seconds } = await readBody<{ seconds?: number }>(event);

  if (!demoSessionStatus(event).data.signed_in || !seconds) {
    setResponseStatus(event, 401);
    return { message: 'Unauthenticated.' };
  }

  setCookie(
    event,
    DEMO_SESSION_ENDS_COOKIE,
    String(Date.now() + seconds * 1000),
    { path: '/', httpOnly: true, sameSite: 'lax' },
  );
  return null;
});

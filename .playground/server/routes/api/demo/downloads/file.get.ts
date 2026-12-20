// A file only a signed-in user gets, as a certificate or bonus material is
export default defineEventHandler((event) => {
  if (!readDemoProfile(event)) {
    setResponseStatus(event, 401);
    return { message: 'Unauthenticated.' };
  }

  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8');
  setHeader(event, 'Content-Disposition', 'attachment; filename="demo.txt"');
  return 'A file from the Cardan UI playground, fetched in the session.\n';
});

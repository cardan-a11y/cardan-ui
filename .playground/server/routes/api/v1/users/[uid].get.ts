// One member, or the 404 of a uid that is not in the organisation
export default defineEventHandler((event) => {
  if (!readDemoProfile(event)) return { message: 'Unauthenticated.' };

  const member = readDemoMembers(event).find(
    ({ uid }) => uid === getRouterParam(event, 'uid'),
  );
  if (!member) {
    setResponseStatus(event, 404);
    return { message: 'Not found.' };
  }
  return { data: member };
});

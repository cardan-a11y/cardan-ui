// Deletes a member: their page answers 404 afterwards
export default defineEventHandler(async (event) => {
  if (!readDemoProfile(event)) return { message: 'Unauthenticated.' };

  const uid = getRouterParam(event, 'uid') ?? '';
  if (!readDemoMembers(event).some((member) => member.uid === uid)) {
    setResponseStatus(event, 404);
    return { message: 'Not found.' };
  }

  await new Promise((resolve) => setTimeout(resolve, 400));
  writeDemoMember(event, uid, null);
  setResponseStatus(event, 204);
  return null;
});

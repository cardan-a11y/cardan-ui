export default defineEventHandler((event) => {
  if (!readDemoProfile(event)) return { message: 'Unauthenticated.' };

  const organization = readDemoOrganization(event);
  if (getRouterParam(event, 'organization') !== organization.uid) {
    setResponseStatus(event, 404);
    return { message: 'Not found.' };
  }
  return { data: organization };
});

// A new term for an open invitation
export default defineEventHandler(async (event) => {
  if (!readDemoProfile(event)) return { message: 'Unauthenticated.' };

  await new Promise((resolve) => setTimeout(resolve, 400));
  const invitations = readDemoInvitations(event);
  const invitation = invitations.find(
    ({ id }) => id === getRouterParam(event, 'id'),
  );
  if (!invitation) {
    setResponseStatus(event, 404);
    return { message: 'Not found.' };
  }
  if (invitation.status !== 'open') {
    setResponseStatus(event, 409);
    return { message: 'Only an open invitation can be sent again.' };
  }

  invitation.last_sent_at = new Date().toISOString();
  invitation.expires_at = new Date(
    Date.now() + 30 * 24 * 60 * 60 * 1000,
  ).toISOString();
  writeDemoInvitations(event, invitations);
  return { data: invitation };
});

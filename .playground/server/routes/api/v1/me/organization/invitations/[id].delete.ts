// Withdraws an open invitation: it stays in the list as `revoked`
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

  invitation.status = 'revoked';
  writeDemoInvitations(event, invitations);
  return { data: invitation };
});

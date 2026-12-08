// The invitations, newest first, paged, with `filter[status]` (comma separated)
export default defineEventHandler(async (event) => {
  if (!readDemoProfile(event)) return { message: 'Unauthenticated.' };

  await new Promise((resolve) => setTimeout(resolve, 400));
  const statuses = demoFilter(event, 'status').split(',').filter(Boolean);
  const invitations = readDemoInvitations(event).filter(
    (invitation) => !statuses.length || statuses.includes(invitation.status),
  );
  return demoPage(event, invitations);
});

// Opens an invitation link without signing in; the token comes in the body
export default defineEventHandler(async (event) => {
  const found = await readDemoInvitationLink(event);
  await new Promise((resolve) => setTimeout(resolve, 400));
  if (!found) return demoInvalidLink(event);

  return {
    data: {
      organization_name: 'Demo Organization',
      email: found.link.email,
      role: found.link.role,
      locale: null,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      requires_account_details: found.link.requires_account_details,
    },
  };
});

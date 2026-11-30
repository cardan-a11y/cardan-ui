// The two settings the manager's onboarding sets
export default defineEventHandler(async (event) => {
  if (!readDemoProfile(event)) return { message: 'Unauthenticated.' };

  const organization = readDemoOrganization(event);
  if (getRouterParam(event, 'organization') !== organization.uid) {
    setResponseStatus(event, 404);
    return { message: 'Not found.' };
  }

  const body = await readBody<{
    default_locale?: string | null;
    mfa_required?: boolean;
  }>(event);
  if ('default_locale' in body)
    organization.default_locale = body.default_locale ?? null;
  if (typeof body.mfa_required === 'boolean') {
    organization.mfa_required = body.mfa_required;
  }
  return writeDemoOrganization(event, organization);
});

// The settings of the onboarding and OrganizationSettingsForm. Anonymization
// switched on is refused with a 422 on its field, as All-Access refuses it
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
    anonymize_student_profiles_when_idle?: boolean;
  }>(event);
  if (body.anonymize_student_profiles_when_idle === true) {
    return demoValidationError(event, [
      {
        field: 'anonymize_student_profiles_when_idle',
        detail: 'This organization does not anonymize idle profiles yet.',
      },
    ]);
  }

  if ('default_locale' in body)
    organization.default_locale = body.default_locale ?? null;
  if (typeof body.mfa_required === 'boolean') {
    organization.mfa_required = body.mfa_required;
  }
  return writeDemoOrganization(event, organization);
});

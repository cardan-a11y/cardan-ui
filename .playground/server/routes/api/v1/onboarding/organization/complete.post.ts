export default defineEventHandler((event) => {
  const profile = readDemoProfile(event);
  if (!profile) return { message: 'Unauthenticated.' };

  profile.onboarding = {
    ...profile.onboarding,
    needs_organization_onboarding: false,
  };
  return writeDemoProfile(event, profile);
});

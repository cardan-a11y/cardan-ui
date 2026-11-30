// The Auditor's separate upload: `profile_picture`, the URL on the user's `image`
export default defineEventHandler(async (event) => {
  const profile = readDemoProfile(event);
  if (!profile) return { message: 'Unauthenticated.' };

  const parts = (await readMultipartFormData(event)) ?? [];
  if (
    !parts.some((part) => part.name === 'profile_picture' && part.data.length)
  ) {
    setResponseStatus(event, 422);
    return {
      message: 'The profile picture field is required.',
      errors: { profile_picture: ['The profile picture field is required.'] },
    };
  }

  // The cookie cannot hold a picture: the playground's icon stands in for it
  profile.image = '/favicon.svg';
  profile.avatar_url = '/favicon.svg';
  return writeDemoProfile(event, profile);
});

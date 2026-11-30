// A guest until the sign-in challenge is solved, as a real API answers; the
// signed-in user is the demo profile the profile routes keep
export default defineEventHandler((event) => {
  const profile = readDemoProfile(event);
  return profile ? { data: profile } : { message: 'Unauthenticated.' };
});

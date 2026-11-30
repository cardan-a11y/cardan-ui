export default defineEventHandler((event) => {
  const profile = readDemoProfile(event);
  return profile ? { data: profile } : { message: 'Unauthenticated.' };
});

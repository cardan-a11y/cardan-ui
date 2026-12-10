// The members, paged, with `filter[name]`
export default defineEventHandler(async (event) => {
  if (!readDemoProfile(event)) return { message: 'Unauthenticated.' };

  await new Promise((resolve) => setTimeout(resolve, 400));
  const name = demoFilter(event, 'name');
  const members = readDemoMembers(event).filter((member) =>
    member.name.toLowerCase().includes(name),
  );
  return demoPage(event, members);
});

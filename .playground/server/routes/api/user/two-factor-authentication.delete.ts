export default defineEventHandler((event) => {
  setDemoMfa(event, false);
  return {};
});

// A refusal in the Laravel shape, in Dutch whatever the page's language
export default defineEventHandler((event) => {
  setResponseStatus(event, 403);
  setHeader(event, 'Content-Language', 'nl');
  return { message: 'Je hebt geen toegang tot dit bestand.' };
});

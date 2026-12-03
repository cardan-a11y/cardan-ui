import mismatch from '../../../test/fixtures/api-errors/academy-fortify-csrf-mismatch.json';

const READS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** DemoApiActionForm's route: it saves with a plain `$fetch`, which sends no token */
const WITHOUT_SANCTUM_CLIENT = '/api/demo/profile';

export default defineEventHandler((event) => {
  const { pathname } = getRequestURL(event);
  if (
    READS.has(event.method) ||
    !pathname.startsWith('/api/') ||
    pathname === WITHOUT_SANCTUM_CLIENT
  ) {
    return;
  }

  const token = getCookie(event, 'XSRF-TOKEN');
  if (token && getHeader(event, 'x-xsrf-token') === token) return;

  setResponseStatus(event, mismatch.status);
  setResponseHeaders(event, mismatch.headers);
  return mismatch.body;
});

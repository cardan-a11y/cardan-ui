import { randomUUID } from 'node:crypto';

// A new token each time: a client passes the mock's check only by reading the cookie
export default defineEventHandler((event) => {
  setCookie(event, 'XSRF-TOKEN', randomUUID());
  setResponseStatus(event, 204);
});

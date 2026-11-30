import type { H3Event } from 'h3';

/** The mock API's session: set by the sign-in challenge, removed by sign-out. */
export const DEMO_SESSION_COOKIE = 'demo-session';

/** When the demo session ends (ms since the epoch); without it, 60 minutes from now */
export const DEMO_SESSION_ENDS_COOKIE = 'demo-session-ends';

const SESSION_SECONDS = 60 * 60;

/**
 * The session status the Cardan APIs answer, for the mock session: once its
 * end has passed, the session is gone, as on a real API.
 */
export function demoSessionStatus(event: H3Event, { extended = false } = {}) {
  const endsAt = !extended && Number(getCookie(event, DEMO_SESSION_ENDS_COOKIE));
  const remaining = endsAt
    ? Math.ceil((endsAt - Date.now()) / 1000)
    : SESSION_SECONDS;

  if (getCookie(event, DEMO_SESSION_COOKIE) && remaining > 0) {
    return {
      data: {
        id: 'current',
        type: 'session',
        signed_in: true,
        kind: 'customer',
        timeout_seconds: SESSION_SECONDS,
        remaining_seconds: remaining,
        warning_seconds: 120,
        ends_at_limit: true,
      },
    };
  }

  deleteCookie(event, DEMO_SESSION_COOKIE, { path: '/' });
  deleteCookie(event, DEMO_SESSION_ENDS_COOKIE, { path: '/' });

  return {
    data: {
      id: 'current',
      type: 'session',
      signed_in: false,
      kind: null,
      timeout_seconds: null,
      remaining_seconds: 0,
      warning_seconds: null,
      ends_at_limit: null,
    },
  };
}

import type { H3Event } from 'h3';

/** Where the mock sign-in in steps stands, kept in a cookie as the API keeps it in its session. */
const COOKIE = 'demo-sign-in';

type State = {
  step: 'email' | 'password' | 'first_time';
  email: string | null;
  sent_to: string | null;
};

export function readSignIn(event: H3Event): State {
  try {
    const state = JSON.parse(getCookie(event, COOKIE) ?? '') as State;
    if (state.email) return state;
  } catch {
    // No steps yet
  }
  return { step: 'email', email: null, sent_to: null };
}

/** Answers with the state, as `{ data }` of a `sign-in-state` object. */
export function answerSignIn(event: H3Event, state: State, status = 200) {
  if (state.email)
    setCookie(event, COOKIE, JSON.stringify(state), { path: '/' });
  else deleteCookie(event, COOKIE, { path: '/' });
  setResponseStatus(event, status);
  return { data: { id: 'current', type: 'sign-in-state', ...state } };
}

/** The API's rule for the masked address: `demo@example.com` is `de•••@e•••e.com`. */
export function maskEmail(email: string) {
  const [name = '', domain = ''] = email.split('@');
  const dot = domain.lastIndexOf('.');
  return `${name.slice(0, 2)}•••@${domain.slice(0, 1)}•••${domain.slice(dot - 1)}`;
}

export function forgetSignIn(event: H3Event) {
  deleteCookie(event, COOKIE, { path: '/' });
}

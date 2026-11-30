import { fetchError } from '../fetch';
import type { Routes } from './fortify';
import type { AuthScenario } from './scenarios';

type Endpoint =
  | 'signInState'
  | 'signInEmail'
  | 'signInFirstTime'
  | 'signInPasswordStep'
  | 'signInRestart';

/** `'METHOD /path'` of a step endpoint under the scenario, for `requests()` */
export function stepRoute(scenario: AuthScenario, endpoint: Endpoint) {
  const method = endpoint === 'signInState' ? 'GET' : 'POST';
  return `${method} ${scenario.cardanAuth.endpoints[endpoint]}` as const;
}

export const CSRF_ROUTE = 'GET /sanctum/csrf-cookie';

/** The All-Access API's mask: `ada@example.com` is `ada•••@e•••e.com`. */
export const MASKED = 'ada•••@e•••e.com';

/**
 * The five routes of the sign-in in steps, as `fortify()` routes, on a fake of
 * the API's session (cardan-all-access `SignInStepsController`): an address
 * in `firstTime` gets the first-time step, any other the password step, and
 * the first-time link answers 409 with the state on any other step. `start`
 * is where the session stands when the page opens, as after a reload.
 */
export function signInStepsApi(
  scenario: AuthScenario,
  {
    firstTime = [],
    start = { step: 'email', email: null, sent_to: null },
  }: { firstTime?: string[]; start?: SignInState } = {},
): Routes {
  let state: SignInState = { ...start };
  const answer = () => ({
    data: { id: 'current', type: 'sign-in-state', ...state },
  });

  return {
    [CSRF_ROUTE]: () => undefined,
    [stepRoute(scenario, 'signInState')]: answer,
    [stepRoute(scenario, 'signInEmail')]: (body) => {
      const { email } = body as { email: string };
      const step = firstTime.includes(email) ? 'first_time' : 'password';
      state = { step, email, sent_to: null };
      return answer();
    },
    [stepRoute(scenario, 'signInFirstTime')]: () => {
      if (state.step !== 'first_time') throw fetchError(409, answer());
      state = { ...state, sent_to: MASKED };
      return answer();
    },
    [stepRoute(scenario, 'signInPasswordStep')]: () => {
      if (state.email) state = { ...state, step: 'password' };
      return answer();
    },
    [stepRoute(scenario, 'signInRestart')]: () => {
      state = { step: 'email', email: null, sent_to: null };
      return answer();
    },
  };
}

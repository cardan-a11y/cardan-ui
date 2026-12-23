/**
 * Whether a request was refused for want of a fresh password confirmation:
 * Laravel's `password.confirm` middleware answers 423 to a JSON request.
 */
export function isPasswordConfirmationRequired(error: unknown): boolean {
  return responseStatus(error) === 423;
}

/** Whether the session a request relied on is gone: Laravel answers 401. */
export function isUnauthenticated(error: unknown): boolean {
  return responseStatus(error) === 401;
}

/** The sessionStorage key that carries "your session ended" over the full page load */
export const SESSION_ENDED_STORAGE = 'cardan-auth:session-ended';

/**
 * The login page after an ended session, in the interface's language
 * (`?locale=`), and back to `from` (`?redirect=`) when the app keeps the route,
 * by `returnPath()`.
 */
export function signInAgainLocation(
  path: string,
  {
    from,
    keepRoute,
    locale,
  }: { from: string; keepRoute?: boolean; locale: string },
) {
  return {
    path,
    query: keepRoute ? { redirect: returnPath(from), locale } : { locale },
  };
}

/**
 * Whether two user payloads are the same account: by `uid`, else `id`, else
 * the address. Without any of them in both it is taken for the same.
 */
export function isSameUser(one: unknown, other: unknown): boolean {
  const [a, b] = [one, other].map(
    (payload) =>
      (payload as { data?: Record<string, unknown> } | null)?.data ?? {},
  ) as [Record<string, unknown>, Record<string, unknown>];

  const key = ['uid', 'id', 'email'].find((name) => a[name] && b[name]);
  return !key || a[key] === b[key];
}

import type { InjectionKey, Ref } from 'vue';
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

/** Whether a request ended on its time limit: the API may have done the work all the same */
export function isTimeoutError(error: unknown): boolean {
  const { name, cause } = (error ?? {}) as { name?: string; cause?: unknown };
  return (
    name === 'TimeoutError' ||
    (cause as { name?: string } | undefined)?.name === 'TimeoutError'
  );
}

/**
 * An answer that is no 2xx where ofetch throws nothing: Laravel's `guest`
 * middleware redirects a signed-in session, which nuxt-auth-sanctum does not
 * follow. The API did not do what was asked.
 */
export class RedirectAnswerError extends Error {
  override name = 'RedirectAnswerError';

  constructor(url: string) {
    super(`${url} answered with a redirect`);
  }
}

/** Whether a sign-in or password request was answered with a redirect, not refused by the API */
export function isRedirectAnswer(error: unknown): boolean {
  return error instanceof RedirectAnswerError;
}

/**
 * Whether an identity request that brought no user leaves open who asked: no
 * answer at all (`undefined`), a server error, a 408 or a 429. Any other
 * refusal is a guest.
 */
export function isIdentityLeftOpen(status: number | undefined): boolean {
  return (
    status === undefined || status >= 500 || status === 408 || status === 429
  );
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

/** Whether MFA is on as MfaSettings has it, its `enabled` prop included, for the dialogs in it. */
export const mfaEnabledKey: InjectionKey<Readonly<Ref<boolean>>> =
  Symbol('mfa-enabled');

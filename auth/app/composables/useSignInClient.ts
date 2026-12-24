type SignInRequest = { method?: string; body?: object };

/**
 * The Sanctum client for a sign-in, challenge, password or MFA settings
 * request: it rejects after `cardanAuth.signInTimeout`, so the form can be sent again,
 * and on an answer that is no 2xx (`isRedirectAnswer()`).
 */
export function useSignInClient() {
  const client = useSanctumClient();
  const settings = useCardanAuthConfig();
  const underWay = useSignInsUnderWay();

  async function request<T>(
    url: string,
    options: SignInRequest & { signal: AbortSignal },
  ): Promise<T> {
    const response = await client.raw<T>(url, options);
    if (!response.ok) throw new RedirectAnswerError(url);
    return response._data as T;
  }

  return async function send<T>(
    url: string,
    options?: SignInRequest,
  ): Promise<T> {
    const signal = AbortSignal.timeout(settings.signInTimeout);

    // Raced too, until nuxt-auth-sanctum (3.2.0) passes the signal to the CSRF request
    // it sends first; test/auth/sanctumLimits.test.ts fails once it does
    const timedOut = new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), {
        once: true,
      });
    });

    underWay.value++;
    try {
      return await Promise.race([
        request<T>(url, { ...options, signal }),
        timedOut,
      ]);
    } finally {
      underWay.value--;
    }
  };
}

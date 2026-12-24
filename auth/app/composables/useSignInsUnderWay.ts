/**
 * How many requests of a sign-in this tab has out, the identity after it
 * included: a user the API names meanwhile can be this tab's own.
 */
export function useSignInsUnderWay() {
  return useState('cardan-auth:sign-ins-under-way', () => 0);
}

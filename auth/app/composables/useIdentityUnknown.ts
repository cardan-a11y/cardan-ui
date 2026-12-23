/** Whether the last identity load ended without the API saying who the user is; `useAuth()` exposes it */
export const useIdentityUnknown = () =>
  useState('cardan-auth:identity-unknown', () => false);

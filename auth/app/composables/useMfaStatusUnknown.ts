/**
 * Whether MFA was changed, or may have been, since the user was last read:
 * the payload's `mfa_enabled` then no longer counts. A new user object ends it
 * (`plugins/identity.client.ts`); `useMfa()` exposes it
 */
export const useMfaStatusUnknown = () =>
  useState('cardan-auth:mfa-status-unknown', () => false);

/**
 * Cardan Auth UI's settings, the Cardan Academy API's by default. An app
 * overrides single keys in its own `app.config.ts`, as one with Fortify's own
 * password routes and no policy endpoint does:
 *
 * ```ts
 * export default defineAppConfig({
 *   cardanAuth: {
 *     endpoints: {
 *       forgotPassword: '/api/forgot-password',
 *       resetPassword: '/api/reset-password',
 *       updatePassword: '/api/user/password',
 *       passwordPolicy: false,
 *     },
 *     updatePasswordMethod: 'PUT',
 *     passwordPolicy: { minLength: 8, maxLength: null, serverChecks: false },
 *   },
 * });
 * ```
 */
const cardanAuth: CardanAuthConfig = {
  endpoints: {
    forgotPassword: '/api/v1/auth/forgot-password',
    resetPassword: '/api/v1/auth/reset-password',
    updatePassword: '/api/v1/profile/password',
    passwordPolicy: '/api/v1/password-policy',
    twoFactorChallenge: '/api/two-factor-challenge',
    twoFactorAuthentication: '/api/user/two-factor-authentication',
    twoFactorConfirmation: '/api/user/confirmed-two-factor-authentication',
    twoFactorQrCode: '/api/user/two-factor-qr-code',
    twoFactorRecoveryCodes: '/api/user/two-factor-recovery-codes',
    confirmPassword: '/api/user/confirm-password',
    confirmedPasswordStatus: '/api/user/confirmed-password-status',
    signInState: false,
    signInEmail: false,
    signInFirstTime: false,
    signInPasswordStep: false,
    signInRestart: false,
    session: '/api/v1/session',
    sessionExtend: '/api/v1/session/extend',
    profile: '/api/v1/profile',
    onboardingUser: '/api/v1/onboarding/user/complete',
    onboardingOrganization: '/api/v1/onboarding/organization/complete',
    organization: '/api/v1/organizations/{organization}',
    users: '/api/v1/users',
    invitations: '/api/v1/me/organization/invitations',
    publicInvitationVerify: '/api/v1/public/invitations/{invitation}/verify',
    publicInvitationAccept: '/api/v1/public/invitations/{invitation}/accept',
  },
  updatePasswordMethod: 'PATCH',
  profileMethod: 'PUT',
  identityTimeout: 10_000,
  signInTimeout: 30_000,
  passwordPolicy: {
    minLength: 14,
    maxLength: 128,
    serverChecks: true,
  },
  // Empty, not the Academy's: app config joins arrays, so a default field
  // would end up in every app's list
  localeFields: [],
  themeField: false,
  mfaReplace: false,
  mfaRequiredNotice: false,
  changePasswordPage: false,
  authPages: [],
};

export default defineAppConfig({ cardanAuth });

declare global {
  /**
   * The identity endpoint's `data`. Empty: each app augments it with its own
   * payload, which types `useAuth().user`:
   *
   * ```ts
   * declare global {
   *   interface AuthUser extends User {}
   * }
   * ```
   */
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface AuthUser {}

  type LoginCredentials = {
    email: string;
    password: string;
    remember?: boolean;
  };

  /** Fortify answers `two_factor: true` when a second factor is still needed. */
  type LoginResponse = {
    two_factor?: boolean;
  };

  /** The password length bounds an API enforces, see `usePasswordPolicy()`. */
  type PasswordPolicyData = {
    min_length: number;
    max_length: number;
  };

  type UpdatePasswordMethod = 'PATCH' | 'PUT' | 'POST';

  /**
   * The settings of Cardan Auth UI, under `cardanAuth` in the app config. The
   * defaults in the layer's `app/app.config.ts` are the Cardan Academy API's;
   * an app overrides single keys in its own `app.config.ts`.
   */
  type CardanAuthConfig = {
    /**
     * Paths relative to the Sanctum base URL. Sign-in, sign-out, the identity
     * and the CSRF cookie come from the `sanctum` config instead.
     */
    endpoints: {
      forgotPassword: string;
      resetPassword: string;
      updatePassword: string;
      /** `false` for an API without one: the forms then show `passwordPolicy` as is. */
      passwordPolicy: string | false;
      twoFactorChallenge: string;
      twoFactorAuthentication: string;
      twoFactorConfirmation: string;
      twoFactorQrCode: string;
      twoFactorRecoveryCodes: string;
      confirmPassword: string;
      confirmedPasswordStatus: string;
      /**
       * The sign-in in steps, the address first: all five set, or `false`
       * for the one-step sign-in. See `SignInState`.
       */
      signInState: string | false;
      signInEmail: string | false;
      signInFirstTime: string | false;
      signInPasswordStep: string | false;
      signInRestart: string | false;
      /**
       * The session's status and its extension, for `SessionTimeoutDialog`;
       * the warning is off unless both are set (`false` for an API without them).
       */
      session: string | false;
      sessionExtend: string | false;
    };
    /** `PATCH` on the Cardan APIs, `PUT` on Fortify's own route. */
    updatePasswordMethod: UpdatePasswordMethod;
    passwordPolicy: {
      /** Shown until the policy endpoint answers, or as the policy without one. */
      minLength: number;
      /** `null` for no maximum. */
      maxLength: number | null;
      /** Whether the API also refuses breached, common and personal passwords; the forms list it. */
      serverChecks: boolean;
    };
    /**
     * The fields of the user payload with the account's language, in order:
     * the first that holds a language the app offers is the profile's. A dotted
     * path reaches into an object (`team.language`). Empty: the profile sets no
     * language.
     */
    localeFields: string[];
    /**
     * The field of the user payload with the account's color mode, as a dotted
     * path (`settings.theme`); `false` leaves the color mode to the browser.
     */
    themeField: string | false;
    /**
     * The app's own sign-in paths, for `isAuthPage()` next to the layer's: an
     * exact path, or a prefix that ends in `/` (`/invitations/`).
     */
    authPages: string[];
  };

  /**
   * Where a sign-in in steps stands, as each of its endpoints answers it under
   * `data`: `email` the typed address (not on the `email` step), `sent_to` the
   * masked address a first-time link went to.
   */
  type SignInState = {
    step: 'email' | 'password' | 'first_time';
    email: string | null;
    sent_to: string | null;
  };

  /**
   * What `cardanAuth.endpoints.session` and `sessionExtend` answer under
   * `data`; no times once signed out.
   */
  type AuthSessionStatus =
    | {
        signed_in: true;
        kind: 'backoffice' | 'customer';
        /** Seconds without activity until the session ends */
        timeout_seconds: number;
        remaining_seconds: number;
        /** How long before the end the warning opens */
        warning_seconds: number;
        /** False while "remember me" would sign the user straight back in */
        ends_at_limit: boolean;
      }
    | {
        signed_in: false;
        kind: null;
        timeout_seconds: null;
        remaining_seconds: number;
        warning_seconds: null;
        ends_at_limit: null;
      };

  /** Where `LoginForm` renders its error relative to the submit button. */
  type LoginErrorPosition = 'above-submit' | 'below-submit';

  type MfaCredentials = {
    code: string;
    recovery_code: string;
  };

  /**
   * The MFA flow's step; open a flow with `useMfaDialog()` or `MfaSetup`
   * rather than setting it.
   *
   * 1 enable intro          4 enabled + recovery codes
   * 2 scan QR code          5 disable confirmation
   * 3 confirm with code     6 disabled
   */
  type MfaStep = 1 | 2 | 3 | 4 | 5 | 6;

  /** The auth layer's `useDialog()` keys, behind its own composables. */
  interface LayerDialogKeys {
    'auth:logout': true;
    'auth:mfa': true;
    'auth:mfa-recovery-codes': true;
    'auth:password-confirmation': true;
  }
}

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

declare module 'nuxt/schema' {
  interface AppConfigInput {
    /** Cardan Auth UI's settings, see `CardanAuthConfig`. */
    cardanAuth?: DeepPartial<CardanAuthConfig>;
  }
}

declare module '#app' {
  interface RuntimeNuxtHooks {
    /**
     * The session ended without a sign-out (a 401). A handler that tells the
     * user so itself sets `announced`: the layer then shows no message and
     * stays on the page.
     */
    'cardan-auth:session-ended': (ended: {
      announced: boolean;
    }) => void | Promise<void>;
  }

  interface NuxtApp {
    /**
     * Resolves once the identity request has answered, failed or timed out;
     * never rejects. On the server, which sends no request, it is resolved.
     */
    $identityReady: Promise<void>;
  }

  interface PageMeta {
    /**
     * The language in the route's address: the interface follows it, for a
     * visitor and a signed-in user. Set it on every such route, the default
     * language's included.
     */
    locale?: string;
    /** `false`: a navigation here does not wait for the identity request. */
    waitForIdentity?: boolean;
  }
}

export {};

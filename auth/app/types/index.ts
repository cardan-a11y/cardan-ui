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

  type ProfileMethod = 'PUT' | 'PATCH';

  /** The 15 values the Cardan APIs know; the Academy's API takes the first 14, All-Access all. */
  type JobFunction =
    | 'accessibility_specialist'
    | 'communications_specialist'
    | 'content_creator'
    | 'copywriter'
    | 'developer'
    | 'digital_strategist'
    | 'document_creator'
    | 'graphic_designer'
    | 'marketing_manager'
    | 'product_owner'
    | 'seo_specialist'
    | 'ux_or_ui_designer'
    | 'video_producer'
    | 'other'
    | 'director_or_executive';

  /** An option of ProfileForm's job function; `description` shows as the field's instruction once chosen. */
  type JobFunctionOption = {
    value: JobFunction | string;
    label: string;
    description?: string;
  };

  /** A field ProfileForm can show, see its `fields` prop. */
  type ProfileField =
    | 'avatar'
    | 'name'
    | 'email'
    | 'language'
    | 'jobFunction'
    | 'description'
    | 'theme'
    | 'phone'
    | 'linkedin'
    | 'availability';

  type Weekday =
    | 'monday'
    | 'tuesday'
    | 'wednesday'
    | 'thursday'
    | 'friday'
    | 'saturday'
    | 'sunday';

  /**
   * The fields of the user payload ProfileForm reads; every one optional,
   * since each API has its own set. The language and theme fields are read
   * through `localeFields` and `themeField`.
   */
  type ProfileUser = {
    name?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    email?: string;
    avatar_url?: string | null;
    description?: string | null;
    job_function?: string | null;
    phone_number?: string | null;
    linkedin_url?: string | null;
    working_days?: Weekday[] | null;
    working_hours_start?: string | null;
    working_hours_end?: string | null;
    organization_uid?: string | null;
    onboarding?: {
      needs_user_onboarding?: boolean;
      organization_onboarding_applicable?: boolean;
      needs_organization_onboarding?: boolean;
      user_completed_at?: string | null;
      organization_manager_completed_at?: string | null;
    };
  };

  /** What `endpoints.organization` answers under `data`: the two fields the manager's onboarding sets. */
  type OnboardingOrganization = {
    uid: string;
    name?: string;
    default_locale?: string | null;
    mfa_required?: boolean;
  };

  /**
   * A member as `endpoints.users` lists them: the Academy's user object,
   * All-Access's member. Its roles in `roles`, or one in `role`.
   */
  type OrganizationMember = {
    uid?: string;
    id?: string;
    name?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    email: string;
    /** The member's photo; without one the table shows the name's initials */
    avatar_url?: string | null;
    roles?: string[];
    role?: string | null;
    preferred_locale?: string | null;
    mfa_enabled?: boolean;
    /** The organisation requires multi-factor authentication of this member */
    mfa_required?: boolean;
    is_active?: boolean;
  };

  /**
   * A field OrganizationUserEditForm can show, see its `fields` prop: the
   * Academy's manager changes the address, the name in two parts, the roles
   * and the language; All-Access's only `name` and `roles`.
   */
  type OrganizationUserField =
    | 'email'
    | 'first_name'
    | 'last_name'
    | 'name'
    | 'roles'
    | 'preferred_locale';

  /** What `endpoints.organization` answers under `data`, as OrganizationSettingsForm reads it */
  type OrganizationSettings = OnboardingOrganization & {
    anonymize_student_profiles_when_idle?: boolean;
  };

  /** A setting OrganizationSettingsForm can show, see its `fields` prop */
  type OrganizationSettingsField =
    'default_locale' | 'mfa_required' | 'anonymize_student_profiles_when_idle';

  /** What `endpoints.publicInvitationVerify` answers under `data` */
  type PublicInvitation = {
    organization_name: string;
    email: string;
    role: string;
    locale?: string | null;
    expires_at?: string;
    /** No account for the address yet: accepting asks for a name and a password */
    requires_account_details: boolean;
  };

  /**
   * What `endpoints.publicInvitationAccept` answers under `data`. The
   * Academy's outcomes are `account_created`, `account_brought_back` and
   * `already_member`; All-Access's `account_created`, `account_joined` and
   * `already_member`.
   */
  type PublicInvitationAcceptance = {
    outcome: string;
    email?: string;
    organization_name?: string;
    message?: string;
    login_url?: string;
  };

  /** An open invitation past its term already reads `expired`. */
  type MemberInvitationStatus = 'open' | 'accepted' | 'revoked' | 'expired';

  /** An invitation as `endpoints.invitations` lists it */
  type MemberInvitation = {
    id: string;
    email: string;
    role: string;
    locale?: string | null;
    status: MemberInvitationStatus;
    invited_by_name?: string | null;
    expires_at?: string | null;
    last_sent_at?: string | null;
  };

  /** An address the invite request refused, by its `index` in `emails` */
  type MemberInvitationRefusal = {
    index: number;
    email: string;
    detail: string;
  };

  /** The 201 of `POST endpoints.invitations`: the invitations made, and the refused addresses */
  type MemberInvitationAnswer = {
    data?: MemberInvitation[];
    meta?: { refused?: MemberInvitationRefusal[] };
  };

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
      /**
       * The profile, read with `GET` and saved with `profileMethod`; `false`
       * turns ProfileForm's save and the menu's save off.
       */
      profile: string | false;
      /** The onboarding completions; `false` for an API without them: the dialogs are then never asked for. */
      onboardingUser: string | false;
      onboardingOrganization: string | false;
      /**
       * The organisation the manager's onboarding and OrganizationSettingsForm
       * read (`GET`) and save (`PATCH`); `{organization}` is the user's
       * `organization_uid` in the onboarding, the form's prop in the form.
       */
      organization: string | false;
      /**
       * The members of an organisation, paged (OrganizationUsersTable), one
       * member at `/{uid}` (`GET`, `PUT` or `PATCH`, `DELETE`), and
       * its invitations (`GET`, `POST`; `/{id}/resend` and `DELETE /{id}`),
       * the active organisation's by default. `{organization}` in either is
       * the components' `organization` prop (All-Access:
       * `/api/v1/organizations/{organization}/users`); `false` shows nothing.
       */
      users: string | false;
      invitations: string | false;
      /**
       * Opening and accepting an invitation without signing in (`POST`, the
       * token in the JSON body), for OrganizationInvitationAccept;
       * `{invitation}` is its `invitation` prop. `false` shows nothing.
       */
      publicInvitationVerify: string | false;
      publicInvitationAccept: string | false;
    };
    /** `PATCH` on the Cardan APIs, `PUT` on Fortify's own route. */
    updatePasswordMethod: UpdatePasswordMethod;
    /** `PUT` on the Academy's API, `PATCH` on the Auditor's; All-Access takes both. */
    profileMethod: ProfileMethod;
    /** How long a request for the user may take, in milliseconds. */
    identityTimeout: number;
    /**
     * How long a sign-in, challenge, password or MFA settings request may take, in
     * milliseconds; longer than `identityTimeout`, as the API can have done the
     * work already.
     */
    signInTimeout: number;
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
     * `true` only for an API whose two-factor route takes `force` and keeps the
     * current app working until the new one is confirmed: an account that must
     * keep MFA then moves to another app in MfaDialog, without switching it off.
     */
    mfaReplace: boolean;
    /**
     * `true` for an API that refuses to switch MFA off for an account that must
     * keep it: MfaSettings then shows `mfa.required-notice` in place of the
     * disable and reset button. `mfaReplace` takes precedence.
     */
    mfaRequiredNotice: boolean;
    /**
     * The app's page where a signed-in user changes the password, which the
     * password pages link to for them; `false` leaves the link out.
     */
    changePasswordPage: string | false;
    /**
     * The app's own sign-in paths, for `isAuthPage()` next to the layer's: an
     * exact path, or a prefix that ends in `/` (`/invitations/`). They are open
     * to a user who still has to set up MFA, and no `?redirect=` holds their address.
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
    'auth:user-onboarding': true;
    'auth:organization-onboarding': true;
    'auth:organization-invite': true;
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
     * stays on the page. `sanctum:logout` fires after it, for the clean-up.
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

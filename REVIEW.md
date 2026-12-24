# Review instructions

This is cardan-ui, the accessible Vue component library of Cardan, shipped as
a Nuxt layer. cardan-auditor-nuxt (Cardan Auditor), cardan-academy-nuxt
(Cardan Academy), cardan-cms-nuxt (cardan.com), cardan-support-nuxt
(support.cardan.com) and cardan-all-access-nuxt (Cardan All-Access,
my.cardan.com) extend it at a version tag, so a change here reaches each of
them with the pull request that moves its pin.
cardan-shop-nuxt extends it too, but is being phased out soon: leave it out
of the review.
`.claude/rules/` holds the conventions per component family;
MIGRATION.md tells projects how to upgrade. The `auth/` directory is a
separate layer, Cardan Auth UI, used by cardan-academy-nuxt,
cardan-auditor-nuxt and cardan-all-access-nuxt; its documentation is `auth/README.md`.

What every Cardan repository shares is in the review base, the prompt of the
`cardan:cardan-reviewer`; this file holds what is this repository's own.

## Also Important here

- A component that starts to depend on something in `app/assets/css/main.css`
  (a design token, a reset or another global rule) that is not listed in
  MIGRATION.md with a value that keeps the current look of existing projects.
  The layer does not load `main.css`: each project copies the template, and
  anything its copy lacks silently breaks its styling. `test/tokens.test.ts`
  fails on what the template itself lacks.
- Breaking changes for projects without a note in MIGRATION.md: a renamed or
  removed prop, variant, slot, emit, class name, exported type, composable,
  page or translation key, or a changed default value.
- A broken step in one of the auth flows below.

## Auth layer flows

A change in `auth/` must keep every step of these flows working, for a
mouse, keyboard and screen reader user. Walk each flow the diff touches,
following `auth/README.md` (Usage and Accessibility):

- **Start-up**: the identity is asked once, in the browser only, and
  `$identityReady` resolves after an answer, a failure or
  `cardanAuth.identityTimeout` (10 s), never rejecting; `00.identity.global`
  waits for it before the other middleware, except with
  `meta.waitForIdentity: false`. A 401, 419 or other refusal is a guest; no
  answer, a 5xx, 408, 429 or a 2xx without a payload is a guest with
  `useAuth().isIdentityUnknown`, never a blank or stuck page.
- **API unreachable**: with `isIdentityUnknown`, a guard's redirect to the
  login page becomes `/unreachable?redirect=`, without a flash of either
  page. A page that needs no sign-in and `/login` opened directly stay.
  "Try again" asks once more and goes on to the page asked for, or for a
  guest to `/login`; a press that fails again is announced and keeps focus.
- **Language**: a route's `meta.locale` wins for everyone; `?locale=` only on
  the four signed-out pages, for a visitor; else the profile's
  `localeFields`, on the first navigation, a sign-in, a saved profile and
  leaving a route with its own language. A switch by hand stays across
  navigations and `refreshIdentity()`; `Accept-Language` follows it.
- **Sign in**: `/login` posts the credentials, refreshes the identity and
  continues to `?redirect=`. A redirect to another site must fall back to
  `redirect.onLogin` (`useAuth()`). When Fortify answers `two_factor: true`,
  it goes to `/two-factor-authentication` with the `?redirect=` carried
  along. A sign-in, challenge or password request without an answer ends
  after `cardanAuth.signInTimeout` (30 s) in the form's error, and the form
  can be sent again; a redirect (Laravel's `guest` middleware, for a session
  that is signed in already) ends there too, never as accepted. When the API accepts the sign-in (password, challenge or
  reset) but does not say who the user is, it goes to `/unreachable` with
  that `?redirect=`; `sanctum:login` and the setup reminder follow once it does.
- **Ended session, another user**: a 401 during use, or the session endpoint,
  fires `sanctum:logout` once for the clean-up, then the login page with the
  message and `?redirect=`, or the open SessionTimeoutDialog says it. A tab
  that comes back to another user loads `redirect.onLogin` afresh, without the
  old address; the same user keeps the page. A visitor's tab asks on a page
  for guests only, not while it signs in itself, and loads
  `redirect.onGuestOnly` when someone has signed in meanwhile. A session that ended before a
  page load fires `sanctum:logout` too, once and without a message or a
  navigation, when the tab remembers a user and the first answer is nobody or
  someone else; a visitor's tab and an unknown identity clean up nothing.
- **Sign-in challenge**: an app code or a recovery code; the page keeps
  `sanctum: { guestOnly: true }`, since the user is not signed in until the
  code is accepted.
- **Setup reminder**: with `mfa_enabled: false` a sign-in detours past
  `/mfa-setup` once; with `mfa_required` there is no skip and the
  `mfa-setup` middleware returns there on every navigation, except to a
  sign-in page (`isAuthPage()`, the app's `authPages` included); a `403` with
  `mfa_setup_required` or `backoffice_mfa_required` mid-session goes there
  too, except from the app's own `authPages`. No `?redirect=` holds the
  address of a sign-in page.
- **Enable MFA** (`MfaDialog`, `MfaSetup`): intro → QR code → confirm code →
  recovery codes. The recovery codes are read only right after they are
  created and forgotten when the step or dialog closes: never kept in
  `useState`, storage, the URL or logs.
- **MFA settings without an answer**: each request ends after
  `cardanAuth.signInTimeout` in the dialog's error and can be tried again. A
  change that timed out is never shown as done or as not done unless the
  user, read again, says so; the old recovery codes may then be void, and
  MfaSettings shows no status it cannot know.
- **Disable MFA, regenerate recovery codes**: behind the password
  confirmation; an account that requires MFA is sent to `/mfa-setup`
  instead. Changing the authenticator app is disable and set up again;
  Fortify's `force` re-enable only behind `cardanAuth.mfaReplace` (off by
  default), for an API that keeps the current app until the new one is
  confirmed: MfaSettings then offers such an account another app in place
  of disable and `/mfa-setup`. With `cardanAuth.mfaRequiredNotice`, for an API
  that refuses both, such an account gets a notice and no button.
- **Password confirmation**: a `423` opens `PasswordConfirmationDialog`,
  then the call is retried once; cancelling leaves the user where they
  were.
- **Forgot and reset password**: the reset signs the user in, through the
  challenge when MFA is on; the requirements come from the policy endpoint
  or the `passwordPolicy` setting. A visitor who is signed in on opening gets
  who that is and a sign-out in place of the form; signing out there stays on
  the page, the link's token kept, and shows the form.
- **Sign out**: `LogoutDialog` asks before signing out; opened from a menu
  with `useLogoutDialog().open()`, focus returns to the menu's trigger when
  it closes.

Also 🔴 Important in `auth/`: a password, code or token that ends up in a
URL, storage, a log or an error message; a changed endpoint default,
`sanctum` default or `cardanAuth` setting without a note in
`auth/README.md`; a focus move or
`role="alert"` error region from the Accessibility section that no longer
happens.

## Always check

- The exceptions to design tokens: the fixed artwork colors in `CardanLogo`
  and in LanguageSelect's flags, the black video area in `VideoPlayer` and
  the hue slider in `RangeInput`.
- No chain that papers over a renamed token:
  `var(--new-token, var(--old-token))`. A bare read is preferred, not
  required: a default in `var()` that makes sense, such as
  `var(--button-radius, var(--radius-md))`, is not a finding.
- `--color-grey-text`, also EmptyMessage's, sits on a neutral surface (the page, a card, a dialog, an
  input, `--color-grey-bg`, `--color-grey-light`), never on a colored tint:
  EmptyMessage goes on a regular card (`--color-card-bg`).
- Common translations belong here: a string that several projects need
  (buttons like Close, Save or Cancel, generic labels and errors) goes into
  the layer's locale files, as the auth strings did, so projects don't each
  keep a copy.
- MarkdownPreview stays safe for any text: it renders Vue nodes, with no
  `v-html` or `innerHTML` and no prop for raw HTML, which shows as text,
  `{…}` sets only `lang`, `dir` and `class`, and an image loads only from
  the page's origin or a first-party host in `cardan.markdownImageHosts`,
  else it is a link.
- Props are typed; shared types live in `app/types/index.ts` as
  `declare global`.
- Nothing is loaded from a CDN at runtime (projects run a strict Content
  Security Policy).

## Do not report

- `.playground/public/**`.
- Code style in the playground pages under `.playground/`; they are
  documentation. Accessibility problems in them still count.
- A missing test for a change to a component that has no test yet and is
  not a form component or dialog: the suite under `test/` covers those with
  axe and is growing from there.

## Summary

Say whether the change is safe to merge for the projects that extend the
layer, and whether MIGRATION.md covers what they need to do. They are not in
this repository: state what you assume about them.

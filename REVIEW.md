# Review instructions

This is cardan-ui, the accessible Vue component library of Cardan, shipped as
a Nuxt layer. cardan-auditor-nuxt (Cardan Auditor), cardan-academy-nuxt
(Cardan Academy), cardan-cms-nuxt (cardan.com), cardan-support-nuxt
(support.cardan.com) and cardan-all-access-nuxt (Cardan All-Access,
my.cardan.com) extend it at a version tag, so a change here reaches each of
them with the pull request that moves its pin.
cardan-shop-nuxt extends it too, but is being phased out soon: leave it out
of the review. Cardan is an accessibility-first company: an accessibility
regression in this library is a production bug in every project, not polish.
CLAUDE.md holds the conventions, `.claude/rules/` what it says per
component family;
MIGRATION.md tells projects how to upgrade. The `auth/` directory is a
separate layer, Cardan Auth UI, used by cardan-academy-nuxt,
cardan-auditor-nuxt and cardan-all-access-nuxt; its documentation is `auth/README.md`.

## What Important means here

Reserve 🔴 Important for findings that would break behavior or accessibility
in the projects that extend the layer:

- Accessibility regressions against WCAG 2.2 A/AA: removed or wrong ARIA,
  missing accessible names, broken keyboard or focus behavior, lost
  label/error associations, color-only meaning, status changes that are no
  longer announced, targets smaller than 24×24px, or motion that ignores
  `prefers-reduced-motion` (use the `--duration-*` tokens, which collapse to
  `0s`).
- Contrast: text below 4.5:1 or graphics and UI boundaries below 3:1, in
  light **or** dark mode. Check both: the tokens in `app/assets/css/main.css`
  have separate values under `.light-mode` and `.dark-mode`, and some are
  `color-mix()` values that need to be worked out.
- Reflow: a component that scrolls horizontally or loses content at 320px
  wide.
- A component that starts to depend on something in `app/assets/css/main.css`
  (a design token, a reset or another global rule) that is not defined
  there, or not listed in MIGRATION.md with a value that keeps the current
  look of existing projects. The layer does not load `main.css`: it is a
  template that each project copies into its own `main.css`, because a
  stylesheet shipped by the layer would be one more render-blocking request
  (PageSpeed). Anything a project's copy lacks silently breaks its styling.
- Breaking changes for projects without a note in MIGRATION.md: a renamed or
  removed prop, variant, slot, emit, class name, exported type, composable,
  page or translation key, or a changed default value.
- i18n: a user-facing string that does not go through `$t()`, or a key that
  is not in **both** `nl.json` and `en.json` (`i18n/locales/` for the
  components, `auth/i18n/locales/` for the auth layer). Projects then show
  the raw key.
- Unsafe HTML: a new `v-html` on text that MarkdownPreview did not render.
- Incorrect logic or state: a `useState` key that collides, reactive state
  that goes stale, listeners or observers that are not cleaned up.
- A broken step in one of the auth flows below.
- A test bent around a defect (a looser assertion, a class check in place
  of behaviour) instead of a fix or a named `it.todo`: it hides the
  regression it should catch. Tests follow CLAUDE.md's Tests section.

Style, naming and refactoring suggestions are 🟡 Nit at most.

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
  can be sent again.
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
  or the `passwordPolicy` setting.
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

- Components use design tokens, never hard-coded colors, sizes, radii or
  durations. Exceptions: the fixed artwork colors in `CardanLogo` and in
  LanguageSelect's flags, the black video area in `VideoPlayer` and the hue
  slider in `RangeInput`.
  A gap, margin or padding whose rem value equals a step of the space scale
  is the `--space-*` token (`gap: var(--space-md)`), a default in `var()`
  included; a value off the scale stays a plain value. Space between text
  and what belongs to it is a `--flow-*` token.
- No chain that papers over a renamed token:
  `var(--new-token, var(--old-token))`. A bare read is preferred, not
  required: a default in `var()` that makes sense, such as
  `var(--button-radius, var(--radius-md))`, is not a finding.
- Components never use the `--cardan-*` primitives; only the semantic
  `--color-*` tokens in `main.css` do.
- Text and icons on tinted (`-bg`) surfaces are `--color-text`, or the
  matching `--color-*-text` token where the color is the message (a status,
  a link); never another color's `-text` token. `--color-grey-text`, also
  EmptyMessage's, sits on a neutral surface (the page, a card, a dialog, an
  input, `--color-grey-bg`, `--color-grey-light`), never on a colored tint:
  EmptyMessage goes on a regular card (`--color-card-bg`).
- Custom CSS: nested classes, logical properties
  (`margin-inline`, `padding-block`, …), mobile-first.
- A styled element has a class of its own. A tag selector under a parent
  class (`.products-page ul`, `.product-monitor p`) is a finding: it reaches
  the same tag in every component rendered inside, such as a ComboBox's list
  or a Dialog's text. Not a finding: markup the file does not render itself
  and that cannot carry a class, such as rendered Markdown or the content of
  a slot (Table's `th`, Card's headings).
- A new `useState` key starts with `cardan-ui:` (`cardan-auth:` in the auth
  layer), and a new `@keyframes` name with `cardan-` (`cardan-auth-`): both
  are global, so a plain name collides with a project's. A keyframe two
  components use lives once in `app/assets/css/keyframes/`, imported by a
  path relative to the component. `test/namespaces.test.ts` pins both.
- The `cardan` plugin under `plugins/cardan` is what every Cardan project
  loads: a change to its guidelines, reviewer, hook or skills reaches them
  at their next plugin update. A change to it alone goes to the
  `cardan:plugin-reviewer`; in a change with other files it is reviewed
  here with that reviewer's checks (see the cardan-reviewer agent), and
  `claude plugin validate ./plugins/cardan` must pass.
- Common translations belong here: a string that several projects need
  (buttons like Close, Save or Cancel, generic labels and errors) goes into
  the layer's locale files, as the auth strings did, so projects don't each
  keep a copy.
- MarkdownPreview stays safe by default: raw HTML is shown as text,
  `{…}` sets only `lang`, `dir` and `class`, and an image loads only from
  the page's origin or a first-party host in `cardan.markdownImageHosts`,
  else it is a link. `trusted` is for text the team wrote.
- Props are typed; shared types live in `app/types/index.ts` as
  `declare global`.
- No new external dependencies unless clearly necessary, and nothing loaded
  from a CDN at runtime (projects run a strict Content Security Policy).
- Icons are Material Symbols (`material-symbols:*-outline-rounded` first)
  and decorative unless a text label is missing.
- A change to a component that has a test comes with an updated or new
  test; without one it is a 🟡 Nit.

## Do not report

- Type errors elsewhere than in the change: `pnpm run typecheck` passes on
  `main`, so a type error the change introduces is a finding, one the
  base branch already has is not.
- Anything `pnpm run lint` (ESLint) already enforces, or formatting.
- `pnpm-lock.yaml`, `.playground/public/**`, and generated or vendored code.
- Code style in the playground pages under `.playground/`; they are
  documentation. Accessibility problems in them still count.
- A missing test for a change to a component that has no test yet and is
  not a form component or dialog: the suite under `test/` covers those with
  axe and is growing from there.

## Cap the nits

Report at most five 🟡 Nits per review; summarize the rest as "plus N
similar items." If everything found is a Nit, lead the summary with
"No blocking issues."

## Verification bar

Behavior claims need a `file:line` citation from this repository, not an
inference from naming. Contrast claims need the two colors and the ratio,
for the mode they apply to. For claims about how a consuming project is
affected, state the assumption explicitly: those projects are not in this
repository.

## Re-review convergence

After the first review round, report Important findings only; suppress new
nits unless the changes since then introduced them.

## Summary shape

Open the review with a one-line tally, e.g. `1 important, 3 nits`, followed
by one sentence on whether the change is safe to merge for the projects
that extend the layer, and whether MIGRATION.md covers what they need to do.

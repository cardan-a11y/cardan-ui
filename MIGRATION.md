# Upgrading Cardan UI

This guide is for developers of projects that extend the layer. Each section says what a project must do or check for a release: new tokens for its `main.css`, renamed props or classes, modules or CSP hosts. The components read their design tokens from the project's own `main.css`, a copy of the template in [`app/assets/main.css`](app/assets/main.css), so a token a release adds has to be pasted there.

A release that needs nothing from projects has a one-line section that says so; what it changed is in the playground's changelog ([`.playground/pages/changelog.vue`](.playground/pages/changelog.vue)). The newest minor is at the top. Within a minor, its own notes come first, by topic, and its patch releases follow, newest first. The projects are kept up to date, so the file only holds the five most recent releases that ask something of them, with the one-line sections in between: each release that asks something removes the notes older than that. Older notes are in the history of this file (`git log -p MIGRATION.md`).

## Upgrading to 2.8

Changed: **Nuxt 4.7.1**. The layer is built and tested on `nuxt` `^4.7.1` and no longer adds its global types to the project's generated tsconfig, which a project's typecheck needed on Nuxt 4.6. Update `nuxt` to `^4.7.1` on the branch that takes this release. A link to the current route is now current in a vitest mount too (`aria-current="page"`): a project test that mounts a navigation at `/` with a link to `/` mounts it on the page it is for (`mountSuspended`'s `route` option). A server test that mocks `$fetch` at `#build/fetch.mjs` mocks `#build/fetch`, where 4.7 auto-imports it from (cardan-auditor-nuxt's `test/unit/serverAuth.test.ts`).

New: **Pagination takes the `meta` of a paged API answer** (`PaginationMeta`), `<Pagination v-model:page="page" :meta="users?.meta" />`, in place of `:last-page`. Nothing to do: `last-page` stays, for a list the page slices itself, and `total`, which Pagination never showed, is deprecated and goes in the next major. cardan-academy-nuxt and cardan-auditor-nuxt can drop that glue when they next touch a paged list. A page with more than one Pagination gives each a `label`, the navigation's name ("Pagination" without it), so the landmarks differ; the auth layer's members and invitations tables do.

Changed: **Button styles a link as current by `exact`**. With `exact` (the default) a link looks current on its own page only, as its `aria-current` already said; before, it also looked current on a child route (an Overview tab on its Monitor sibling). The variants style the new class `button--current` instead of `router-link-active`. Check: a navigation Button that should look current on the pages under it takes `:exact="false"`, which also gives it `aria-current="true"` there.

Changed: **Radio's `description` is `instruction`**, as on Checkbox and the other fields, and RadioGroup's `descriptionKey` is `instructionKey`; the text's class is `instruction`, its id `instruction-<id>`. Check: a RadioGroup with `description-key` (All-Access's ProductAddDialog) takes `instruction-key`, else its options lose their text.

New in the auth layer: **a role's instruction under its radio**: OrganizationInviteDialog, OrganizationUserDetails and OrganizationUserEditForm take `roleInstruction`, a function like `roleLabel` that gives a role's explanation, or `undefined` for none.

New in the auth layer: **the organisation's members, settings and invitations**. OrganizationUsersTable, OrganizationInvitationsTable (an open invitation's "Send again" and "Withdraw" in one Actions menu per row) and OrganizationInviteDialog list members and invite; OrganizationUserDetails and OrganizationUserEditForm edit one member, with an optional `is_active` switch and a delete that asks first (`removal="account"` or `"membership"`); OrganizationSettingsForm saves the default language, required multi-factor authentication and, on the Academy, the anonymisation of idle student profiles; OrganizationInvitationAccept opens and accepts an invitation without signing in. New `cardanAuth.endpoints` keys: `users`, `invitations`, `publicInvitationVerify` and `publicInvitationAccept`, with the Academy's paths as defaults and `{organization}` or `{invitation}` filled from a prop. Nothing to do: a project with components of the same names (the Academy's `components/organization/`) keeps its own until it removes them, and an app that adopts the invitation component adds its page to `cardanAuth.authPages` (`['/invitations/']`), as the README's "Accepting an invitation" shows. What differs between the Academy's and All-Access's APIs is a prop, listed in the README's "Organization: members and invitations".

Changed: **`runAxe()` checks the target size (WCAG 2.5.8)**: it switches on axe-core's `target-size` rule, which axe leaves off, so a project's browser suite may now fail on a control under 24 by 24px that has another target inside a 24px circle on its centre. Run `pnpm test:browser` against this release and fix what it names: make the control's own box 24px (axe measures the element, not a `::before` or `::after` that enlarges the click area), or give it room. A target the project accepts for now goes in the spec's own list of known violations with its cause (`rule: 'target-size'`), as `KNOWN_VIOLATIONS` in the layer's `test/browser/pages.spec.ts` does, so the test fails once it is gone.

New: **browser helpers for three more criteria**, in `test/browser/helpers.ts`: `focusObscuredBy()` tells what covers the focused element entirely (WCAG 2.4.11), with no list of sticky parts; `setTextSpacing()` sets the four values of 1.4.12; `cutOffAfter()` names the text a change cuts off in a box that clips, for text spacing and for a viewport of half the size (1.4.4); `sideScroll()` is how far the page scrolls sideways. The layer's `test/browser/wcag.spec.ts` runs them over every playground and auth page. Nothing to do: a project that wants them in its own sweep follows that spec.

Changed: **the Tooltip trigger and Switch are 24px targets**. The Tooltip's button has `padding: 0.25rem` and `margin: -0.25rem` (and a minimum of 1.5rem each way) in place of the invisible `::after` around it: an icon of 16px sits where it sat, and its focus ring too. Check a project rule that sets the padding or a margin of `.tooltip-trigger-button`: with a padding of its own it also sets `margin: 0`, or the button overlaps its neighbour by 4px (cardan-auditor-nuxt's TooltipChip does; cardan-cms-nuxt's TableTooltip sets neither). Switch's button is at least 1.5rem high, about 2px more than it was with a one-line label.

Check, for a project that skipped 2.7.3: since that release the contrast check (`contrastPairs()` in `test/browser/helpers.ts`) also pairs `--color-grey-text` with every `--color-*-bg` tint, since EmptyMessage keeps that grey on a tint. Run the project's contrast test against this release, and fix a pair under 4.5:1 in its `main.css`. cardan-cms-nuxt's grey misses it on six tints in light and dark mode; the softer `--color-grey-text` of the next release passes on all of them.

Removed: **`--color-secondary-hover`** leaves the template: no component reads it since Button's secondary variant hovers on a mix of `--color-grey-light` and `--color-black`. Nothing to do; a project may delete it from both modes of its `main.css`.

## Upgrading to 2.7

Changed: **the font size scale has a 20px step**, a new `--font-size-xl`, between `lg` (18px) and the old `xl` (24px). Every name above it moves up one, so the scale keeps nine names and 4rem (64px) goes:

| Token               | 2.6             | 2.7                |
| ------------------- | --------------- | ------------------ |
| `--font-size-lg`    | 1.125rem (18px) | 1.125rem (18px)    |
| `--font-size-xl`    | 1.5rem (24px)   | **1.25rem (20px)** |
| `--font-size-xxl`   | 2rem (32px)     | 1.5rem (24px)      |
| `--font-size-xxxl`  | 3rem (48px)     | 2rem (32px)        |
| `--font-size-xxxxl` | 4rem (64px)     | 3rem (48px)        |

`xxs` to `lg` and the `FontSize` type do not change. The layer's components, and `h2` and `h3` in the template, read the new names, so they keep their size.

- **Do both in one commit, never one without the other**, on each project's `chore/cardan-ui-2.7.0`. A project that builds 2.7.0 with its old block renders the layer's text and icons one step too large (FileInput's and Popover's icons at 32px instead of 24px, the auth layer's MFA code field at 64px); a project that takes the new block without shifting its own uses renders its own text one step too small.
- **The release order is a step of its own.** The projects extend `github:cardan-a11y/cardan-ui` unpinned, so every build after 2.7.0 reaches `main` has the new names. So: Cardan UI 2.7.0 to `main` first, then the four adoptions right after (the Academy's and the Auditor's through `develop` into `main`), with no other build of a project in between. `pnpm test:projects --branch chore/cardan-ui-2.7.0` passes before the release.
- **Shift the project's own uses one name up** in one pass, so nothing moves twice, over `app/` and any other folder with templates or MDC content (cardan-support-nuxt's `content/`), and then search the branch for `font-size-x` and `size="x`, since unmerged work may add uses:

  ```bash
  # tokens: xl→xxl, xxl→xxxl, xxxl→xxxxl, xxxxl→xxxxxl
  grep -rl --null -e '--font-size-x' app content | xargs -0 perl -pi -e 's/--font-size-(x+)l\b/--font-size-x$1l/g'
  # props: font-size, icon-size, close-button-icon-size, button-icon-size …
  grep -rlE --null -e '(font|icon)-size="x+l"' app content | xargs -0 perl -pi -e 's/((?:font|icon)-size=")(x+)l"/$1x$2l"/g'
  ```

  Pass the files through `grep --null | xargs -0` as above. In a variable (`files=$(grep -l …); perl … $files`) zsh does not split them into words, so perl gets one long name and changes nothing, and a bare `$(grep -l …)` splits a path with a space in two. The lines work in zsh and bash, with macOS's grep and GNU's; list the project's folders with templates or MDC content in place of `app content` (grep names a folder that does not exist).

  A value bound in script (`:icon-size="size"`, `size: 'xl'`) is not caught by them: search for it by hand.

- **Then replace the `--font-size-*` block in `main.css`** with the template's, by hand, since the first command shifts its names too, and set a use of 4rem that came out as `xxxxxl` back to `xxxxl` (48px): the one change on screen. Only cardan-academy-nuxt has one, the grade in `ExamResult.vue`.

Removed: **MultiSelect and YouTube**, deprecated since 2.6 for ComboBox (with `multiple` for several values) and VideoPlayer, with their translation keys `multiselect.items-selected` and `error.youtube`. The layer no longer lists `@vueform/multiselect`, in its dependencies or in what Vite pre-bundles and vitest inlines.

- **Nothing to do** for the four projects: none uses either component or key. A project that still has `@vueform/multiselect` installed for the layer can remove it. `@nuxt/scripts` stays, for CookiesDialog.

New: **`useApiAction()`**, the steps around a save: `const { run, loading, errorData } = useApiAction()`, then `await run(() => client(url, { method: 'PATCH', body }), { success, errorToast, onError })`, which answers `{ ok: true, data }` or `{ ok: false, error }`. It clears `errorData` and its own last toast when a run starts, and refuses a run of the same action while one runs (`{ ok: false }`, no request): one `useApiAction()` per action, such as one per table row. No project has a composable of that name.

- **Nothing to do**: a project converts its own `try`/`catch`/`finally` around a save when it wants to. A failure shows a toast only with `errorToast`, never from an open modal Dialog or MobileMenu. Toast, and the `Toast` of `createToast()`, take a new `lang` for a label in another language than the page; the error toast sets it from the API's `Content-Language`.

New: **shared utilities** that projects kept their own copies of: the global type `PaginationMeta` (the `meta` of a Laravel API's paged list, with `from` and `to` `null` on an empty page), `responseStatus()`, `isNetworkError()` and `isRetryableError()` next to `extractApiError()` (`responseStatus()` moved there from the auth layer, which still uses it), and `saveBlob(blob, fileName)`.

- **A project that declares `PaginationMeta` globally removes its own in the commit that upgrades**: two global declarations of one name fail the typecheck. cardan-academy-nuxt and cardan-auditor-nuxt (`app/types/api.ts`) and cardan-cms-nuxt (`app/types/statamic.ts`) have one; cardan-support-nuxt has none.
- **Optional**: a project's own util of the same name shadows the layer's, so nothing changes until it removes it (cardan-academy-nuxt's `isNetworkError()` and `isRetryableError()` in `app/utils/errors.ts`; the `saveBlob()` of cardan-academy-nuxt and cardan-auditor-nuxt in `app/utils/download.ts`). The layer's `isNetworkError()` is false for a request its caller aborted, `isRetryableError()` also retries a 408 or 429, and `saveBlob()` revokes the URL one task later, as the Auditor's does (the Academy's after 1000 ms); the Academy's `errorStatus()` becomes `responseStatus()`, which also reads an error Nuxt unwrapped.

Changed: **MobileMenu closes when the route's path changes** (`close-on-navigate`, on by default), after a link in it or the browser's Back button, and its `closeDialog()` returns a promise that resolves once it has closed, as Dialog's does (so `await useDialog('menu').close()` waits too). An `openDialog()` during the exit animation of either now opens once that has played, where it did nothing.

- **Remove the project's own watcher** that closes a MobileMenu on `route.path` (cardan-support-nuxt's `TheHeader.vue`). A menu that must stay open across a navigation, such as filters that change the path, takes `:close-on-navigate="false"`. A `@click` that closes the menu from a link can stay: a link to the page already shown changes no path.

Removed: **LoginForm's `fields` slot**, whose fields were shown and never sent. New in the auth layer: **every sign-in ends in `useAuth().completeSignIn()`**, after a password, the challenge or a reset: it fires nuxt-auth-sanctum's `sanctum:login` hook, which the layer never fired before, sets the MFA setup reminder (as before, not after the challenge) and empties `useLoginEmail()` (auth/README.md, "After a sign-in").

- **Nothing to do**: no project fills the slot or renders `<LoginForm>` outside a test, and none hooks `sanctum:login`. An app's own login page no longer needs `@success="remindMfaSetup"`; it does no harm.

Changed: **the skip link's target shows no focus ring**, like the shell after a navigation: AppShell gives the element with `id="main"` in it a transparent outline on focus, which forced colors make visible. cardan-cms-nuxt drops its stopgap rule `[id='main']:focus` in `app/layouts/default.vue`; the other projects have nothing to do.

New: **AppMain, AuthHosts and AccountMenu**, additive. AppMain is the layout's `<main id="main" tabindex="-1">`, named with the layer's `aria.main-content`; an element in it takes the skip link's target over with `useSkipTarget()`, once it has mounted, so a server-rendered page has one target in its HTML (AppMain) and the page's own after hydration. The auth layer's AuthHosts mounts LogoutDialog, PasswordConfirmationDialog, ConfirmDialogHost and ToastManager; AccountMenu is the signed-in user's UserMenu with the name (a `name` slot replaces its line, to add roles), the address, ThemeSelect, LanguageSelect with `language`, an `items` slot for the app's links and signing out; `icon` replaces the initials on the trigger (an offline sign), and it exposes `hideMenu()` and `focusMenu()` as UserMenu does. A project adopts them in place of its own:

- **cardan-auditor-nuxt** removes its `app/composables/useSkipTarget.ts` (`provideSkipTarget()` and `useSkipTarget()`) in the commit that adopts AppMain: its own `useSkipTarget()` shadows the layer's, and a claim through it does not reach AppMain.

New: **SkipTarget, `useSkipPast()` and `skipLinkLanding()`**, so the skip link passes what repeats inside `<main>` (WCAG 2.4.1). `<SkipTarget>` is the page's content after breadcrumbs or a page's tabs and takes the skip link's target over from AppMain (`as` for its element, `active` for a panel that is not shown). Breadcrumbs, and Tabs with the new `page-navigation`, carry `data-skip-past` and warn in development and in tests when they are inside the skip link's target once rendered: `[Breadcrumbs] is inside the skip link's target …`. A suite with the console guard fails on that warning.

- **A page with Breadcrumbs inside AppMain wraps what follows the trail in `<SkipTarget>`**, or the warning fails its test: cardan-support-nuxt's `ArticlePage.vue` and cardan-academy-nuxt's two `request.vue` pages of the catalog. Where a wrapper would break the layout, the first element after the trail is the SkipTarget itself (`<SkipTarget as="header">` in the grid of cardan-academy-nuxt's `CatalogDetail.vue`). A trail that is content, not navigation, takes `in-content`. The warning needs the layer's AppMain or the project's own `id="main"`; without either nothing is checked.
- **A project's own breadcrumbs or page tabs join with `useSkipPast(elementRef, 'Name')`**, bound to the element (cardan-cms-nuxt's `TheBreadcrumbs.vue`), and tabs that are a page's navigation take `page-navigation`, with the open panel's content as the target: a `<SkipTarget :active>` per panel, or the project's own element with `useSkipTarget()` (cardan-auditor-nuxt's profile, whose `LayoutPage` keeps its `skip-target`).
- **Optional, in the project's browser suite**: `expect(await skipLinkLanding(page)).toEqual({ landed: true, notSkipped: [] })` per page, from `../cardan-ui/test/browser/helpers`; `repeated` takes a selector for navigation the project has not marked.

Changed: **dates are day first in English**. `formatDateTime()`, and `useDate()` past a day, map the locale as numbers do (`en` is `en-GB`: `10/11/2026` and "10 November 2026" where they were `11/10/2026` and "November 10, 2026"). 2.7.0 also fixed the zone to Europe/Amsterdam and ignored a `timeZone` option; 2.7.1 replaces that with the reader's time zone (below). A full code such as `en-US` still passes as it is.

- **Check the project's pages and tests for a date text**: an English one moves to day first. cardan-academy-nuxt's `test/course/access.test.ts` builds its expected text with `toLocaleDateString(locale)` in the machine's zone, and its `'en'` case now differs. A date-time string without an offset is still read in the machine's zone: send it with one.

New in the auth layer: **the sign-in in steps** and **the password link with its token in the path**, for All-Access. With the five `cardanAuth.endpoints.signIn*` set, LoginForm asks for the address first, then the password or the first-time link (auth/README.md, "In steps"); they are `false` by default, so the sign-in stays in one step. The password page moved to `pages/reset-password/[[token]].vue`: it serves `/reset-password?token=…&email=…` as before and `/reset-password/{token}`, and `?first_password=1` sets a first password. `isAuthPage()` knows `/reset-password/` as a prefix.

- **Nothing to do**: no project overrides the password page or sets the new endpoints. An app that replaces the password page later does so at `pages/reset-password/[[token]].vue`. Its route changed in name and path: `reset-password-token` (was `reset-password`) and `/reset-password/:token?` (was `/reset-password`). No project navigates by the name; a project test that lists route paths updates the path (cardan-auditor-nuxt's `test/unit/permission.test.ts` did).

New: **icons on a static host**: a static SPA (`ssr: false`, built with `nuxt generate` and served without a Nitro server) sets `icon: { provider: 'none' }`, so the browser asks no one for an icon, and keeps every icon it shows in the client bundle (README, "Icons in an SPA"). Under `'none'` an icon outside the bundle stays empty and logs the console warning `` [Icon] failed to load icon `<name>` ``, which the browser suite's console guard does not count. The harness's `serve()` takes `static: true` to build a static app and serve it as a static host does, for such an SPA's browser suite.

- **Nothing to do** for the four projects: each runs a Nitro server, and the layer's config does not change. A new static SPA sets `'none'`, copies `test/icons.test.ts` for its own `app/` folder and lists every icon whose name is built from a value in its `icon.clientBundle.icons`.

New in the auth layer: **SessionTimeoutDialog and `useSessionTimeout()`**, the Academy's session warning (WCAG 2.2.1), which AuthHosts now mounts. It reads `cardanAuth.endpoints.session` (`/api/v1/session`) and extends through `sessionExtend` (`/api/v1/session/extend`), new keys with the Academy API's paths as defaults; both `false` switch it off. The status type is the global `AuthSessionStatus`, the texts the auth layer's `session.*` keys.

- **cardan-academy-nuxt: nothing breaks on the day it builds 2.7.0.** Its own `app/composables/useSessionTimeout.ts` keeps serving its own code, while the layer's SessionTimeoutDialog imports the layer's, so neither the typecheck nor a mounted AuthHosts picks the Academy's up; its layout keeps mounting `TheSessionTimeoutDialog`, and its `session.*` keys and global `SessionStatusData` sit beside the layer's without a clash. **It adopts the layer's in one commit with AuthHosts**, removing `app/components/the/TheSessionTimeoutDialog.vue` (and its place in `app/layouts/default.vue`), `app/composables/useSessionTimeout.ts`, `SessionStatusData` in `app/types/api.ts`, the `session` block of both locale files, `test/session/session-timeout.test.ts` and `test/session/session-dialog.test.ts` (the layer has them); `test/browser/session.spec.ts` keeps only what is the Academy's own, such as the warning on `/mfa-setup`, with the layer's texts and button names: the layer's dialog has no Close button and Escape does not close it, so a test that closed the warning that way presses "Extend session". Mounting AuthHosts while its own dialog stays would show two warnings.
- **cardan-auditor-nuxt** sets `session: false` and `sessionExtend: false` under `cardanAuth.endpoints` in `app/app.config.ts` in the commit that mounts AuthHosts: its API has no session routes. Without them the dialog sends one request per sign-in, which a 404 stops, and the browser suite's API fake fails on it.
- **cardan-cms-nuxt and cardan-support-nuxt**: nothing to do; they do not use the auth layer.

New: **the README says what a static SPA's build inlines** under a strict Content Security Policy (README, "A static SPA under a strict CSP"): with `experimental: { entryImportMap: false }`, two inline scripts run, the layer's color-mode script and Nuxt's runtime config, and `script-src` takes `'self'` plus their sha256 hashes, computed by the app's build after every `nuxt generate`. The config script's hash changes with every build.

- **Nothing to do** for the four projects: each is served by its Nitro server, and the layer's config does not change. A static SPA turns the import map off, writes the hashes in its build and tests its build under that policy, as `test/browser/static/csp.spec.ts` does.

Fixed in the auth layer: **signing out of a session the API has already ended**. LogoutDialog and the sign-out link of `/mfa-setup` sign out through the new `useAuth().signOut()`: a 401 from the API, or a click while the user is already a guest, now counts as signed out, so `sanctum:logout` fires (the typed address and the MFA setup reminder are forgotten) and the app goes to `redirect.onLogout`, where the dialog showed "Unauthenticated." and stayed.

- **Nothing to do.** A project's own `sanctum:logout` listener now also runs after such a sign-out (cardan-academy-nuxt's `app/plugins/cart-privacy.client.ts` and `app/composables/useSessionTimeout.ts`, which is what they are for). A sign-out button of a project's own calls `signOut()` instead of `logout()` to get the same; none of the four has one.

New in the auth layer: **a 401 during use ends the session with a message**. When any request gets a 401 while a user is signed in (outside a sign-out), the layer's `cardan-auth:session-ended` plugin loads `redirect.onAuthOnly` afresh with `?redirect=` back and `?locale=` in the interface's language (as SessionTimeoutDialog's "Sign in again" now does too), and shows "You have been signed out: your session has ended" there (`session.ended`); until now the user became a guest in place and every request showed "Unauthenticated.". An open SessionTimeoutDialog says it instead. A dialog of a project's own that says it itself hooks `cardan-auth:session-ended` and sets `announced` (auth/README.md, "When the session ends during use"). `redirectIfUnauthenticated` stays off.

- **cardan-academy-nuxt, the day it builds 2.7.0 unchanged:** a 401 mid-use now loads `/login?redirect=…` with the message, where the user stayed on the page as a guest. Until it adopts the layer's dialog (the entry above), its own `TheSessionTimeoutDialog` must handle `cardan-auth:session-ended` and set `announced` while it is open, so it says the end itself, as the layer's dialog does: without that, a 401 on its own extend loads the login page before its dialog can say the session ended (its `test/browser/session.spec.ts`, "an extend refused as signed out shows that the session ended, not an error", fails). Its `chore/cardan-ui-2.7.0` branch does this. Its `app/plugins/cart-privacy.client.ts` hooks `sanctum:logout`, which an ended session does not fire, as before: check whether the cart must also be cleared then (the page load empties memory, not storage).
- **A test helper that empties the user without `sanctum:logout`** (a project's `signOut()` fixture, `user.value = null`) now starts the ended-session load a task later, with a navigation the test did not ask for. Such a helper fires `sanctum:logout`, or registers a one-time `cardan-auth:session-ended` handler that sets `announced`, as cardan-academy-nuxt's `signOut()` fixture on its `chore/cardan-ui-2.7.0` branch does.
- **cardan-auditor-nuxt:** nothing to change; a 401 mid-use now goes to `/login` with the message. Its `useUserProfileDetails()` treats a guest's 401 as silent, which still holds: a guest has no session to end.
- **cardan-cms-nuxt and cardan-support-nuxt:** nothing; they do not use the auth layer.

New: **LanguageSelect and ThemeSelect take `variant="field"`**, a form field on RadioGroup (`v-model`, `label`, `name`, `required`, `custom-error`, `show-invalid`) with a flag before each language and an icon before each theme, in the tiles of the Academy's profile form. The default, `variant="menu"`, is the menu's group as before; ThemeSelect now also emits `change`, as LanguageSelect does. RadioGroup and Radio have a `tile` variant (the label as a bordered tile, the radio hidden) and RadioGroup an `option` slot for an option's label content.

- **Nothing to do**: a project's own language or theme fieldset can go once it uses ProfileForm (below), which renders these.

New in the auth layer: **ProfileForm, the onboarding dialogs and the menu's save to the profile**, the Academy's components made shared (auth/README.md, "Profile, language, theme and onboarding"). `ProfileForm` saves the profile to the new `cardanAuth.endpoints.profile` with the new `profileMethod` (`'PUT'` by default): JSON, or with a picture a multipart `POST` with `_method`; `fields` picks the fields, `name-fields`, `email-editable` and `avatar-endpoint` fit an API's shape. `UserOnboardingDialog`, `OrganizationOnboardingDialog` and `useOnboarding()` read the new `endpoints.onboardingUser`, `onboardingOrganization` and `organization` (`{organization}` is the user's `organization_uid`), and open with `useDialog('auth:user-onboarding')` and `useDialog('auth:organization-onboarding')`. A theme or language picked in AccountMenu is now saved to the profile when `themeField` or `localeFields` names its field (`useProfileSave()`). The global types `ProfileUser`, `ProfileField`, `JobFunction`, `JobFunctionOption`, `Weekday` and `OnboardingOrganization` are new; the texts are the auth layer's `profile` and `onboarding` keys.

- **cardan-academy-nuxt** renders `<ProfileForm :fields="['avatar', 'name', 'email', 'jobFunction', 'description', 'language', 'theme']" />` on `account/profile.vue`, opens the layer's dialogs with the `auth:` keys on the dashboard and `organization/settings.vue`, and removes its copies: `UserProfileForm.vue`, `UserLanguageFieldset.vue`, `UserThemeFieldset.vue`, `UserOnboardingDialog.vue`, `OrganizationOnboardingDialog.vue`, `useOnboarding.ts` (its own shadows the layer's in a page until it goes), `useProfileThemeSave.ts` and its call in the layout, `assets/onboarding-dialog.css`, the moved keys, and their tests. It overrides `onboarding.user-title`, `onboarding.user-description`, `onboarding.user-save` and `onboarding.user-completed` with its own texts ("Je Cardan Academy account instellen", "Opslaan en naar dashboard", "… Veel plezier met leren!"). The skipped organisation step is now kept under `cardan-auth:organization-onboarding-skipped`, so a manager who skipped it this session is asked once more after the upgrade.
- **cardan-auditor-nuxt** sets `endpoints: { profile: '/api/profile', onboardingUser: false, onboardingOrganization: false, organization: false }` and `profileMethod: 'PATCH'` in `app.config.ts`, renders `<ProfileForm name-fields="single" email-editable avatar-endpoint="/api/profile/profile-picture" avatar-field="profile_picture" :avatar-max-kb="2000" :avatar-url="user?.data.image" />` on its profile pages, and removes `UserProfileForm.vue`, `useAvatar.ts` and the pages' own save code. Its menu's language is saved to `language` from now on.
- **Nothing to do for any other project**: the menu saves only a field `localeFields` or `themeField` names, and the form and dialogs only render where a page puts them. An API without a profile route sets `endpoints.profile: false`.

### Next release

The template's secondary text, `--color-grey-text`, is softer, so it stands apart from the body text: `var(--cardan-warm-grey)` (`#5b544c`, a grey with the beige-sand hue) in light mode instead of `--cardan-body-grey`, and `var(--cardan-dark-text-67)` (`#aeaeae`) in dark mode instead of `--cardan-dark-text-secondary` (`#e8e8e3`), which the template no longer has. It keeps 4.5:1 on every surface the layer puts text on. A project pastes the two new primitives into its `main.css`, points `--color-grey-text` at them in both modes, and drops `--cardan-dark-text-secondary` once nothing else reads it. Until then it keeps its darker grey, which passes as well, except in cardan-cms-nuxt: its own grey (`hsl(0 0% 40%)` light, `hsl(280 20% 65%)` dark) misses 4.5:1 on six of its tints, a pair the check has held since 2.7.3, and the two new values pass there, so cms takes them with this release. The contrast check in `test/browser/helpers.ts` (`contrastPairs()`) now also checks the text tokens on `--color-grey-bg` and `--color-grey-light`. A project's own suite runs these pairs against its `main.css` at its next layer update.

```css
--cardan-warm-grey: #5b544c;
--cardan-dark-text-67: #aeaeae;
```

Changed: **the title of a card that is one link has no underline**: the whole card shows that it is a link, and its focus ring stays. A project that copied the `clickable-card` block (2.7.3) adds the rule to it:

```css
  .clickable-card-link {
    text-decoration: none;
  }
```

### 2.7.3

Changed: **a Button that links to another origin opens in a new window by itself**, with the icon and "(open in new window)" in its name, as a link in Markdown already did. An `http(s)` address in `to` or `href` on the page's own origin, a relative address, `mailto:` and a `download` keep the window. `target="_self"` keeps a link to another site in the window; an explicit `target` always wins.

- **Check the project's Buttons and MenuList items with an address on another site**: each now opens a new window. Add `target="_self"` where that is wrong, and drop a `target="_blank"` that only said what is now the default.
- `external` no longer needs to be set for such an address: NuxtLink treats an absolute URL as external already.

New: Button's `font-weight` (`regular` to `extrabold`, the `FontWeight` type), medium by default.

New: **Button's `disabled-tooltip-text`**, the reason a button with `disabled` or `aria-disabled` is unavailable, in a tooltip on hover, on focus and on a press, and as the button's description. The button stays focusable with either prop; with `disabled` a press emits no `click`. `aria-describedby` is now a prop of Button, which adds the tooltip to it. Nothing to do.

New: **the helper classes for a card that is one link**, in the `main.css` template: `clickable-card` on the card, `clickable-card-link` on the link in its heading (a plain link, not a Button), which then covers the whole card, and `clickable-card-control` on any other control in the card, so it stays clickable. The link's area has Card's radius (`--card-radius`, else `--radius-lg`). Copy the block after `.button-group` into the project's `main.css` to use them.

New in the auth layer: **`cardanAuth.mfaReplace`**, off by default. With it on, `MfaSettings` offers an account that must keep MFA (`mfa_required`, not `mfa_exempt`) "Use another app" in place of "Set up MFA again": `MfaDialog` sends `force: true` to `endpoints.twoFactorAuthentication` and walks through the setup steps, without switching MFA off first. New messages `mfa.replace`, `mfa.replace-description`, `mfa.replace-app-description` and `mfa.replace-done`, and `useMfaDialog().openMfaReplaceDialog()`.

- **cardan-all-access-nuxt** sets `cardanAuth: { mfaReplace: true }` in `app.config.ts`: its API refuses the `DELETE` for an account that must keep MFA, and its `force` keeps the current app until the new one is confirmed.
- **Nothing to do for any other project.** Turn it on only once the project's API handles `force` that way: with Fortify's stock action the old app stops working the moment the request is sent.

Changed: Table's header cells (`th` in `thead` and `tbody`) are semibold instead of medium. Nothing to do.

Changed: **a navigation to another path closes the toasts** the user has seen. A toast created since the user's last click or key press (or the back button), such as the "Saved" of `useApiAction()` before a `navigateTo()`, stays on the next page and closes at the navigation after it. A change of only the query or hash (filters, pagination) closes nothing. Nothing to do; a project that closed its toasts on navigation itself can drop that code.

New in the auth layer: AccountMenu's `under-name` slot, a line of its own under the name, before the address, in the address line's look, such as the organisation. Nothing to do.

Removed: **UserMenu's own sign-out dialog**, deprecated since 2.6.0: its `logout` prop, `openLogoutDialog()`, `closeLogoutDialog()` and the `general.sign-out-confirm` message. No project uses them, so there is nothing to do; a project that does mounts the auth layer's `<LogoutDialog />` (or AuthHosts) and calls `hideMenu()`, then `useLogoutDialog().open()`.

### 2.7.2

The layer's components with an `<hr>` (AccountMenu, MenuList, ProfileForm, LoginForm and the MFA and password dialogs) set its `margin-block` themselves, so a divider no longer takes the browser's 0.5em in a project without a margin reset: AccountMenu's dividers touch the lines around them in every project, as they already did in the Academy and the Auditor. The `main.css` template's `:where(hr)` gets `margin-block: 0` as well; a project that copied the 2.7.1 rule adds the line. Nothing else to do; cardan-academy-nuxt can drop the `hr` rule of its stopgap on `.user-menu-popover` once its own `hr` rule has `background-color: var(--color-grey-light)`; the stopgap's width stays.

The template's `:where(h1)` has a fixed `font-size: var(--font-size-xxxl)` (2rem, as `h2`) instead of `clamp(2rem, 3.4vw, 3rem)`, which grew with the window to 48px. A project that copied the template changes the line; cardan-all-access-nuxt's first build already has the fixed size, and the other projects never used the clamp.

The `main.css` template has `:where(.button-group)` again, a row of buttons that wraps, which 1.5.10 moved into the playground by mistake. The auth layer's MfaSettings needs it to lay out its buttons in a row. cardan-all-access-nuxt copies it into its `main.css`; cardan-academy-nuxt and cardan-auditor-nuxt have a `.button-group` rule of their own, and the other projects do not render MfaSettings.

```css
:where(.button-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;

  > .button {
    flex-grow: 1;
  }
}
```

Button's `sidebar` variant underlines its label as the `topbar` variant does, and no longer the icon: with a mouse the line slides in on hover and stays under the current page, on a touch screen every label is underlined and the current page's line is thicker, and in forced colors hover and the current page are underlined. The line is on `.button-text`, so a project that turns it off with `text-decoration: none` on the button sets `text-decoration: none; background-image: none` on its `.button-text` instead. cardan-academy-nuxt's CourseNavLink does this for its lessons, which the accent border marks; the other projects need nothing.

The account pages' labels are the layer's in every project: `user.profile` is "Profiel" ("Profile"), no longer "Gebruikersprofiel" ("User profile"); with `password.heading` ("Wachtwoord") for the link, `password.reset` ("Wachtwoord wijzigen") for the page's heading and title, and `mfa.heading`, a project names its account pages as the Academy does. cardan-all-access-nuxt already uses them; cardan-auditor-nuxt's profile pages show the new label in their title and heading, and it and the Academy need nothing.

The projects' CI job ([`.github/workflows/project.yml`](.github/workflows/project.yml)) builds for production after the tests: `pnpm run build`, or the script a project passes as `build-script`, so a missing package or an icon of a collection the project does not install shows before a deploy. The projects call `project.yml@main`, so this reaches each project's next run when the release merges, not at its next layer build. Once it is on `main`, and not before (a caller that passes an input `main` does not know fails its run): cardan-support-nuxt passes `build-script: generate`, as its deploy runs `pnpm generate`, and cardan-all-access-nuxt passes `build-script: ''`, as its own `build` job builds already. The other projects need nothing. The job builds Nitro's default preset, not Netlify's, so a failure only that preset shows still waits for the deploy, and a run with a `layer-ref` other than `main` skips the build.

An error left in a field's `custom-error` from the attempt before shows again at the next submit of its Form that passes the browser's check, also after the user changed the value: a page that leaves the prop as it is no longer needs to switch it off and on. A page sets or clears the error in its submit handler, or clears it before the request, as `useApiAction()` and a page that empties its `errorData` already do. cardan-academy-nuxt removes `showAgain()` around `duplicatesShown` from `app/pages/checkout/participants.vue`. cardan-auditor-nuxt clears `createClientError` in `app/components/project/ProjectForm.vue` when the chosen client changes, or a failed create would show on the ComboBox again at the next valid submit of the project form. cardan-all-access-nuxt, cardan-cms-nuxt and cardan-support-nuxt use no `custom-error` and need nothing.

### 2.7.1

The `main.css` template has a default for `<hr>`: one thin line in `--color-grey-light`, which a component may recolour. AccountMenu's and MenuList's dividers and ProfileForm's rule are an `<hr>` without styles of their own, so without it they show the browser's inset border. A project whose `main.css` has no rule for `hr` copies this one. The four projects each have their own and need nothing; cardan-academy-nuxt's sets no `background-color` and colours the account menu's dividers in a stopgap on `.user-menu-popover`, which can go once its `hr` rule has the colour.

```css
:where(hr) {
  width: 100%;
  height: 1px;
  border: 0;
  background-color: var(--color-grey-light);
}
```

Changed: **dates show in the reader's time zone**, no longer always in Amsterdam time. `formatDateTime()`, and `useDate()` past a day, format a moment in the zone of the reader's browser, and a `timeZone` in the Intl options is honoured again (2.7.0 ignored it), for a time that belongs to a place. A date without a time (`2026-11-10`, as a Laravel `date` column is sent) is that calendar day in every zone. A server cannot know the reader's zone: a server-rendered page is written in Europe/Amsterdam (`serverTimeZone`), hydrates in it, and its times move to the reader's zone once it has hydrated; a page the browser renders itself (`ssr: false`, a navigation) is in the reader's zone at once. The layer's plugin `time-zone.client.ts` does this through the ref `dateTimeZone`; a project sets nothing. `dateTimeZone`, `serverTimeZone`, `dateTimeOptions()` (the Intl options of a format, which DateTime reads) and `dateWithoutTime()` (the value when it is a day without a time) are new auto-imported names: a project util of the same name shadows the layer's. No project had one on its `main` at this release.

- **Check the project's tests for a time of day**: a test that expects Amsterdam time now gets the zone of the machine, which is UTC in CI. Pin the zone in the test (`process.env.TZ` in vitest, `timezoneId` in Playwright) or compare a date without a time. cardan-academy-nuxt's `test/course/access.test.ts` builds its expected date with `timeZone: 'Europe/Amsterdam'`: it compares noon, the same day in both zones, so it still passes, and drops the option and its comment.
- **Intl options that name only a time give only the time**: `formatDateTime(date, { hour: '2-digit', minute: '2-digit' }, locale)` is "18:30", where it was "10/11/2026, 18:30", as DateTime shows it. Add the date's fields to the options where the date is wanted. No project passed such options on its `main` at this release.
- **Check each `timeZone` the project passes** to `formatDateTime()`: it was ignored and now applies. No project passed one on its `main` at this release.
- **A date-time without an offset** (`2024-12-05 16:52:24`, cardan-auditor-api's `report_date`) is still read in the zone of whatever runs the code, so every reader sees the same clock time. Send a moment with its offset or `Z` for it to follow the reader.
- **A moment at midnight UTC that means a day** (cardan-academy-api's `expires_at`, `2026-12-01T00:00:00Z`) shows as 30 November west of UTC. Send a date without a time where a day is meant, or pass `timeZone: 'Europe/Amsterdam'` at the call.

New: **DateTime**, additive: `<DateTime :datetime="finding.created_at" format="datetime" />` shows the text of `formatDateTime()` in a `<time datetime>`, in the app's language, with the same named formats or Intl options (`format`, 'long' by default; of the options, those `<NuxtTime>` takes as props, which leaves out `fractionalSecondDigits`) and the same rule for a day without a time; it renders nothing for no date. A moment is Nuxt's `<NuxtTime>`: its `datetime` is the moment in UTC (`2026-11-10T23:30:00.000Z`), and on a server-rendered page an inline script writes the reader's own time before the page shows, so the time does not change after hydration as it does with `formatDateTime()` in a template. A day without a time is a plain `<time>` with the day as it was given (`datetime="2026-11-10"`) and no script: it is the same text for every reader.

- **Optional**: a date in a template of a server-rendered page moves to DateTime. A text built in script, an attribute or a parameter of a translation stays with `formatDateTime()`.
- **A project with a Content Security Policy checks one page with a DateTime** in a browser outside Amsterdam time (Playwright's `timezoneId`) before it adopts it: the inline script needs the nonce or hash nuxt-security gives a page's scripts (cardan-academy-nuxt, cardan-auditor-nuxt). Where it is blocked, the page hydrates with a mismatch. The layer's playground has no policy, so the layer's suite does not cover this.
- A project's own component named `DateTime` shadows the layer's. No project had one on its `main` at this release.

The rest of 2.7.1 needs nothing from projects. See changelog for details.

## Upgrading to 2.6

### 2.6.3

Changed: **MarkdownPreview's safe mode shows an image only from a first-party host**: the page's own origin, or a host the project lists in its `app.config.ts`. Any other image, which told its host who read the text and when, is now a link to it with its alt text; a `data:` image, which asks no host, still shows. `trusted` is unchanged, and so is MarkdownEditor apart from its preview, which follows the same list.

- **List the hosts the project's markdown images come from**, first-party only: `defineAppConfig({ cardan: { markdownImageHosts: ['cdn.example.com'] } })`, a host (for `https`) or an origin. cardan-academy-nuxt lists the bucket the API's `AWS_PUBLIC_ASSETS_URL` points at (`cardan-lms-prod.fsn1.your-objectstorage.com`, already in its `image.domains`) and its API's origin (from `NUXT_PUBLIC_SANCTUM_BASE_URL`, which is `http:` locally: list the origin, not the bare host); every image in its production content is in that bucket, checked on 27 November 2026, so none becomes a link. cardan-auditor-nuxt lists nothing: its editor has no image button and its texts link to no upload host, but a hand-typed image from another host in a finding or comment is now a link (its stored texts were not checked). cardan-cms-nuxt and cardan-support-nuxt do not use MarkdownPreview and need to do nothing.
- **A link to another origin gets `rel="noopener"`**, and a protocol-relative link (`//example.com`) now opens in a new window as one too. Nothing to do.

Changed: **VideoPlayer asks the project's own server for a video's title**, at the layer's route `/_cardan/video/…`, which asks YouTube's or Vimeo's oEmbed on the visitor's behalf, waits at most 3 seconds and keeps the answer a day. The browser asked the provider itself on every page with a video, before anyone pressed play, and the server render waited for the provider without a limit. A URL that is no video is now a plain link, where it was a player that played nothing, and a new `title` prop skips the request.

- **Nothing to do.** Optional: remove `youtube.com`, `www.youtube.com` and `vimeo.com` from `connect-src` in the Content Security Policy (cardan-academy-nuxt, cardan-auditor-nuxt); `frame-src` keeps `www.youtube-nocookie.com` and `player.vimeo.com` for the player. In cardan-cms-nuxt the route falls under its `/**` ISR rule, which caches it an hour per video; that is fine.
- **YouTube is deprecated for VideoPlayer** and removed in the next minor. No project uses it. Until then its thumbnail comes through `/_ipx` like VideoPlayer's, no longer from YouTube on page load, and `above-the-fold` only loads that thumbnail eagerly: it no longer adds a preconnect to YouTube's image host and a preload from it.

New: **`useCookiesDialog().pushDataLayer(event)`** sends a project's own event to Google Tag Manager, such as a form submission, and drops it until the visitor has accepted cookies, or when the project has no `gtmId`. CookiesDialog is the one place that registers Tag Manager, behind its consent trigger.

- **Replace a project's own `useScriptGoogleTagManager()` with `pushDataLayer()`.** A second registration, without the consent trigger, loads Tag Manager on the page at once, before any choice: cardan-cms-nuxt's `PageBlockForm.vue` does this today on every page with a form. There `gtm.proxy.dataLayer.push({ event: 'formSubmission', … })` becomes `pushDataLayer({ event: 'formSubmission', … })`, and the call to `useScriptGoogleTagManager()` goes; its vitest mock of that composable can go too. The event of a visitor who did not accept is then dropped instead of sent. cardan-cms-nuxt does this on `chore/cardan-ui-2.6.3`, which merges only after this release is on `main`. The other projects do not use Tag Manager.
- **Accept after a Deny in the same visit now loads Tag Manager**: a Deny before any Accept cancelled the script for the rest of the visit, so the visitor's Accept had no effect until the next page load. Nothing to do.

Fixed: **FileInput's form post carries the compressed image.** Once compressorjs is done, FileInput writes the result to its input as well as to its value, and emits the new `ready` with it; a GIF, a file that is not an image or a failed compression keeps the original and emits `ready` with that. A submit before `ready` posts the original, which passed `maxFileSize`. A paste of several files puts only the first in the input, so the post carries one file. compressorjs now loads only when an image is chosen; keep it installed.

- **Remove the `formData.set(...)` that put the compressed file in the post by hand**: cardan-academy-nuxt's `UserProfileForm.vue` (`avatar`), cardan-auditor-nuxt's `FileUploadForm.vue`, `FindingForm.vue` and `TeamDialog.vue`. In `TeamDialog.vue` this also fixes `logo_dark`, which went uncompressed. Both projects do this on `chore/cardan-ui-2.6.3`, which merges only after this release is on `main`.
- **In image mode, `accept` now turns down a file of another type**, as the picker already did, also one dropped or pasted, with the wrong-type error ("Choose a file of type image."); it reads MIME types, `type/*` and extensions. Specific types are named in the field's instruction, "PNG or WEBP (max. 5 MB)"; `image/*` alone is not. Without `accept` image mode takes any file, as before, so cardan-auditor-nuxt's `FileUpload.vue` keeps taking documents. Nothing to do: the fields that pass `accept="image/*"`, cardan-auditor-nuxt's `TeamForm.vue` (both logos) and `UserProfileForm.vue`, now refuse a pasted or dropped PDF where they kept it as the value. cardan-academy-nuxt's avatar field passes no `accept` and is unchanged; it may add `accept="image/*"`.
- **Call `reset()` instead of setting `validity` or `imagePreview` from outside** (cardan-auditor-nuxt's `FileUpload.vue` and `useFileUpload.ts`): it empties the value, the input and the preview. Both refs stay exposed for now. cardan-auditor-nuxt does this on `chore/cardan-ui-2.6.3`.

Fixed: **the auth layer refreshes the identity after the MFA code is confirmed**, as it did after enabling and disabling. `MfaSetup` and `MfaDialog` emit `refresh` once the identity is fresh, and the layer's `mfa-setup` middleware no longer depends on an app's handler for it: an account with `mfa_required` whose app did not refresh was sent back to `/mfa-setup` after its recovery codes. On `/mfa-setup`, a failed refresh no longer rejects unhandled: the finish button reads the identity again, and shows the error when that fails too. `MfaSettings` asks for the identity once, where it asked twice. `MfaSetup` has a `finishing` prop for a `done` handler that takes a moment. The page's error box is `.mfa-setup-page-error`, for a failed finish too, where it was `.mfa-setup-sign-out-error`; no project styles it.

- **Nothing to do.** A `refresh` handler that only re-reads the Sanctum identity can go, and one that keeps it does no harm: cardan-auditor-nuxt's `@refresh="getUser()"` on `MfaDialog` re-reads its own copy of the profile and stays. cardan-academy-nuxt uses `MfaSettings` without a handler.

Fixed: **a sign-out forgets the address typed on the login page**, so the next person on a shared machine finds the form empty, and the MFA setup reminder, which kept the address in `sessionStorage` until the tab closed. Where site data is blocked the reminder now lasts for the page, where reading it threw and the login page showed the error page.

- **Nothing to do.**

New: **ComboBox's `error` event, Form's `resetValidity()` and SpinButton's `readonly` prop**, with small fixes to the field components.

- **ComboBox emits `error`** with what its `options` function threw (an abort left out), and logs it to the console in development, where the popup only said that the options could not be loaded. A project that reports such failures listens to it. A project's vitest test of a failing options function names that log with `expectConsole('error', /The options function failed/)`, or the console guard fails it.
- **Form exposes `resetValidity()`**, which hides the errors of a failed submit and keeps the values, for a Form that stays mounted, such as one in a dialog that opens again for the next item; a native reset (a `type="reset"` button, `form.reset()`) hides them too. A `:key` that a project put on a Form only to clear its errors can go. Form also leaves a submit or reset of another form, nested in it in the DOM, to that form.
- **SpinButton's `readonly` is a prop**: the arrow keys and the buttons change nothing, and the buttons are disabled. As an attribute it reached only the input. A `null` model shows as an empty field, no longer as "null". Nothing to do.
- **CheckboxGroup's `v-model` is typed as an array**, `(string | number)[]`, where it also allowed a boolean, and the group treats any other model as empty: `undefined` or `null` made the first tick tick every box. Every project binds an array. Nothing to do.
- **Select shows its placeholder for `undefined` and `null`**, and no "No options" entry next to options in its slot. Nothing to do.
- **Select drops its error when its parent sets a valid value**, such as a record loaded after a failed submit: it read the select's validity before v-model had set the value, and stayed `aria-invalid`. Nothing to do.
- **A RadioGroup with a `tooltip` is named by its label**, "Answer", no longer "Answer (More info)" from the tooltip's button. Nothing to do.
- **RadioGroup counts only an option's value as a choice**, so a required group with `null` or a value no option has shows its error after a failed submit. Nothing to do.
- **A disabled or read-only required field is no longer `aria-invalid`** after a failed submit, nor described by an error that does not show: Checkbox, CheckboxGroup, RadioGroup, DatePicker, ComboBox, SpinButton, FileInput and MarkdownEditor, which no longer holds a submit back while disabled; Input and Textarea also drop an error that showed once they become disabled or read-only, and Select once it becomes disabled. Nothing to do.
- **Input's and Textarea's error names the check that failed**, such as "Enter at least 3 characters" or "Enter 2 or more", with the layer's new keys `form.too-short` and `form.too-long`. Nothing to do.

Fixed: **Tabs' references hold**: a tab's `aria-controls` and its panel's `aria-labelledby` use the tab's position, where they used its value, which broke on a value with a space. The `tabpanel` slot is now wrapped in one `role="tabpanel"` element (class `tabpanel`) that every tab controls, labelled by the selected tab, and `focusTabpanel()` reaches it; before, the tabs pointed at panels that did not exist.

- **Nothing to do.** No project uses the `tabpanel` slot or Tabs' ids.

Changed: **the test harness is faster**, and a project's suites get most of it without a change of their own.

- **`serve()` reuses the browser suite's build** while nothing it is built from changed: the working tree of every checkout that holds one of the app's layers (spec and test files left out), the installed packages, the `NUXT_*` and `NITRO_*` variables, `.env`, the port and Node's version. The first run after the update builds as before. `REBUILD=1` builds anyway. Nothing to do.
- **`test/setup.ts` puts the app's default language back after every test**, and the real clock, so a test no longer inherits a language or a fake clock from the test before it. cardan-academy-nuxt and cardan-cms-nuxt import it in their own setup; their suites pass unchanged.
- **`cardanVitestProjects()`** splits a project's vitest suite in two: the files it names share one Nuxt app per worker, every other file keeps an app of its own, and a file that mocks a module is never shared. The project's `vitest.config.ts` then uses vitest's `defineConfig` with its own `defineVitestProject` (the docblock in `test/config/vitest.ts` has the example). Optional. **A project that shares files and imports `#layer-test/setup` in its own setup lists it with `layerSetup: true` instead**: in a shared app an imported module runs once per worker, so its hooks reached only the first files, and a page a later file mounted stayed mounted and kept sending requests. cardan-academy-nuxt does this on `chore/cardan-ui-2.6.3`; a project that calls `enableAutoUnmount()` itself leaves the option off. cardan-auditor-nuxt shares every file but `FindingForm.test.ts` (16 s to about 8 s) and cardan-academy-nuxt 26 of its 60 files (11 s to about 8 s), both on `chore/cardan-ui-2.6.3`, which merges only after this release is on `main`.
- **The projects' CI job** (`project.yml`) caches pnpm's store for both installs and cancels a run that a newer push to the same branch replaced. Nothing to do.

Fixed: **FileInput's file-type icons are in the client bundle.** They were named only in `app/utils/file.ts`, which `@nuxt/icon`'s scan does not read, so the browser fetched them while the page ran: from the project's server under the `'server'` provider, from Iconify's API under `'iconify'` (blank where a CSP blocks it), and from nowhere on a static host. Their map is now in FileInput.vue. AvatarButton's `material-symbols:person-outline-rounded` joins `bundledIcons`. The README has a new section, "Icons in an SPA", on the provider an SPA needs and the icons a static build must bundle.

- **Nothing to do.** `fileTypeIcon()` and `fileTypeIcons` are no longer auto-imported utils; no project uses them. cardan-academy-nuxt and cardan-auditor-nuxt name icons in `.ts` files that are not in their bundle, which their `'server'` provider serves; a project that moves to a static host lists those in its `icon.clientBundle.icons`.

Changed: **the layers' internal names carry a prefix**, so a project's own name no longer collides with them. The auth layer's `useState` keys start with `cardan-auth:` (`cardan-auth:login-email`, `cardan-auth:mfa-step`, …), as the base layer's already started with `cardan-ui:`, and every `@keyframes` starts with `cardan-` (`cardan-fade-in`, `cardan-shimmer`, `cardan-toast-in-bottom`) or, in the auth layer, `cardan-auth-` (`cardan-auth-shake`). The keyframes that Dialog and MobileMenu, and Skeleton and Table, defined twice now have one source each.

- **Nothing to do.** No project uses one of the old names, checked on their `origin/main` on 27 November 2026. A project that read the layer's state by key, such as `useState('loginEmail')`, uses the composable instead (`useLoginEmail()`).

Changed: **the empty track of RangeInput, ProgressMeter and ProgressCircle is `--color-grey-light`**, and `--color-track` leaves the template. Light mode looks the same, since both were beige-sand. In dark mode the track is `--cardan-dark-border` where it was `--cardan-body-grey`: darker, so the fills stand out more against it (accent 4.2:1, green 4.5:1, orange 5.9:1), and the track itself is fainter against the page. The contrast helper checks the fills on `--color-grey-light`.

- **Remove `--color-track` from the project's `main.css`** once nothing of the project's own reads it. cardan-auditor-nuxt and cardan-support-nuxt only declare it. cardan-cms-nuxt renames its known contrast failure in `test/browser/contrast.spec.ts` from `… on --color-track` to `light-mode --color-orange-graphic on --color-grey-light`, or its contrast spec fails, and removes its two `--color-track` lines, on `chore/cardan-ui-2.6.3`, which merges only after this release is on `main`. cardan-academy-nuxt reads it in `AcademyProgressCircle.vue`, `CourseGroupCard.vue`, `UserCourseProgressCard.vue` and `pages/my-progress.vue`; it keeps the token, or switches those to `--color-grey-light` for the same dark-mode track.

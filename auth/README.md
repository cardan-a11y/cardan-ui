# Cardan Auth UI

Accessible authentication UX for [Nuxt](https://nuxt.com) SPAs backed by [Laravel Fortify](https://laravel.com/docs/fortify), in TypeScript.

Cardan Auth UI is a [Nuxt Layer](https://nuxt.com/docs/getting-started/layers) in a public repository. It ships the sign-in pages and the whole MFA flow — login, forgot and reset password, the second factor at sign-in, setting up MFA, account settings for MFA and the password, signing out — in the Cardan design, so an app extends the layer instead of rebuilding them.

The pages render inside your app's default layout; an app overrides one by creating a page at the same path. Copy is in the layer's messages, so an app changes a sentence by overriding its key, and the endpoints it calls and the password policy it shows are settings in your app config (see [Configuration](#configuration)).

## Dependencies

This layer does **not** stand on its own. Extend it alongside its two dependencies:

| Dependency                                                            | Why                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Cardan UI](https://github.com/cardan-a11y/cardan-ui)                 | Supplies every component used here (`Button`, `Card`, `Dialog`, `Form`, `Input`, `CopyButton`), the `@nuxtjs/i18n` / `@nuxt/icon` / `@nuxtjs/color-mode` module setup, and the **design tokens** all styling in this layer is written against. Extend it as a layer — a peer of this one, not a nested dependency. |
| [nuxt-auth-sanctum](https://github.com/manchenkoff/nuxt-auth-sanctum) | Provides `useSanctumClient()` and `useSanctumAuth()`, which this layer calls for the Fortify endpoints. The layer registers the module and sets its defaults; add `nuxt-auth-sanctum` (`^3.1.5`) to your app's `package.json`, since a layer extended from GitHub brings no `node_modules`.                        |

### Design tokens

Every rule in this layer styles with Cardan UI tokens, the colors, font sizes and radii Cardan UI documents. It has no tokens of its own:

`--color-text` · `--color-grey-text` · `--color-grey-light` · `--color-card-bg` · `--color-white` · `--color-red-text` · `--color-red-bg` · `--color-green-graphic` · `--font-size-xs|sm|md|lg|xxl|xxxxl` · `--font-weight-bold` · `--radius-sm|md`

Cardan UI's `app/assets/css/main.css` is a template rather than an auto-loaded stylesheet: each app keeps its own palette and scale under those names, as it already does for Cardan UI components. If your app renders Cardan UI correctly, this layer inherits the same theming, dark mode included, with no extra CSS.

The dividers in `LoginForm` and the MFA dialogs are drawn as a 1px `--color-grey-light` line, so they don't depend on how your app resets `<hr>`.

The recovery code list shows two columns when two codes fit side by side and one column otherwise, so a code never breaks across lines at any font size.

The submit buttons on the login form and sign-in challenge are `--font-size-md`, the buttons in the MFA dialogs `--font-size-sm`.

### Overriding styles

The layer's own class names are not hooks: `checkLayerSelectors()` fails on a selector of your app that names one. Put a class of your own on the component, or set a token or custom property. The one class to use in your own template, not in a selector, is `.mfa-code-width`: on a wrapper around what stands under the code field in the same form, such as its submit button, it gives that the field's width; the wrapper also has the field's font, so its content sets its own font family and size. MfaSettings has no space above it, so it starts at the top of a card; a class of your own on the component adds space where a page needs it. The errors show in Cardan UI's ErrorMessage, as everywhere else in your app. The password requirements box is a light tint of the surface it sits on; `--password-requirements-bg` on a container gives it another background (AuthPage sets `--color-bg`).

## How to extend from Cardan Auth UI in your project

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  extends: [
    'github:cardan-a11y/cardan-ui/auth#2.10.0',
    'github:cardan-a11y/cardan-ui#2.10.0',
  ],

  sanctum: {
    baseUrl: 'https://api.example.com',
    origin: 'https://app.example.com',
    endpoints: {
      user: '/api/v1/profile',
    },
    // Only when `/` is not your app's home
    redirect: {
      onLogin: '/dashboard',
      onGuestOnly: '/dashboard',
    },
  },
});
```

The layer registers `nuxt-auth-sanctum` itself, so your app does not list it in `modules` (listing it as well does no harm: Nuxt installs a module once). Keep it in your app's `package.json`. The layer also sets the `sanctum` options every Cardan app sets the same, so your app writes only what is its own: `baseUrl`, `origin`, `endpoints.user`, and `redirect.onLogin` and `redirect.onGuestOnly` when the module's default, `/`, is not your app's home. The module fills `runtimeConfig.public.sanctum` from these options, so your app does not repeat them there. These are the layer's defaults; set any of them in your app to override it:

| `sanctum` option                       | Layer's value          | Module's own default |
| -------------------------------------- | ---------------------- | -------------------- |
| `endpoints.csrf`                       | `/sanctum/csrf-cookie` | the same             |
| `endpoints.login`                      | `/api/login`           | `/login`             |
| `endpoints.logout`                     | `/api/logout`          | `/logout`            |
| `client.initialRequest`                | `false`                | `true`               |
| `redirect.keepRequestedRoute`          | `true`                 | `false`              |
| `redirect.onAuthOnly`                  | `/login`               | the same             |
| `redirect.onLogout`                    | `/login`               | `/`                  |
| `globalMiddleware.enabled`             | `true`                 | `false`              |
| `globalMiddleware.allow404WithoutAuth` | `false`                | `true`               |

`client.initialRequest` is off because the layer loads the user itself, in the browser only (see [The user at start-up](#the-user-at-start-up)). With the global middleware on, every page needs a signed-in user unless its meta says otherwise; an app whose 404 page must show to visitors sets `globalMiddleware.allow404WithoutAuth: true`, as Cardan Auditor does.

When you develop the layers side by side locally, point at the checkouts instead:

```ts
export default defineNuxtConfig({
  $development: {
    extends: ['../cardan-ui/auth', '../cardan-ui'],
  },

  $production: {
    extends: [
      'github:cardan-a11y/cardan-ui/auth#2.10.0',
      'github:cardan-a11y/cardan-ui#2.10.0',
    ],
  },
});
```

### Backend

The layer calls these endpoints, relative to your configured `sanctum.baseUrl`: Fortify's own for sign-in and MFA, and the Cardan API's `/api/v1` paths for passwords. These are the defaults, the Cardan Academy API's; [Configuration](#configuration) shows how an app points them elsewhere.

| Endpoint                                         | Method                              | Config key                | Used for                                                                                                                                                                                                    |
| ------------------------------------------------ | ----------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/user/two-factor-authentication`            | `POST` / `DELETE`                   | `twoFactorAuthentication` | Enable / disable MFA                                                                                                                                                                                        |
| `/api/user/two-factor-qr-code`                   | `GET`                               | `twoFactorQrCode`         | The setup QR code (an SVG, inlined once reduced to a code) and its `otpauth://` link                                                                                                                        |
| `/api/user/confirmed-two-factor-authentication`  | `POST`                              | `twoFactorConfirmation`   | Confirm the first code                                                                                                                                                                                      |
| `/api/user/two-factor-recovery-codes`            | `GET` / `POST`                      | `twoFactorRecoveryCodes`  | Read recovery codes once after setup or regenerating / regenerate them                                                                                                                                      |
| `/api/two-factor-challenge`                      | `POST`                              | `twoFactorChallenge`      | Second factor at sign-in                                                                                                                                                                                    |
| `/api/user/confirmed-password-status`            | `GET`                               | `confirmedPasswordStatus` | Whether the password was confirmed recently                                                                                                                                                                 |
| `/api/user/confirm-password`                     | `POST`                              | `confirmPassword`         | Confirm the password                                                                                                                                                                                        |
| your `sanctum.endpoints.login`                   | `POST`                              |                           | Sign in (path taken from your Sanctum config)                                                                                                                                                               |
| your `sanctum.endpoints.user`                    | `GET`                               |                           | The user, `{ data: … }`: once at start-up in the browser, and after a sign-in or a change                                                                                                                   |
| `/api/v1/auth/forgot-password`                   | `POST`                              | `forgotPassword`          | Request a reset link (`email`)                                                                                                                                                                              |
| `/api/v1/auth/reset-password`                    | `POST`                              | `resetPassword`           | Set a new password from the reset link                                                                                                                                                                      |
| `/api/v1/profile/password`                       | `PATCH` (`updatePasswordMethod`)    | `updatePassword`          | Change the password while signed in                                                                                                                                                                         |
| `/api/v1/password-policy`                        | `GET`                               | `passwordPolicy`          | `{ data: { min_length, max_length } }`, or `false` without one. Public: the reset form reads it as a guest                                                                                                  |
| `/api/v1/auth/login/state`                       | `GET`                               | `signInState`             | Where a sign-in in steps stands, `{ data: { step, email, sent_to } }`                                                                                                                                       |
| `/api/v1/auth/login/email`                       | `POST`                              | `signInEmail`             | Step 1, the address (`email`): on to `password` or `first_time`                                                                                                                                             |
| `/api/v1/auth/login/first-time`                  | `POST`                              | `signInFirstTime`         | Send the link to set a first password; 409 with the state on another step                                                                                                                                   |
| `/api/v1/auth/login/password-step`               | `POST`                              | `signInPasswordStep`      | From the first-time step to the password                                                                                                                                                                    |
| `/api/v1/auth/login/restart`                     | `POST`                              | `signInRestart`           | Back to the address                                                                                                                                                                                         |
| `/api/v1/session`                                | `GET`                               | `session`                 | The session's time left, for the [session warning](#session-timeout); `false` without one                                                                                                                   |
| `/api/v1/session/extend`                         | `POST`                              | `sessionExtend`           | Extends the session, from the warning's button; `false` without one                                                                                                                                         |
| `/api/v1/profile`                                | `PUT` (`profileMethod`)             | `profile`                 | Saves the profile: ProfileForm and the account menu. `false` turns both off; see [Profile](#profile-language-theme-and-onboarding)                                                                          |
| `/api/v1/onboarding/user/complete`               | `POST`                              | `onboardingUser`          | Marks the profile step of the onboarding done, answers the user; `false` without one                                                                                                                        |
| `/api/v1/onboarding/organization/complete`       | `POST`                              | `onboardingOrganization`  | Marks the manager's organization step done, answers the user; `false` without one                                                                                                                           |
| `/api/v1/organizations/{organization}`           | `GET` / `PATCH`                     | `organization`            | The organization's settings: the onboarding step's (`{organization}` the user's `organization_uid`) and [OrganizationSettingsForm](#organization-members-and-invitations)'s (its prop); `false` without one |
| `/api/v1/users`                                  | `GET`                               | `users`                   | The organization's members, paged (`page`, `per_page`, `filter[name]`): [OrganizationUsersTable](#organization-members-and-invitations); `false` without one                                                |
| `/api/v1/me/organization/invitations`            | `GET` / `POST`                      | `invitations`             | The organization's invitations, paged (`filter[status]`), and inviting (`emails`, `role`, `locale`); `POST …/{id}/resend` sends one again and `DELETE …/{id}` withdraws it; `false` without one             |
| `/api/v1/users/{uid}`                            | `GET` / `PUT` or `PATCH` / `DELETE` | `users` + `/{uid}`        | One member, for [OrganizationUserDetails](#organization-members-and-invitations): read, changed (the form's `method`) and deleted                                                                           |
| `/api/v1/public/invitations/{invitation}/verify` | `POST`                              | `publicInvitationVerify`  | Opens an invitation link without signing in, the token in the JSON body; `false` without one                                                                                                                |
| `/api/v1/public/invitations/{invitation}/accept` | `POST`                              | `publicInvitationAccept`  | Accepts it, with a name and a password for a new account; `false` without one                                                                                                                               |

Enable Fortify's `two-factor-authentication` feature with `confirm: true`. Leave Fortify's `resetPasswords` feature off: its routes tell a known address from an unknown one. The password endpoints take Fortify's fields (`token`, `email`, `password`, `password_confirmation`, `current_password`) and answer a known and an unknown address identically. Errors may come in Laravel's shape (`{ message, errors: { field: [...] } }`) or as a JSON:API envelope (`{ errors: [{ detail, source: { parameter } }] }`); Cardan UI's `extractApiError()` reads both. Point the reset email at your app's `/reset-password` page with `?token=…&email=…`, or at `/reset-password/{token}` with the token in the path; a link without the `email`, such as Fortify's own or All-Access's, gets a visible email field on that page. `?first_password=1` makes it the page that sets a first password: its title, heading and the toast after it speak of setting one, not resetting it. Add `&locale=` with the account's language: a signed-out visitor sees `/login`, `/forgot-password`, `/reset-password` (both shapes) and `/two-factor-authentication` in the language a `?locale=` asks for, when the app offers it (a signed-in user keeps their own, see [Language](#language)).

The user payload tells the layer whether MFA is on: `mfa_enabled`, plus `mfa_required` (a role or organization requires it) and `mfa_exempt` (never remind this account, nor require it, whatever the role says). Without `mfa_enabled` the setup reminder stays off.

### Configuration

The settings live under `cardanAuth` in the app config, with the Cardan Academy API as the default (`app/app.config.ts` in the layer). Nuxt merges the app config of every layer, so an app overrides single keys in its own `app/app.config.ts`, and code reads them with `useCardanAuthConfig()`. An API that still serves Fortify's own password routes, and has no policy endpoint, sets:

```ts
// app/app.config.ts
export default defineAppConfig({
  cardanAuth: {
    endpoints: {
      forgotPassword: '/api/forgot-password',
      resetPassword: '/api/reset-password',
      updatePassword: '/api/user/password',
      passwordPolicy: false,
    },
    updatePasswordMethod: 'PUT',
    passwordPolicy: { minLength: 8, maxLength: null, serverChecks: false },
    localeFields: ['language', 'team.language'],
    themeField: 'settings.theme',
    authPages: ['/invitations/'],
  },
});
```

`localeFields` and `authPages` are empty by default on purpose: Nuxt joins the arrays of the app config of every layer instead of replacing them, so a default entry would end up in every app's list.

| Key                                     | Default         |                                                                                                                                                                                                                                                                                                         |
| --------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `endpoints.*`                           | the paths above | Relative to `sanctum.baseUrl`. Sign-in, sign-out, the identity and the CSRF cookie stay in the `sanctum` config. The five `signIn*` are `false`: the sign-in in one step                                                                                                                                |
| `updatePasswordMethod`                  | `'PATCH'`       | `'PUT'` for Fortify's own `/user/password` route                                                                                                                                                                                                                                                        |
| `profileMethod`                         | `'PUT'`         | How ProfileForm and the account menu save the profile: `'PATCH'` for the Auditor's API (All-Access takes both). A save with a file goes as `POST` with `_method` set to it                                                                                                                              |
| `identityTimeout`                       | `10_000`        | How long a request for the user may take, in milliseconds: at start-up, after a sign-in, with `refreshIdentity()`, when a tab comes back and behind the button of [`/unreachable`](#when-the-api-does-not-answer)                                                                                       |
| `signInTimeout`                         | `30_000`        | How long a sign-in, challenge, password or MFA settings request may take, in milliseconds. See [When the API does not answer](#when-the-api-does-not-answer)                                                                                                                                            |
| `passwordPolicy.minLength`, `maxLength` | `14`, `128`     | Shown until the policy endpoint answers, or as the policy when `endpoints.passwordPolicy` is `false` or the endpoint answers with anything but a policy (a 401 from a route that is not public, say). `maxLength: null` sets no maximum                                                                 |
| `passwordPolicy.serverChecks`           | `true`          | Whether the API also refuses breached and common passwords and ones with personal information on save; the forms list those checks when it does                                                                                                                                                         |
| `localeFields`                          | `[]`            | The fields of the user payload with the account's language, in order; a dotted path reaches into an object (`team.language`). Empty: the profile sets no language. See [Language](#language)                                                                                                            |
| `themeField`                            | `false`         | The field of the user payload with the account's color mode, as a dotted path (`settings.theme`). `false` leaves the color mode to the browser. See [Color mode from the profile](#color-mode-from-the-profile)                                                                                         |
| `mfaReplace`                            | `false`         | `true` only for an API whose two-factor route takes `force` and keeps the current app working until the new one is confirmed: an account that must keep MFA then moves to another app in the dialog. See [Changing the authenticator app](#changing-the-authenticator-app)                              |
| `mfaRequiredNotice`                     | `false`         | `true` for an API that refuses to switch MFA off for an account that must keep it (Auditor API v3): `MfaSettings` then shows `mfa.required-notice` in place of the disable and reset button. `mfaReplace` wins when both are set. See [Changing the authenticator app](#changing-the-authenticator-app) |
| `changePasswordPage`                    | `false`         | Your app's page where a signed-in user changes the password (`/account/password`), which `/forgot-password` and `/reset-password` link to for a visitor who is signed in. `false` leaves the link out. See [Passwords](#passwords)                                                                      |
| `authPages`                             | `[]`            | Your app's own sign-in paths, for `isAuthPage()` next to the layer's: an exact path, or a prefix that ends in `/` (`/invitations/`); the MFA setup does not interrupt them, and no `?redirect=` holds their address                                                                                     |

### The user at start-up

The layer loads the user itself, in place of nuxt-auth-sanctum's initial request, which would put one visitor's profile in a page a server or CDN caches. Its plugin, `cardan-auth:identity`, runs in the browser only and does not hold up the app: it starts one request to `sanctum.endpoints.user`, gives up after 10 seconds (`cardanAuth.identityTimeout`), also when the answer stalls half way, and asks once, with no retry after an error, a 401 or the timeout (as long as your app leaves `sanctum.client.retry` at the module's `false`: the request goes through the module's client, which retries a failed connection when that is set). The load never throws, so the app goes on with a guest whatever the API answers, and it never replaces a user that other code loaded while its request was under way.

The plugin provides **`$identityReady`**, a promise that resolves once the request has answered, failed or timed out, and never rejects. That promise is the contract, not the plugin's name: the plugin does not wait for its request, so a plugin that `dependsOn` it knows nothing about the user yet. Code that needs to know whether someone is signed in awaits it:

```ts
// app/plugins/signed-in-hint.client.ts, a browser-only plugin of your app:
// a hint for the next page load, once the user is known
export default defineNuxtPlugin(({ $identityReady }) => {
  const { isAuthenticated } = useAuth();

  $identityReady.then(() => {
    watch(isAuthenticated, rememberSignedIn, { immediate: true });
  });
});
```

On the server, which sends no identity request, `$identityReady` is a promise that is already resolved, so code that awaits it runs in both places; the user is known in the browser only. Your app must not provide it again: a layer's plugin and an app's copy both run, since Nuxt removes a double plugin by file and not by name, and a second `provide` of `$identityReady` throws at start-up.

#### When the API does not answer

Without a user the app goes on with a guest: `user` is `null` and `isAuthenticated` is `false`. `useAuth().isIdentityUnknown` tells the two reasons apart:

| The identity request ends with                             | `isIdentityUnknown` |                                                                                                         |
| ---------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------- |
| a user                                                     | `false`             |                                                                                                         |
| a 401 or a 419                                             | `false`             | The API says that nobody is signed in                                                                   |
| another refusal, such as a 403 or a 404                    | `false`             | The API answered, and trying again later gives the same answer, so this user is a guest too             |
| no answer: no connection, nothing within `identityTimeout` | `true`              |                                                                                                         |
| a 5xx, a 408 or a 429                                      | `true`              | The API could not say who the user is; a session can still be alive                                     |
| a 2xx without a payload, such as your app's own HTML       | `true`              | Something other than the API answered, as on a host that serves the app while the API is being deployed |

It is `false` until the request has ended (await `$identityReady` first), and becomes `false` again as soon as there is a user.

While it is `true`, a page for signed-in users does not send the user to the login page. The layer's global middleware `02.unreachable.global` shows `/unreachable` in place of that redirect: the `AuthPage` frame with "The app can't be reached right now", one sentence and the button "Try again". When the browser itself is offline, the sentence is Cardan UI's `error.offline`. The page does not try again by itself. The button asks the API once more, and as soon as it answers the user goes on to the page they asked for, which stays in `?redirect=` with its query and hash, whatever `redirect.keepRequestedRoute` says; a guest goes on to the login page from there. A press that fails again is announced to a screen reader, and focus stays on the button. A page that needs no sign-in works as for a guest, and the login page opened directly stays the login page.

The middleware acts on the redirect itself, a route guard that sends a navigation to `sanctum.redirect.onAuthOnly`, so it covers nuxt-auth-sanctum's guards and one your app wrote. A guard that sends a guest anywhere else, or a page that navigates to the login page after it has rendered, is left alone: read `isIdentityUnknown` there yourself. When the user moves from a public page to a page for signed-in users later on, the layer first asks the API again, since the first answer can be old by then: that navigation waits for the answer, at most `identityTimeout`.

A sign-in can end the same way: the API accepts the password, the code or the new password, and then does not say who the user is. LoginForm, the second factor and the password reset then go to `/unreachable` too, with the page the sign-in was headed for in `?redirect=`. The session is there, so "Try again" goes on to that page without a second sign-in, and completes the sign-in on the way (see [After a sign-in](#after-a-sign-in)).

The sign-in, challenge, password and MFA settings requests (LoginForm and its steps, the second factor, the forgot, reset and update forms, the password confirmation, and enabling, confirming and disabling MFA, the QR code and the recovery codes) have a limit of their own, `cardanAuth.signInTimeout`: after 30 seconds the form or dialog shows an error and can be sent again. The time a user takes at the password dialog does not count. It is longer than the limit of the identity request because the API can have done the work already; what the MFA settings say in that case is under [When a change gets no answer](#when-a-change-gets-no-answer). nuxt-auth-sanctum's request for the CSRF cookie counts in it.

#### Waiting for the user before a page

The layer's global middleware `00.identity.global` awaits `$identityReady` before any other middleware decides, so a guard that reads `isAuthenticated` sees the user. On the server the promise is already resolved, and a route whose meta has `waitForIdentity: false` does not wait.

Set `waitForIdentity: false` on pages that a visitor sees the same as a signed-in user and that a server or CDN caches, such as a public catalog, so they render without waiting for the request. Route meta is plain data and child routes inherit it, so set it where your app knows those pages, in the `pages:extend` hook:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  hooks: {
    'pages:extend'(pages) {
      for (const page of pages) {
        if (page.path === '/catalog') {
          page.meta = { ...page.meta, waitForIdentity: false };
        }
      }
    },
  },
});
```

`definePageMeta({ waitForIdentity: false })` in the page works too. Do not set it on a page that is excluded from the Sanctum middleware but still shows something for a signed-in user, such as a checkout: there the page needs the user first.

#### The order of the middleware

Nuxt runs global middleware per layer, then your app's, and by file name within each. The layers go in the reverse of their order in `extends`: with the auth layer listed before Cardan UI, as the projects do, Cardan UI's run first and then the auth layer's; listed after it, the auth layer's run first. The auth layer's are `00.identity.global`, `01.locale.global` (see [Language](#language)), `02.unreachable.global` (see [When the API does not answer](#when-the-api-does-not-answer)) and `mfa-setup.global`, in that order. nuxt-auth-sanctum's own global middleware comes after all of these, since the layer leaves `sanctum.globalMiddleware.prepend` off: the module then adds its middleware after the files of your app and its layers. Your app's middleware therefore runs with the user known and the language set.

A file in your app with the name of one of the layer's replaces the layer's, but runs at your app's place, after all of the layer's middleware. Do not keep a `00.identity.global` of your own: it would run after the layer's language resolver and `mfa-setup`, which would then decide before the user is known.

### Language

The layer sets the interface language from two sources, the address and the profile, so the first page and your app's own middleware already render in the right language. The address comes first, on every navigation, in this order:

1. **The route's own language**, `locale` in its meta, for a visitor and a signed-in user alike, on the server too. Set it on every route with a language in its address, the default language's included: with `en` on `/en/catalog` but nothing on `/catalog`, a visitor going from one to the other keeps English.
2. **`?locale=`** on `/login`, `/forgot-password`, `/reset-password` (also `/reset-password/{token}`) and `/two-factor-authentication`, for a visitor only: the link in the reset email. It does not count on `/mfa-setup`, nor on a page your app adds to `authPages`.

For a signed-in user, when the address says nothing, **the profile** decides: the first field in `cardanAuth.localeFields` that holds a language your app offers. The profile's language applies on the first navigation, when the user object changes and its language differs from the one the layer last applied (a sign-in, a saved profile), and when the user leaves a route with its own language. It does not apply on every navigation, nor after `refreshIdentity()` brings the same language, so a language the user switched by hand with `setLocale()` stays for the session. A sign-out forgets the last applied language, so the next sign-in applies the profile again. The layer watches the user object, not the field: a profile form that edits the field in place does not switch the language before it is saved.

The layer's watcher switches the language a moment after the user object changes, so a text your page shows right after a save, such as a toast, would still be in the old language. Await `useProfileLocale().apply()` after `refreshIdentity()` and before that text: it applies the profile's language by the same rules, or waits for the switch the watcher started, and resolves once the interface shows it. Call it in a handler, once the app has started, not in route middleware.

```ts
const { refreshIdentity } = useAuth();
const { apply } = useProfileLocale();

await client('/api/profile', { method: 'PATCH', body });
await refreshIdentity();
await apply();
createToast({ label: $t('toasts.profile-updated') });
```

With neither source the language stays as it is: a visitor keeps the language of the page they came from. The layer remembers no language of its own; an app that wants a visitor's last language back after a full page load keeps it itself, in a global middleware of its own, which runs after the layer's.

`resolveLocale()` is the rule as a pure function, for a test or an app's own middleware: it returns `{ locale, source }`, with `source` `'address'` or `'profile'`, or `null` to leave the language alone.

Every request through the Sanctum client, `useAuth().client` included, carries an `Accept-Language` header with the interface language's code, so the API's messages follow the interface and not the browser. A request that sets the header itself keeps its own, such as one for content in another language than the interface.

### Color mode from the profile

With `cardanAuth.themeField` set, the layer sets the color mode from that field of the user payload whenever the user object changes: after the load at start-up, a sign-in or a saved profile. The field holds `light`, `dark` or `system`, which becomes `useColorMode().preference`; a profile without a value, or with any other, leaves the color mode alone. This is apart from the language's rules: on a route with its own language, or after a language switch by hand, the color mode still follows the profile. It is off by default. `useColorMode()` comes from `@nuxtjs/color-mode`, which Cardan UI registers; an app without Cardan UI installs that module to use this setting.

### Preconnect to the API

When `NUXT_PUBLIC_SANCTUM_BASE_URL` is set at build time, the layer adds `<link rel="preconnect">` to that origin to the head, so the browser opens the connection to the API while the app loads. Without the variable there is no link. It is read at build time, not from `sanctum.baseUrl`, because the link has to be in the shell of a page that renders in the browser. Your app does not add its own.

## Usage

### Pages

The layer registers these pages. They render in your app's default layout, in the `AuthPage` frame (the Cardan symbol, a centred title and description, the form and a footer link):

| Page                         |                                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| `/login`                     | `LoginForm`, then on to the `?redirect=`, past `/mfa-setup` for a reminder                |
| `/forgot-password`           | Requests a reset link                                                                     |
| `/reset-password`            | The page the reset email links to; signs the user in afterwards                           |
| `/reset-password/{token}`    | The same, for a link with the token in its path                                           |
| `/two-factor-authentication` | The second factor at sign-in                                                              |
| `/mfa-setup`                 | Sets up MFA after sign-in, skippable unless the account requires MFA                      |
| `/unreachable`               | In place of the login page [while the API does not answer](#when-the-api-does-not-answer) |

While `loading` is set, `AuthPage` shows only a spinner in its frame, for a page whose content has to come from the API first: the content is centred, so a title above it would move when the content arrives. The frame centres the form in the viewport by itself: it is at least the viewport's height less the header (`--app-header-height`) and 5rem. A layout with more around the frame sets `--auth-page-min-height` in its `main.css`, e.g. `--auth-page-min-height: calc(100svh - var(--app-header-height) - 6rem);`; an app defines no class of the frame's for this. To replace a page, create one at the same path in your app; render `<AuthPage>` in it to keep the frame. The password page is `pages/reset-password/[[token]].vue`, one page for both link shapes: replace it at that path, as a `pages/reset-password.vue` of your app would become its parent route.

Change the copy by overriding message keys in your app's locale files, e.g. `auth.login-description` or `auth.confirm-logout`.

### Signing in

The `/login` page renders `<LoginForm />`; use it on its own in a login page of your app. It posts to the login endpoint from your Sanctum config, completes the sign-in (see [After a sign-in](#after-a-sign-in)), and redirects following the same `redirect.keepRequestedRoute` / `redirect.onLogin` rules nuxt-auth-sanctum applies itself — and when Fortify answers `two_factor: true` it sends the user to the challenge page instead, carrying the `?redirect=` along.

The defaults render email, password with a reveal button, error region, rule, then the submit button.

```vue
<script setup lang="ts">
// For visitors only. An app that turns the global middleware off uses
// `middleware: ['sanctum:guest']` instead: it exists only then.
definePageMeta({ sanctum: { guestOnly: true } });

// Share the typed address with the forgot-password form beside it.
const { userEmail } = useUserProfileDetails();
</script>

<template>
  <Card>
    <LoginForm v-model:email="userEmail" />
  </Card>
</template>
```

#### In steps

With the five `signIn*` endpoints set in `cardanAuth` (all `false` by default), `LoginForm` signs in in steps, the address first, as the All-Access API asks: one step at a time, opened on the step the API's `state` names, so a reload halfway comes back where it was. It fetches the CSRF cookie first, as the steps live in the API's session.

- **The address** (`email` step): the email field (`autocomplete="username"`) and Next. A hidden password field (`current-password`, out of the tab order and hidden from screen readers) is there for a password manager: when it fills both, the form signs in at once; when the API refuses that password, the field is emptied and the next Next takes the steps.
- **The password** (`password` step): the address again in a read-only `username` field, the password, "Remember me" with the `remember` prop, Sign in and below it "Use a different email address" (`restart`), in one form that posts to your Sanctum login endpoint, on to the challenge as in one step.
- **The first time** (`first_time` step): the address the account was created for, "Send me the link" (the link to set a first password; the masked address it went to is announced, and the button becomes "Send the link again"), "I already have a password" (`password-step`) and the way back.

A refusal (a 422, the 429 of too many attempts, the reason an account may not sign in) shows in the error region as the API words it; nothing on the screens tells whether an address has an account but the first-time step, which the API decides. A 409 from the first-time link carries the state the session is in, and the form goes there. Each new step moves focus: to the password field, to the first-time step's heading or back to the email field.

#### Making it look like your app

Everything variable is a small prop. The Cardan Academy form offers "Remember me", shows the error below the button, and holds the spinner through the page transition:

```vue
<LoginForm
  remember
  error-position="below-submit"
  :loading-delay="transitionDuration('lg')"
/>
```

#### Button variants

The buttons of every form and dialog in this layer have the Cardan look: `black` for the main actions (sign in, enable, continue, confirm, done), `ghost` for skip, back and cancel, and `danger` for disabling MFA.

| Prop                 | Default                        |                                                                                                                |
| -------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `showPasswordToggle` | `true`                         | Reveal-password button beside the password field                                                               |
| `divider`            | `false`                        | Rule between the fields and the submit button                                                                  |
| `remember`           | `false`                        | Show a "Remember me" checkbox, unticked; sends `remember: true` only when ticked                               |
| `errorPosition`      | `'above-submit'`               | Or `'below-submit'`                                                                                            |
| `size`               | `'lg'`                         | Input size                                                                                                     |
| `autofocus`          | `true`                         | Focus the first field on a fresh load (a new step in steps takes focus regardless)                             |
| `shake`              | `true`                         | Shake the fields when credentials are rejected                                                                 |
| `twoFactorPath`      | `'/two-factor-authentication'` | Where to go when a second factor is needed                                                                     |
| `loadingDelay`       | `0`                            | Hold the submit button loading this many ms after a sign-in that navigates on, while the page transition plays |

| Slot     | Scope       |                                                     |
| -------- | ----------- | --------------------------------------------------- |
| `error`  | `{ error }` | The error region, ErrorMessage with the API's error |
| `footer` |             | Anything at the end of the form                     |

| Model / Event   |                                                                                   |
| --------------- | --------------------------------------------------------------------------------- |
| `v-model:email` | Optional. Bind it to share the address with a sibling form; local state otherwise |
| `@success`      | Credentials accepted and the sign-in completed, before it navigates on            |
| `@two-factor`   | Credentials accepted, second factor required                                      |
| `@error`        | Login rejected, with the error payload                                            |

### Sign-in challenge

The layer registers the page **`/two-factor-authentication`** for you, and `LoginForm` sends the user there on its own — nothing to wire up. It reads the `?redirect=` and continues there once the second factor is accepted, offers a recovery code as an alternative to the app code, and renders inside your app's default layout.

To give the challenge your own frame, create `pages/two-factor-authentication.vue` in your app (a page in your app wins over the layer's) and render `<MfaChallenge />` in it. Pass `:card="false"` when your frame already surrounds the form. Copy the page meta `sanctum: { guestOnly: true }` from the layer's page: the user is not signed in until the code is accepted. To use another route, also point `LoginForm`'s `twoFactorPath` at it.

When the sign-in behind the challenge has expired by the time the code is sent (the API answers 401), the user goes back to `/login`, with the `?redirect=` they came with and a toast saying why (`mfa.session-expired`); mount Cardan UI's `ToastManager` for that toast, as for the one the password form shows.

### After a sign-in

Every way in completes a sign-in the same way, with `useAuth().completeSignIn()`: the login form, the challenge and the sign-in after a password reset. It reads the identity again, fires nuxt-auth-sanctum's `sanctum:login` hook, sets the [setup reminder](#setup-reminder) (not after the challenge: that account has MFA), empties `useLoginEmail()` once the next page has rendered, and then the form goes where the sign-in was headed. When the API does not say who the user is (no answer, a server error), `completeSignIn()` returns [`/unreachable`](#when-the-api-does-not-answer) on the way to that page, for all three, and LoginForm emits no `success`; the hook and the reminder then follow once the API answers, unless the page is reloaded first. When the API refuses the identity (a 403, say), the hook does not fire: the login form shows the error, the challenge goes on all the same, and the reset hands over to the login page.

A step of your app's own after a sign-in, such as choosing an organisation, hooks `sanctum:login` in a plugin; it fires once per sign-in, with the user loaded, before the navigation. A step that needs a page of its own does not navigate from the hook: it marks the step as pending and lets a global route middleware send the user there with the destination in `?redirect=`, as the layer's `mfa-setup` middleware does for the reminder.

```ts
// app/plugins/choose-organisation.ts
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('sanctum:login', () => {
    nuxtApp.runWithContext(() => {
      useState('organisation-pending').value = true;
    });
  });
});
```

`sanctum:logout` fires after every sign-out, once for a session that [ended during use](#when-the-session-ends-during-use) or [before a page load](#when-the-session-ended-before-a-page-load), and before the page load that replaces a user (see [When another user signs in in another tab](#when-another-user-signs-in-in-another-tab)). Clear in that hook what your app keeps of a user, and do not navigate in it: the layer does. `sanctum:init` does not fire: the layer's identity load replaces the module's, and `$identityReady` is its contract (see [The user at start-up](#the-user-at-start-up)). A credential beyond the address and the password, which LoginForm does not send, is not supported yet.

### Enabling, disabling and recovery codes

Mount the two dialogs once on the page that holds your account settings, with the password confirmation dialog they ask through (see [Password confirmation](#password-confirmation)), and drive them from `useMfaDialog()`:

```vue
<script setup lang="ts">
const { user, refreshUser } = useMyAuth();

const {
  openMfaEnableDialog,
  openMfaDisableDialog,
  openMfaRecoveryCodesDialog,
} = useMfaDialog();
</script>

<template>
  <Button
    v-if="user.mfaEnabled"
    :label="$t('mfa.disable')"
    variant="outline"
    @click="openMfaDisableDialog()"
  />

  <Button
    v-else
    :label="$t('mfa.enable')"
    variant="outline"
    @click="openMfaEnableDialog()"
  />

  <Button
    v-if="user.mfaEnabled"
    :label="$t('mfa.recovery-codes-regenerate')"
    variant="outline"
    @click="openMfaRecoveryCodesDialog()"
  />

  <MfaDialog @refresh="refreshUser()" />

  <MfaRecoveryCodesDialog />

  <PasswordConfirmationDialog />
</template>
```

The recovery codes are shown only when they are created: once in the setup, read before the code is confirmed, and once after regenerating them. `openMfaRecoveryCodesDialog()` asks for the password and opens the dialog on replacing the codes, which shows the new set once and forgets it when it closes. Label its button `mfa.recovery-codes-regenerate`. An API that keeps serving the codes still works; the layer reads them only right after they are created. The Cardan Academy API serves them only those two times and an empty list after that.

`MfaDialog` emits **`refresh`** once MFA has actually been turned on or off. The layer refreshes the Sanctum identity itself before it emits, on confirming the code as on disabling, so its own `mfa-setup` middleware reads the new `mfa_enabled` whether or not your app handles the event; handle `refresh` only to re-sync any copy of the user your app keeps of its own, so an "MFA enabled" badge updates immediately. A failed refresh does not hold the flow back: the recovery codes still show, and the next read of the identity catches up.

If that handler takes the user elsewhere after MFA is turned off (say, back to a setup page because MFA is required), pass `:show-disable-result="false"`. The dialog then skips its "MFA is off" step and keeps the disable button loading until your handler closes it with `closeMfaDialog()`.

When the dialog closes, the browser gives focus back to the button that opened it. In a page like the one above that button is gone once MFA is on or off, and focus would fall to the page's `<body>` (WCAG 2.4.3): move it yourself, in a handler of `<MfaDialog @close="…">` (the native `<dialog>`'s `close`), to an element that names the new state, or use `<MfaSettings />`, which does (see [Account settings for MFA](#account-settings-for-mfa)).

#### When a change gets no answer

A request that ran into `cardanAuth.signInTimeout` may have reached the API all the same, so the layer does not say that nothing changed. After confirming a code or disabling MFA it reads the user again (at most `identityTimeout` more), and when that says MFA has changed, the change went through and the flow goes on as usual. The dialogs in `MfaSettings` go by its `enabled` prop, or `mfa_enabled` when it is unset. `MfaSetup`, and an `MfaDialog` you place yourself, know only `mfa_enabled`: for an API that names it otherwise they cannot tell, so they show the message below. Otherwise the user sees, with the button at rest to try again:

| No answer to                                     | The user sees                                                                                                                                                                                                                 |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enabling                                         | The general error on the intro. Nothing is on before a code is confirmed, and trying again goes on to the QR code                                                                                                             |
| The QR code                                      | The general error, and "Try again" in place of the code                                                                                                                                                                       |
| The recovery codes, before the code is confirmed | That the code was not confirmed yet (`mfa.recovery-codes-unavailable`)                                                                                                                                                        |
| Confirming the code                              | That the code may have been accepted (`mfa.confirm-timeout`), and an empty code field with focus, since an API takes a code only once. A new code that is accepted shows the recovery codes, which the layer kept from before |
| Disabling                                        | That MFA may already be disabled (`mfa.disable-timeout`)                                                                                                                                                                      |
| Regenerating the recovery codes                  | That the old ones may no longer work (`mfa.recovery-codes-regenerate-timeout`). No codes are shown until a next try succeeds                                                                                                  |
| Reading the regenerated codes                    | That the old ones no longer work (`mfa.recovery-codes-regenerate-unavailable`)                                                                                                                                                |

When the user cannot be read after confirming a code or disabling MFA, whether that change got an answer or not and whatever the reason, `MfaSettings` does not show the old status: its status line says it could not check whether MFA is enabled (`mfa.status-unknown`), with "Try again" in place of its other buttons, and `useMfa().mfaStatusUnknown` is `true` until the user has been read. `MfaSettings` emits `refresh` after that read.

Whether MFA is currently on stays your app's call — the flag lives in your `/api/user` response, and its name differs per backend, so the layer never guesses at it.

### Setting up MFA on a page

`MfaSetup` walks the same enable flow as `MfaDialog` — intro → QR code → confirm code → recovery codes — inline, for a page instead of a dialog: a prompt after sign-in, or a step in onboarding. It mounts the password confirmation dialog it needs. Its step headings are `h2`, so give the page its own `h1`; `mfa.setup-title` and `mfa.setup-description` are there for it. To free up the room once the flow is underway, drop that title and pass `:heading-level="1"`: the step heading becomes the page's `h1`, in the app's own `h1` style, and the headings inside the steps move up with it. When the page's own title and description already introduce MFA, pass `:show-intro="false"` so the intro step does not repeat it with a heading and description of its own.

```vue
<template>
  <h1>{{ $t('mfa.setup-title') }}</h1>
  <p>{{ $t('mfa.setup-description') }}</p>

  <MfaSetup
    @refresh="refreshUser()"
    @skip="navigateTo('/')"
    @done="navigateTo('/')"
  />
</template>
```

| Prop        | Default |                                                                  |
| ----------- | ------- | ---------------------------------------------------------------- |
| `skippable` | `true`  | Offer "Skip for now" before MFA is on. Turn off to require setup |
| `autofocus` | `false` | Focus the intro heading on mount                                 |
| `finishing` | `false` | Keep the finish button loading while your `@done` handler works  |

| Event      |                                                                            |
| ---------- | -------------------------------------------------------------------------- |
| `@skip`    | The user chose to set up MFA later                                         |
| `@done`    | MFA is on and the user confirmed they stored the recovery codes            |
| `@refresh` | MFA is on and the identity refreshed — re-sync your app's copy of the user |

The buttons follow the [button variants](#button-variants) of your app config.

### Passwords

`/forgot-password` and `/reset-password` use `PasswordForgotForm` and `PasswordResetForm`. The forgot form starts from the address typed on the login page (`useLoginEmail()`), which a sign-out empties, together with the MFA setup reminder, so the next person on a shared machine does not see it. After a reset the user is signed in: straight on, or through the sign-in challenge when the account has MFA; when that sign-in fails, the password is set all the same, so the login page takes over with the address filled in and a toast that says the new password was saved (with `?first_password=1`, that the password was set). The sign-in completes as on the login page, so without MFA it detours past `/mfa-setup`. A reset link that was sent once can be asked for again for another address.

A visitor who is already signed in gets no form on these two pages, since Laravel's `guest` middleware answers their request with a redirect and does nothing. `PasswordSignedInNotice` takes its place: it says who is signed in, links to the page where your app changes a password when `cardanAuth.changePasswordPage` names one, and has a "Sign out" button. Signing out there stays on the page, with the token and the address of the link intact, and shows the form. A page of your own at one of these paths gets the same with `useSignedInOnOpen()` and the component:

```vue
<script setup lang="ts">
const isSignedIn = useSignedInOnOpen(useTemplateRef('page'));
</script>

<template>
  <AuthPage ref="page" :title="$t('password.forgot')">
    <PasswordSignedInNotice v-if="isSignedIn" />
    <PasswordForgotForm v-else />
  </AuthPage>
</template>
```

A session can also start in another tab while a form is open. The sign-in, challenge and password forms therefore take only a real 2xx answer as accepted: on a redirect they show their general error, and `PasswordResetForm` does not sign in after a reset that was not accepted.

`PasswordUpdateForm` changes the password while signed in, for an account settings page, and shows a toast when it is saved. Both password forms list the requirements with `PasswordRequirements` and check the length while the user types, read from the policy endpoint, or from the `passwordPolicy` settings for an API without one (see [Configuration](#configuration)). Every password field has a reveal button (`PasswordReveal`); in the reset and update forms the one beside the last field reveals them all. When the reset link carries no `?email=`, the reset form asks for the address.

### Account settings for MFA

`<MfaSettings />` shows whether MFA is on and offers to enable it, regenerate the recovery codes, or disable it, with the dialogs mounted for you, the password confirmation included. It says that lost recovery codes are replaced that way, and the recovery codes step of the setup says the codes are shown only this once. For an account that requires MFA (`mfa_required`, and not `mfa_exempt`), disabling becomes "set up MFA again": the dialog skips its "MFA is off" step and sends the user to `/mfa-setup`. An exempted account disables MFA like any other.

Whether MFA is on comes from the user payload's `mfa_enabled`. When your API names it otherwise, pass it as `enabled`, derived from `useAuth().user`: `<MfaSettings :enabled="!!user?.data?.['2fa-status']" />`. The layer reads the identity again after MFA is turned on or off, before `refresh` fires, so the prop follows without a handler of your own. Only `MfaSettings` reads the prop: the [setup reminder](#setup-reminder) keeps reading `mfa_enabled`, and stays off for an API that does not send it.

A dialog gives focus back to the button that opened it, but turning MFA on or off replaces that button: "Enable MFA" becomes "Regenerate recovery codes" and "Disable MFA", and back. When a dialog closes and its button is gone, `MfaSettings` moves focus to its status line, which names the new state ("Multi-factor authentication is enabled."), as Cardan UI's Pagination moves focus to its page text when the button pressed is gone. The status line takes focus from script only and shows no focus ring.

### Setup reminder

When the user payload has `mfa_enabled: false`, a sign-in (the login form, or the one after a password reset) detours past `/mfa-setup` before continuing (once per sign-in, kept in sessionStorage). With `mfa_required` the page offers no skip, and the layer's middleware sends the user back there on every navigation, except to a sign-in page (`isAuthPage()`, so your app's `cardanAuth.authPages` too): the address of an invitation or a password reset holds a secret, which must not end up in `?redirect=`. The setup then waits for the next page. When the identity could not be read after the code was confirmed, the page's finish button reads it again before a required account leaves, and shows the error when that fails too, so the middleware never sends a user who has just turned MFA on back to the start. When the API answers `403` with the code `mfa_setup_required` or `backoffice_mfa_required` mid-session, the layer re-reads the user and goes to `/mfa-setup` too, but not from a page in `authPages`.

### Profile, language, theme and onboarding

`<ProfileForm />` edits the signed-in user's profile, for an account page. It starts from `useAuth().user` and saves to `endpoints.profile` with `profileMethod`. A save without a file goes as JSON with that method. A save with a picture goes as `multipart/form-data` with `POST` and `_method` set to `profileMethod`, because PHP reads a multipart body only on a `POST` and Laravel routes it by `_method`. After a save the answer becomes the user, the interface switches to a new language before the confirmation shows (`useProfileLocale().apply()`), the toast says the profile was saved, and `saved` fires with the answer. A refusal (422) shows each field's message on that field until its value changes, and focus moves to the first of them; whatever names no field, and the picture's message, shows in the form's error box. With `endpoints.profile: false` the form renders nothing, and warns in development.

The fields are built in, and `fields` picks the ones a page shows; they always render in this order: `avatar`, `name`, `email`, `jobFunction`, `description` (a short biography), `phone`, `linkedin`, `availability` (the working days, picked in a ComboBox of checkboxes, and the working hours), then, under a rule, `language` and `theme`. The default is `['avatar', 'name', 'email', 'language']`, the fields every app has. `language` needs `cardanAuth.localeFields` (the form reads the first field that holds a language and saves under the first entry) and `theme` needs `cardanAuth.themeField`; without them the field is left out with a warning in development. The language field shows each language with its flag and never switches the interface by itself: the profile's language applies after the save. The theme field sets the color mode at once. A value the profile takes elsewhere while the form is open, such as a theme picked in the account menu, follows into the form; what the user typed in other fields stays. The form is 600px wide at most; `--profile-form-max-width` on its class or a parent changes that. With `layout="cards"` the form takes the width of the page as two cards, side by side where both fit and stacked where not, the first a section with its heading (`profile.details-heading`): it holds the details and starts with the address, with the phone number beside the LinkedIn profile and the working days beside the hours where the card is wide enough; the second holds the picture, the language and the theme, each under its own label, and has no heading. The rule above the language is left out, and the `description` slot is a line under the heading.

| Prop               | Default                                   |                                                                                                                                                                                                            |
| ------------------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fields`           | `['avatar', 'name', 'email', 'language']` | The fields shown, see above                                                                                                                                                                                |
| `layout`           | `'stack'`                                 | One column; `'cards'`: two cards on the page's width, for an account page, see above                                                                                                                       |
| `nameFields`       | `'split'`                                 | `first_name` and `last_name` (100 characters each, the first required; the last required only when the user has one, and left out when empty); `'single'`: one `name`                                      |
| `emailEditable`    | `false`                                   | The address shows read-only and is not sent; `true` makes it a field that is sent                                                                                                                          |
| `jobFunctions`     | the Academy API's 14                      | `{ value, label, description? }[]`; a chosen option's `description` shows as the field's instruction                                                                                                       |
| `avatarEndpoint`   |                                           | A separate upload route: after the profile is saved, a chosen picture goes there as a multipart `POST` and its answer (`{ data }`) becomes the user. Without it the picture travels in the profile request |
| `avatarField`      | `'avatar'`                                | The picture's field name, in either request                                                                                                                                                                |
| `avatarMaxKb`      | `5120`                                    | The largest picture, in kB                                                                                                                                                                                 |
| `avatarAccept`     | `'image/*'`                               | The picture types the field takes                                                                                                                                                                          |
| `avatarUrl`        | the user's `avatar_url`                   | The current picture                                                                                                                                                                                        |
| `submitLabel`      | "Save changes"                            |                                                                                                                                                                                                            |
| `successMessage`   | "Your profile was updated."               |                                                                                                                                                                                                            |
| `hideSuccessToast` | `false`                                   | For a parent that confirms the save itself                                                                                                                                                                 |
| `deferIdentity`    | `false`                                   | The parent puts the saved profile into the session itself, from `saved`; the language then applies when it does                                                                                            |

| Slot          | Scope          |                                                                                                                                                              |
| ------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `default`     | `{ errorFor }` | Your own fields, after the built-in ones and before the language: they join the post. `errorFor(key)` gives a refused key's message for their `custom-error` |
| `after`       |                | Anything before the error box and the submit button                                                                                                          |
| `description` |                | With `layout="cards"`: a line under the first card's heading                                                                                                 |

The three apps' pages:

```vue
<!-- Cardan Academy: the layer's defaults, with localeFields ['preferred_locale'] and themeField 'settings.theme' -->
<ProfileForm
  :fields="[
    'avatar',
    'name',
    'email',
    'jobFunction',
    'description',
    'language',
    'theme',
  ]"
/>

<!-- All-Access: cardanAuth.profileMethod 'PATCH', every field in two cards, the job functions of GET /api/v1/job-functions -->
<ProfileForm
  layout="cards"
  :fields="[
    'avatar',
    'name',
    'email',
    'language',
    'jobFunction',
    'description',
    'theme',
    'phone',
    'linkedin',
    'availability',
  ]"
  :job-functions="jobFunctions"
/>

<!-- Cardan Auditor: endpoints.profile '/api/profile', profileMethod 'PATCH', the onboarding endpoints false -->
<ProfileForm
  name-fields="single"
  email-editable
  avatar-endpoint="/api/profile/profile-picture"
  avatar-field="profile_picture"
  :avatar-max-kb="2000"
  :avatar-url="user?.data.image"
/>
```

```ts
// All-Access's app/app.config.ts
export default defineAppConfig({
  cardanAuth: {
    profileMethod: 'PATCH',
    localeFields: ['preferred_locale'],
    themeField: 'settings.theme',
  },
});
```

The account menu saves too: a theme or language picked in `AccountMenu` goes to `endpoints.profile` as JSON with `profileMethod` (`{ preferred_locale: 'en' }`, `{ settings: { theme: 'dark' } }`), through `useProfileSave()`, when `localeFields` or `themeField` names the field. Its answer becomes the user; a failure is a toast.

**Onboarding.** `<UserOnboardingDialog />` asks a new user for their profile: ProfileForm in a dialog, with the avatar, name, job function, bio, language and theme by default (`fields`, without what the config lacks). `jobFunctions` goes to ProfileForm as on the account page, so an API with its own list (All-Access's `GET /api/v1/job-functions`) offers it in the onboarding too; without it, the Academy's list. Once saved the step is marked done (`endpoints.onboardingUser`), then it closes, the answer becomes the user and its language applies; when marking it done fails, the dialog stays open and says so (a toast would sit under the next step's dialog), and the form submits again. A dismissal while the step is being marked done is no cancel: `closed` says what came of it, with a toast when it failed. `<OrganizationOnboardingDialog />` asks a manager for the organization's default language and whether MFA is required: it loads the organization when it opens (or takes `organization`), saves only what changed with `PATCH` to `endpoints.organization`, marks the step done (`endpoints.onboardingOrganization`) and reloads the user after requiring MFA. "Skip for now", Escape or the close button skips the step for this session. Both take `step` and `steps` and say "Step 1 of 2" when there is more than one; both emit `closed` with whether the step was completed, for the page to open the next step or move focus, and the organization dialog emits `updated` with the saved organization. A page opens them with `useDialog('auth:user-onboarding').open()` and `useDialog('auth:organization-onboarding').open()`.

`useOnboarding()` reads the user payload's `onboarding` (`needs_user_onboarding`, `needs_organization_onboarding`) and `organization_uid`: `needsUserOnboarding`, `needsOrganizationOnboarding`, `asksOrganizationOnboarding` (false once skipped this session), `skipOrganizationOnboarding()`, and the two completions, whose answer becomes the user (`completeUserOnboarding({ apply: false })` leaves that to the caller and returns the answer, as UserOnboardingDialog does, so the language changes once its dialog has closed). With an endpoint `false`, its step is never needed. A dashboard that asks for both:

```vue
<script setup lang="ts">
const { needsUserOnboarding, asksOrganizationOnboarding } = useOnboarding();
const steps =
  needsUserOnboarding.value && asksOrganizationOnboarding.value ? 2 : 1;

onMounted(() => {
  if (needsUserOnboarding.value) useDialog('auth:user-onboarding').open();
  else if (asksOrganizationOnboarding.value)
    useDialog('auth:organization-onboarding').open();
});

function userClosed(saved: boolean) {
  if (saved && asksOrganizationOnboarding.value)
    useDialog('auth:organization-onboarding').open();
  else focusHeading();
}
</script>

<template>
  <UserOnboardingDialog :steps @closed="userClosed" />
  <OrganizationOnboardingDialog :step="steps" :steps @closed="focusHeading" />
</template>
```

With one step the user dialog confirms the profile itself; with two, the organization dialog confirms its own completion, and the page confirms the profile when the second step is skipped. Their texts are the layer's `onboarding` messages; an app overrides `onboarding.user-title` and the others with its own name.

### Organization: members and invitations

These components show and manage who is in an organization, and its settings. All but `OrganizationInvitationAccept` are for a page only a manager reaches: the layer checks no permission, the API refuses, and the app decides who sees the page and the Invite button.

```vue
<script setup lang="ts">
const { open } = useDialog('auth:organization-invite');
</script>

<template>
  <h2>Users</h2>
  <OrganizationUsersTable
    :organization="uid"
    :user-to="(user) => `/organization/users/${user.uid}`"
    show-mfa
  />

  <h2>Open invitations</h2>
  <OrganizationInvitationsTable :organization="uid" status="open" />

  <Button label="Invite" @click="open" />
  <OrganizationInviteDialog
    :organization="uid"
    :roles="['member', 'manager']"
  />
</template>
```

- **The organization comes from the `organization` prop**, never from the session or the user: an endpoint may hold `{organization}`, as All-Access's `/api/v1/organizations/{organization}/users` does, and the prop fills it. An endpoint without the placeholder (the defaults, the Academy's) needs no prop. With an endpoint set to `false`, or a placeholder and no prop, a component renders nothing and sends nothing.
- **Both tables fetch when they mount and show their skeleton only until the first answer.** A later page, search or reload keeps the rows on screen, marked busy, so two tables on one page, or in two tabs that stay mounted, do not flash. Each pages with Pagination's `meta`.
- **OrganizationUsersTable** lists name (with the member's photo from `avatar_url` before it, or else the initials of the name, hidden from assistive technology), email and role (a `roles` list or a single `role`; each role is a chip, neutral for a plain `member` or `student` and purple for a role with more rights, as in the invitations table and the edit form), with a search by name that is sent as `filter[name]` after a short pause, or at once on Enter, and returns to the first page. `user-to` adds a link to a member's page per row; `show-mfa` a column with the state of multi-factor authentication (from `mfa_enabled` and `mfa_required`), `show-status` one for `is_active`, `show-language` one for `preferred_locale`. The `status` slot adds chips to the status cell, and `head` and `cells` add columns of the app's own. Each table names its Pagination after itself ("Pagination of Users", or of its `label`), so the two on one page are two landmarks with a name of their own.
- **OrganizationInvitationsTable** lists address, role, who invited, the end of the term and the status; `status` narrows it (`open`). An open invitation has an "Actions" button in its row, described by the address, that opens a menu with "Send again" and "Withdraw"; either acts at once, without a confirmation, with a toast that names the address and a `changed` event (the action, `'resend'` or `'revoke'`, and the invitation) for a count the page keeps itself, and the table reloads after either and after the dialog sent invitations. When the withdrawn row leaves the list, focus moves to the table.
- **OrganizationInviteDialog** opens with `useDialog('auth:organization-invite')` and takes up to 50 addresses in one field, separated by commas, spaces or new lines, a role from `roles` (the Academy's `student` and `manager` by default) and the invitation's language (`default-locale`, else the app's). Addresses the API refused (`meta.refused` of its 201) stay in the field with the API's reason for each and the dialog stays open; a 422 on `emails.<n>` shows on the field. Its default slot sits above the form, and it emits `invited` with what was sent. Cancel and "Send invitations" stand in the dialog's button row, as in every other dialog of the layer: Dialog's outline Cancel, and the submit tied to the form with `form`.
- **Role names** are the layer's `organization.roles.<role>` messages; `role-label` on each component gives a name of the app's own for a role, and `undefined` from it keeps the layer's. `role-instruction` on OrganizationInviteDialog, OrganizationUserDetails and OrganizationUserEditForm gives a role's explanation, shown under its radio as Radio's `instruction` and read as the radio's description; `undefined` shows none, and the form's checkboxes (`multiple-roles`) show none either.

#### One member

`OrganizationUserDetails` is the content of a manager's page for one member. It loads the member from `endpoints.users` followed by `/{uid}` (the `user` prop) and shows `OrganizationUserEditForm` for them; the app's page brings the heading, which it can take from the `loaded` event.

```vue
<OrganizationUserDetails
  :user="route.params.userId"
  :organization="uid"
  :fields="['name', 'roles']"
  :roles="['member', 'manager', 'sales', 'consultant']"
  method="PATCH"
  deletable
  removal="membership"
  @loaded="(member) => (title = member.name)"
  @deleted="navigateTo('/organization/users')"
/>
```

- **What a manager may change is the API's**, so the form takes it as props. `fields` lists the fields shown and sent, in the form's own order: the Academy's `email`, `first_name`, `last_name`, `roles` and `preferred_locale` by default, All-Access's `['name', 'roles']`. `roles` are the roles to choose from (`student` and `manager` by default); one is chosen with radio buttons, or several with checkboxes when `multiple-roles` is set, and both send `roles` as a list, so All-Access gets exactly one. A member with a role the list does not offer (a Cardan role) sees their roles read-only, and the save leaves `roles` out. A first or last name the account never had stays out of the request when it is left empty. `method` is `PUT` by default; All-Access takes `PATCH` as well.
- **The save** goes through `useApiAction()`: a toast says the user was updated, the answer's `data` becomes the member (the form's `v-model`, and `loaded` again), and a 422 shows on its field (`roles.0` on the roles), with focus on the first, the rest in the form's error box.
- **`active-switch`** adds a switch for `is_active`, off by default, since All-Access's API does not let a manager change it. It saves at once (`{ is_active }` with `method`), with a toast, and turns back with the error under it when the API refuses.
- **`deletable`** adds a delete button that asks first, through `useConfirm()` (mount `ConfirmDialogHost` once, as `AuthHosts` does), then sends `DELETE` to the member's address. When the app passes `roles`, the roles this viewer may give, a member holding a role outside them (such as an owner seen by a manager on All-Access) has read-only roles in the form and gets no delete button, and `confirmDelete()` resolves `false` for them, since such an API refuses that removal: the app needs no check of its own. Without a `roles` prop (the Academy, whose super admin may delete any member) `deletable` alone decides, as before. `canEditMemberRoles(member, roles)` is that one rule, for an app that needs it elsewhere. `removal` names what that ends: `account` (the default, the Academy's API deletes the account) or `membership` (All-Access's ends the membership and keeps the account), each with its own button, question and toast. A refusal stays in the dialog. After the delete it emits `deleted`, and the app moves on; the component exposes `confirmDelete()` for a button of the app's own.
- **A member the manager cannot reach** shows a sentence in place of the form: a 404 (All-Access's answer for anyone outside the organization, and for a member that is gone) says the user is not there, a 403 (the Academy's) that the manager may not manage them.
- **Slots**: `actions` sits beside the delete button, for the app's own actions, such as the Auditor's restore or a reset of multi-factor authentication; the default slot sits under the form, for the Academy's courses. Both get `{ member, refresh }`.

#### The organization's settings

`<OrganizationSettingsForm :organization="uid" />` reads the organization from `endpoints.organization` and saves the settings that changed with `PATCH`, through `useApiAction()`, with a toast. `fields` lists them: `default_locale` and `mfa_required` by default, which both APIs take, and `anonymize_student_profiles_when_idle` for the Academy, which All-Access refuses. A 422 shows at its field, also at a switch: All-Access refuses required multi-factor authentication for a partner organization on `mfa_required`. `locked` lists switches that show but cannot be changed, such as `mfa_required` for a partner; with every field locked there is no save button. After a change of `mfa_required` the user is loaded again, since the requirement covers the manager. A 404 and a 403 each have their sentence, as on a member. The default language's choices are the ones the onboarding's organization step offers: none, then each language of the app. It exposes `refresh()`, which loads the settings again, for a page where something else changed them, such as the onboarding dialog's `updated` event.

#### Accepting an invitation

The link in an invitation email leads to a page of the app, which renders `OrganizationInvitationAccept`: the layer has no page for it, since the address is the app's. The token travels in the address's fragment, which no server sees, and from there only in the JSON body of the two requests, never in a query string.

```vue
<!-- pages/invitations/[invitationId].vue -->
<script setup lang="ts">
definePageMeta({
  sanctum: { excluded: true },
  // The token's fragment is no element: Nuxt would look it up to scroll to it
  scrollToTop: (to) => !to.hash,
});
</script>

<template>
  <OrganizationInvitationAccept
    :invitation="String($route.params.invitationId)"
  />
</template>
```

Add the page to `cardanAuth.authPages` (`['/invitations/']`), so that `isAuthPage()` treats it as a sign-in page. This is also what keeps the token out of every query: without it, the layer sends a signed-in user who has to set up MFA to `/mfa-setup?redirect=…` with the token in that address. The component renders the `AuthPage` frame itself. When it mounts, it takes the token from the address's `#token=` (or from the `token` prop) and removes it from the address, then checks the link with `POST` to `endpoints.publicInvitationVerify`, which only reads. Until the answer is in, the frame holds only a spinner, so nothing moves once the title shows. A visitor then sees the page in the invitation's language. It says what the invitation is for and asks to accept; an address without an account also gives a name (`first_name` and `last_name`, or one `name` with `name-fields="single"` for All-Access) and a password, under the password policy. After the accept it says what happened, by the answer's `outcome`: `account_created`, `account_brought_back` (the Academy), `account_joined` (All-Access) and `already_member` each have their own sentence, and an outcome the layer does not know gets a neutral one; then a button leads to `sign-in-to` (`/login`). A 409 says why by its `code` (`other_organization`, the Academy's; `account_not_eligible`, All-Access's; `no_seat`, `inviter_lost_right`), one it does not know shows the API's message; a 404, at either step, says the link cannot be used; a 422 shows on its field. It emits `accepted`.

A project that still has components of its own with these names (`components/organization/OrganizationUsersTable.vue` and `OrganizationUserEditForm.vue` in the Academy) keeps getting its own until it removes them: an app's component shadows the layer's.

### The layout's hosts and the account menu

`<AuthHosts />` mounts, once, in your layout, what an app with sign-in needs on every page: `LogoutDialog`, `PasswordConfirmationDialog` (its `username` prop goes to that dialog), `SessionTimeoutDialog`, and Cardan UI's `ConfirmDialogHost` and `ToastManager`. Each opens from its own composable: `useLogoutDialog()`, `usePasswordConfirmation()`, `useConfirm()` and `useToast()`; the session warning opens by itself (see [Session timeout](#session-timeout)). Mount none of them a second time next to it.

```vue
<!-- app/layouts/default.vue -->
<AppShell>
  <AppHeader>
    …
    <template #end>
      <AccountMenu v-if="isAuthenticated" language>
        <template #items>
          <MenuList :list="accountLinks" button-size="lg" font-size="sm" icon-size="md" />
        </template>
      </AccountMenu>
    </template>
  </AppHeader>

  <AppMain>
    <slot />
  </AppMain>

  <AuthHosts />
</AppShell>
```

`<AccountMenu />` is the signed-in user's menu in the header, on Cardan UI's UserMenu: the trigger with the initials (or `avatar`), the user's name and e-mail address, ThemeSelect, LanguageSelect with `language`, and signing out through `LogoutDialog`. The name, the address and the initials come from `useAuth()` (the payload's `name` and `email`), unless you pass `name`, `email` and `initials`. Your app's own links, such as the account page and the back office, go in the `items` slot as a `MenuList`: it shares the menu's one navigation landmark with the sign-out button, which comes last. The slot's `hideMenu` closes the menu with focus back on the trigger, for an item that stays on the page or opens a new window. The `after-name` slot adds text beside the name, on the same row (it follows the name's last word, and wraps with it), before the address, in the address line's look (`--color-grey-text`, `--font-size-sm`), such as the user's roles, while the name keeps the menu's look: `<template #after-name>{{ roles.join(', ') }}</template>`. The `under-name` slot adds a line of its own under that row, before the address, in the same look, such as the user's organisation: `<template #under-name>{{ organization }}</template>`. The `name` slot replaces the name itself, with the name as `userName`, and the `after-name` text stays beside it when that content is inline; content in it brings its own styles, since the name's look belongs to the element it replaces. `icon` shows an icon on the trigger in place of the initials, such as a sign that the app is offline; the trigger keeps its name. The menu exposes `hideMenu()` and `focusMenu()`, as UserMenu does, so a dialog opened from it can give focus back to the trigger.

The menu always offers Sign out, so render it only for a signed-in user; a visitor gets your app's own controls, such as Cardan UI's ThemeSwitch and a Sign in link.

### Signing out

Mount `<LogoutDialog />` once, in your layout (or `<AuthHosts />`, which does), and open it with `useLogoutDialog().open()`. From a menu item, close the menu first (Cardan UI's UserMenu: `hideMenu()`), then call `open()`: it opens the dialog one task later, once the menu has handed focus back to its trigger, so focus returns to the trigger when the dialog closes. Your app needs no `setTimeout` of its own. `open()` returns a promise that resolves once the dialog is open. The dialog asks before signing out, keeps its button loading while the API answers, and closes once the user is signed out, before nuxt-auth-sanctum goes to `redirect.onLogout` (through its `sanctum:logout` hook), so the dialog never shows the next page's language while it fades out; a refusal shows in the dialog (`handleLogout()` throws it), so the user knows they are still signed in. The sign-out link of `/mfa-setup`, there when the setup cannot be skipped, does the same on the page.

Both sign out through `useAuth().signOut()`, which also ends a session the API has already ended: the API answers the sign-out with a 401 when the session expired in a tab left open, and nuxt-auth-sanctum's `logout()` then throws before its hook and its redirect. `signOut()` treats that answer as signed out, and so a click while the user is already a guest: `sanctum:logout` fires, so the layer forgets the typed address and the MFA setup reminder and your app's listeners run, and the app goes to `redirect.onLogout` as after the module's own sign-out (`sanctum:redirect` first, no navigation when it is already there). Any other refusal still throws, with the user signed in. Sign out with `signOut()` rather than `logout()` in a button of your own too. `signOut({ stay: true })` does the same without going to `redirect.onLogout`, for a page that has something to show the visitor.

### Session timeout

`SessionTimeoutDialog`, which `AuthHosts` mounts, warns before the API ends the session and lets the user extend it (WCAG 2.2.1, Timing Adjustable). While a user is signed in, its `useSessionTimeout()` asks `GET /api/v1/session` (`cardanAuth.endpoints.session`) how long the session has left, and asks again when the warning is due, planned by the clock, so a computer that slept still warns on time. The answer, under `data`, is the global type `AuthSessionStatus`: `signed_in`, `kind`, `timeout_seconds`, `remaining_seconds`, `warning_seconds` and `ends_at_limit`, the fields of the Cardan Academy API, which All-Access answers too.

- Once `remaining_seconds` reaches `warning_seconds`, the dialog opens: an alertdialog with the time left and focus on "Extend session". A screen reader hears the time left at one minute and at 30 seconds, not every second. The button sends `POST /api/v1/session/extend` (`sessionExtend`), through Cardan UI's `useApiAction()`; once the dialog has closed, a toast confirms it. A refusal shows in the dialog, which stays open. The button is the one way out: the dialog has no Close button, Escape does not close it (the warning is the user's one chance to extend), and a close the browser forces past that, as Chrome does on a second Escape, opens it again at once; the same holds for the ended dialog and its "Sign in again". An extend whose answer still ends within the warning (an API that caps a session) leaves the dialog open with the new time.
- Asking for the status is no activity, so the API must not renew the session on that route: only the button extends it. Nothing extends by itself.
- When a session the layer saw alive answers `signed_in: false`, also after the user pressed the button, or when any request gets a 401 while the dialog is open, the dialog says the session has ended, with focus on "Sign in again". That loads your `sanctum.redirect.onAuthOnly` page (`/login`) afresh, with `?redirect=` back to this page when `redirect.keepRequestedRoute` is on (from a sign-in page, `authPages` included, only the destination that page already had) and `?locale=` with the interface's language, so the login page and its message stay in that language (the way back holds no `locale`, and a `?locale=` the app does not offer changes nothing).
- No warning while `ends_at_limit` is false: a remember-me cookie would sign the user straight back in. None after a sign-out, which stops the questions until the next sign-in, and none at all for an API without the endpoints: set both to `false` (the warning is off unless both are set); a `404` from the status route stops it too, and closes a warning that is open at that point.

```ts
// app/app.config.ts of an app whose API has no session endpoints
export default defineAppConfig({
  cardanAuth: {
    endpoints: { session: false, sessionExtend: false },
  },
});
```

Change its texts through the `session.*` keys. A component of your app named `SessionTimeoutDialog` replaces the layer's, also inside `AuthHosts`. A `useSessionTimeout` of your own replaces the auto-import in your app's code only: the layer's dialog imports its own.

### When the session ends during use

The API can end a session while the app is open: its time limit passed without the warning (an app without the session endpoints, a computer that slept), or a new password or second factor ended the user's other sessions. The next request then gets a 401, and nuxt-auth-sanctum empties the user in place; the layer leaves the module's own `redirectIfUnauthenticated` off, since it gives no reason and loses the page the user was on. Instead the layer's `cardan-auth:session-ended` plugin sees the user go without a sign-out, and:

- fires `sanctum:logout` once, before anything below, so what the layer and your app keep of the user in `sessionStorage` is gone for the next user of the tab, as after a sign-out. The same user finds it gone too after signing in again, such as a form your app keeps there;
- loads your `sanctum.redirect.onAuthOnly` page (`/login`) afresh, so nothing of the ended session stays in memory and no open dialog covers the next page. It adds `?redirect=` back to this page when `redirect.keepRequestedRoute` is on (from a sign-in page, `authPages` included, only the destination that page already had), and `?locale=` with the interface's language, so the login page and its message stay in that language (the way back holds no `locale`, and a `?locale=` the app does not offer changes nothing); `loginRedirectTarget()` keeps a hostile return address out after the sign-in;
- shows a toast on that page once it has rendered, "You have been signed out: your session has ended" (`session.ended`). The message crosses the page load in `sessionStorage`, read once and removed; a sign-out removes it too;
- says nothing when `SessionTimeoutDialog` is open: the dialog says the session has ended, with its "Sign in again", so the user hears it once. The dialog also notices the end itself, from the session endpoint; `sanctum:logout` then fires at that moment, and not again on a later 401.

A sign-out is no ended session, also one that met a 401 (see [Signing out](#signing-out)): the plugin stays out of it. Several requests that fail together end the session once. A dialog of your own that tells the user itself hooks `cardan-auth:session-ended` and sets `announced`, as SessionTimeoutDialog does while it is open:

```ts
const unhook = useNuxtApp().hook('cardan-auth:session-ended', (ended) => {
  if (!myDialogIsOpen.value) return;
  showEnded();
  ended.announced = true;
});
onBeforeUnmount(unhook);
```

### When the session ended before a page load

A session can also end while no page is open: it expires, and someone then reloads the tab or opens the app in it again. `sessionStorage` outlives that, so without a clean-up the next user of the tab would still find what your app kept of the previous one. The layer therefore remembers in the tab that someone was signed in (`cardan-auth:signed-in-user` in `sessionStorage`), and compares that with the first answer to who the user is:

- **Nobody**: `sanctum:logout` fires once, and the tab forgets the user. There is no message and no navigation: a page for signed-in users leads to the login page as for any visitor.
- **Another user**, who signed in through another tab: `sanctum:logout` fires once, before `useAuth().user` holds the new user.
- **The same user**: nothing is cleaned up.
- **No answer** (`isIdentityUnknown`): nothing is cleaned up yet. The answer that does come decides, after "Try again" or a sign-in included.

A visitor who was not signed in in this tab keeps everything, such as the cart of a guest. The tab remembers the user's `uid`, or their `id` without one, and no name or e-mail address. An API that sends neither still gets the clean-up when nobody is signed in any more, but another user is then not recognised. A sign-out and a session that ended during use remove it, and where site data is blocked nothing is remembered or cleaned up.

The hook fires during start-up, after every plugin of your app has run and before `$identityReady` resolves, so a hook that a plugin registers in its `setup` is there. Your handler clears what your app holds in memory as well as what it stored, since a plugin may have read the storage by then. Do not await `$identityReady` in a plugin's `setup`: it holds up the plugins after it, and the clean-up then waits for `cardanAuth.identityTimeout` before it goes on without them. Use `$identityReady.then()`, as under [The user at start-up](#the-user-at-start-up).

### When another user signs in in another tab

Tabs of one browser share a session. When a user signs out in one tab and someone else signs in there, the other tabs still show the first user, while every request they send runs in the second user's session. The layer's `cardan-auth:identity-return` plugin therefore asks `sanctum.endpoints.user` again when a signed-in tab comes back: when it becomes visible or its window gets focus, one request per return, with the limit of the start-up request (`cardanAuth.identityTimeout`). Requests through the Sanctum client (`useAuth().client`, `useSanctumFetch()`) that start in the meantime wait for the answer, so a click right after the return cannot save the first user's form to the second user's account. A plain `$fetch` to your API does not wait. Then:

- **Another user**: your app's start page after a sign-in loads (`sanctum.redirect.onLogin`, or `/` without one), with a full page load, as the user the session now belongs to. The address the tab was on can be the first user's alone, so it is not in a `?redirect=`, and the start page takes its place in the tab's history. Waiting requests are never sent, and what was typed for the previous user is gone. Just before the load the layer fires `sanctum:logout`, so what it keeps in `sessionStorage` is removed, and so is what your app removes in that hook. A `beforeunload` handler of your app can stop the load; the waiting requests then stay unsent.
- **Nobody (a 401)**: the session has ended, as [above](#when-the-session-ends-during-use), and a waiting request fails with a 401 without being sent.
- **The same user**: nothing changes. The page, an open dialog and unsaved input stay, and the waiting requests go out. The answer is dropped: a name or role that changed in another tab shows after the next page load or `refreshIdentity()`, so no form changes while someone types in it.
- **Any other answer** (a 5xx, a timeout, no connection): nothing changes either, and the waiting requests go out.

A tab that shows a visitor asks only on a page for guests: the login page (`sanctum.redirect.onAuthOnly`) and pages with `sanctum: { guestOnly: true }`, such as the sign-in challenge. When someone has signed in meanwhile, the tab loads `sanctum.redirect.onGuestOnly`, as a fresh visit to that page would, and a sign-in sent just after the return never goes out. It does not ask while the tab is signing in itself, and any other answer leaves the page as it is. Two answers are the same user when their `uid` is equal, or their `id` when either has no `uid`, or their `email` when they have neither; send one of the first two, or a changed e-mail address counts as another user. The request is an ordinary one to your API: where a request renews the session, coming back to a tab does too.

### Password confirmation

With `confirmPassword` on in Fortify's `twoFactorAuthentication` feature (recommended, and Fortify's default), every two-factor settings route sits behind `password.confirm` and answers **423** until the user has re-entered their password. The layer handles that for you: every MFA call asks for the password through `<PasswordConfirmationDialog />` when Fortify does and then retries. `MfaSettings` and `MfaSetup` (so the layer's `/mfa-setup` page) mount that dialog with their flows; mount it yourself next to `MfaDialog` when you mount that one on its own, and once in your layout for flows of your own. A dialog in a layout and one with a flow can be mounted at the same time: the one mounted last answers, and unmounting it hands back to the other. Without any, a request for the password rejects with an error that says so, rather than wait forever. The dialog names the account to password managers with a hidden `autocomplete="username"` field, the `email` of your user payload unless you pass `username`.

`openMfaDisableDialog()` asks up front instead, before the MFA dialog opens. `openMfaEnableDialog()` opens the intro straight away; its Enable button asks for the password, on top of the MFA dialog, and cancelling that keeps the intro open.

The confirmation holds for your app's `auth.password_timeout`. For a sensitive change, keep that short: Laravel's default is three hours.

For changes of your own behind `password.confirm`, use the same composable:

```ts
const { ensurePasswordConfirmed, withPasswordConfirmation } =
  usePasswordConfirmation();

// Ask up front, before opening a flow…
if (!(await ensurePasswordConfirmed())) return;

// …or only when the server answers 423, and retry once.
await withPasswordConfirmation(() =>
  client('/api/sensitive', { method: 'POST' }),
);
```

When the user cancels the password dialog, `withPasswordConfirmation()` rethrows the 423, marked as a cancel. A confirmation from `useConfirm()`, `useErrorMessage()` and `useApiAction()` show nothing for it, so the API's own sentence never appears; a `catch` of your own asks `isCancelled(error)`.

`requestPasswordConfirmation(afterConfirm)` takes an optional function that runs once the password is accepted, before the dialog closes, with its Confirm button still loading: for the request the confirmation was for, so the user sees one action in progress from Confirm until its result appears. Either way the promise settles once the dialog has closed, so what you do next, such as moving focus, lands on a page that is no longer behind a modal.

### Changing the authenticator app

Fortify has no "swap" for the second factor, and its undocumented `force` re-enable replaces the live secret and recovery codes before the new app is confirmed, which can lock the user out. By default the way to move to a new app or phone is therefore Fortify's own: switch MFA off (behind the password confirmation above) and set it up again. For an account that must keep MFA (`mfa_required` without `mfa_exempt`), `MfaSettings` names that button "Set up MFA again" and goes straight on to `/mfa-setup`; an app that requires MFA should hold the session at its setup page until the new app is confirmed, and `mfa.change-app-description` is there to explain that.

An API may refuse to switch MFA off for an account that must keep it, and offer a safe replacement instead: `POST` to `endpoints.twoFactorAuthentication` with `force: true` starts a new setup while the current app and recovery codes keep working, and the new ones only take over when a code from the new app is confirmed. The All-Access API works this way. For such an API, set `cardanAuth.mfaReplace: true`. `MfaSettings` then offers an account that must keep MFA "Use another app" in place of "Set up MFA again": `MfaDialog` opens on an introduction that says the current app keeps working (`mfa.replace-description`), asks for the password, sends the `force` request, and walks through the same QR code, code and recovery code steps as a first setup, ending on "Authenticator app replaced". MFA is never off, so the user stays on the page and nothing sends them to `/mfa-setup`; closing the dialog before the code is confirmed leaves the current app in place. Whatever the API refuses, such as a replacement in a session that did not pass its second factor challenge, shows as its message in the dialog. An account that may switch MFA off keeps "Disable MFA" either way.

Leave `mfaReplace` off for an API with Fortify's stock `force`: there the old app stops working the moment the request is sent. `useMfaDialog().openMfaReplaceDialog()` opens the same flow from a button of your own.

An API may also refuse to switch MFA off for an account that must keep it without offering a replacement, as Auditor API v3 does (`PreventRemovingRequiredMultiFactorAuthentication`): the reset would fail after the password confirmation, at its last step. Set `cardanAuth.mfaRequiredNotice: true` and `MfaSettings` shows no disable or reset button for such an account, and a paragraph in its place: `mfa.required-notice` says that MFA is required, and that a lost phone is a case for a recovery code or the administrator. "Regenerate recovery codes" stays, and the paragraph about moving to a new app (`mfa.change-app-description`) is left out, since it describes the reset. Override the key in your app's locale files to name who resets it (the team admin, say). An account that may switch MFA off keeps "Disable MFA", and `mfaReplace` takes precedence when both options are set.

## API

### `useAuth()`

The app's authentication surface, wrapping nuxt-auth-sanctum so app code has one place to reach for:

|                                                      |                                                                                                                                                                                                                                    |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `client`                                             | The Sanctum fetch client — this is what most call sites want                                                                                                                                                                       |
| `user`, `isAuthenticated`, `init`, `login`, `logout` | Passed through from `useSanctumAuth()`                                                                                                                                                                                             |
| `isIdentityUnknown`                                  | `true` while there is no user and the API did not say it is a guest: no answer in time, or a server error. See [When the API does not answer](#when-the-api-does-not-answer)                                                       |
| `refreshIdentity()`                                  | Reads the user again, as nuxt-auth-sanctum's does, within `cardanAuth.identityTimeout`. Throws, with the user as it was, when the API does not answer one                                                                          |
| `loginWithoutRedirect(credentials)`                  | Posts the credentials and returns the raw response, without fetching the identity or redirecting — both wrong while a second factor is pending                                                                                     |
| `loginRedirectTarget()`                              | Where to go after a successful login, following your Sanctum `redirect` config. A `?redirect=` only counts when the browser would read it as a path within your app. `false` when the app opted out                                |
| `completeSignIn(route?, { secondFactor? })`          | See [After a sign-in](#after-a-sign-in); no setup reminder with `secondFactor`. Returns `loginRedirectTarget()`, or `/unreachable` on the way there when the API does not say who the user is; throws when it refuses the identity |
| `signOut({ stay? })`                                 | Signs out, also of a session the API has already ended and for a guest. See [Signing out](#signing-out)                                                                                                                            |
| `userName`, `userInitials`                           | Read off the payload's `name`, for avatars; the initials are those of the first and last word that start with a letter (of any script), so "Jan van Dam" is "JD" and "Gemeente Duinhaven (demo)" "GD"                              |

`user` is typed as `{ data: AuthUser } | null`, and **`AuthUser` is an empty interface for your app to fill** by declaration merging. Put this anywhere in your app's types:

```ts
declare global {
  interface AuthUser extends User {}
}
```

Every `useAuth().user` in your app is then typed against your own payload, with no generics at the call sites. Anything specific to your backend — a `mfaEnabled` flag, roles, locale, an avatar URL — belongs in your app's own composable next to that type, not here.

### Other composables

|                         |                                                                                                                                                                       |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useLoginEmail()`       | The address typed on the login page, shared with the forgot-password page                                                                                             |
| `usePasswordPolicy()`   | `minLength`, `maxLength` and `serverChecks` of new passwords                                                                                                          |
| `useCardanAuthConfig()` | The `cardanAuth` settings of the app config, see [Configuration](#configuration)                                                                                      |
| `useLogoutDialog()`     | `open()` to open `LogoutDialog`, also from a closing menu; `logoutDialogRef`; and `handleLogout()`, which throws a refusal                                            |
| `useMfaSetupReminder()` | `mfaEnabled`, `mfaRequired`, `mfaExempt`, `needsMfaSetup` and the reminder used by `/mfa-setup`                                                                       |
| `useSignedInOnOpen()`   | Whether a password page opened for a signed-in user, until they sign out, see [Passwords](#passwords)                                                                 |
| `useSignInSteps()`      | The sign-in in steps behind LoginForm: `enabled`, the API's `state`, and the calls that move it                                                                       |
| `useProfileSave()`      | `save(changes)` and `saveField(path, value)` of the profile, JSON with `profileMethod`; `fieldFor('locale' \| 'theme')`; what the account menu saves with             |
| `useOnboarding()`       | The onboarding steps a user still needs, the skip and the completions, see [Onboarding](#profile-language-theme-and-onboarding)                                       |
| `useSessionTimeout()`   | `state` (`active`, `warning`, `expired`), `secondsLeft`, `extending`, `errorData`, `extend()` and `end()` (shows the end, as after a 401), for `SessionTimeoutDialog` |

### `fetchDownload()`

`fetchDownload(url, fileName)` downloads a file the API serves only in the session, such as a certificate or course material: a plain link would have no session, and the API would answer it with a 401. It fetches `url` with the Sanctum client as a blob and saves it in the browser's downloads under `fileName`, with Cardan UI's `saveBlob()`. Your app names the file, because CORS hides the API's `Content-Disposition` header from the page.

When the request fails, nothing is saved and the client's error is thrown, for your app to show the way it shows any failed request. Its status and headers are kept, and a JSON error body, which arrives as a blob too, is parsed first: `extractApiError()` gives its message and its language (`Content-Language`), and `responseStatus()` and `isUnauthenticated()` read the status. A body that is not JSON, such as a proxy's HTML error page, leaves an empty error with its status. The loading state, and ignoring a second click while a download runs, are up to your app; `useApiAction()` does both:

```ts
const { run, loading, errorData } = useApiAction();

function downloadCertificate(certificate: Certificate) {
  return run(() =>
    fetchDownload(
      certificate.download_url,
      `certificate-${certificate.uid}.pdf`,
    ),
  );
}
```

Show `errorData` in an ErrorMessage, or pass `{ errorToast: true }` to `run()` for a toast. The playground's `/auth/account` has a demo with a file and a refusal.

### `isAuthPage()`

`isAuthPage(path)` says whether a path is a sign-in page, for what your app shows around those pages, such as a header without navigation. It knows the layer's pages, exported as `AUTH_PAGES` (`/login`, `/forgot-password`, `/reset-password` and the prefix `/reset-password/`, `/two-factor-authentication`, `/mfa-setup` and `/unreachable`), and the paths in your app's `cardanAuth.authPages`. It takes a path with or without its query and hash, and ignores letter case and a trailing slash, as vue-router does when it matches a route (`/Login/` opens `/login`); an `authPages` entry that ends in `/` is a prefix, so `/invitations/` matches `/invitations/abc` but not `/invitations`.

```ts
const route = useRoute();
const signingIn = computed(() => isAuthPage(route.path));
```

### `useMfaDialog()`

|                                             |                                                                                                                                |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `openMfaEnableDialog()`                     | Opens `MfaDialog` on the enable flow: intro → QR code → confirm code → recovery codes                                          |
| `openMfaDisableDialog()`                    | Opens `MfaDialog` on the disable confirmation                                                                                  |
| `closeMfaDialog()`                          | Returns a promise that resolves once the dialog has closed                                                                     |
| `openMfaRecoveryCodesDialog()`              | Asks for the password, then opens the dialog on regenerating the recovery codes                                                |
| `closeMfaRecoveryCodesDialog()`             | Returns a promise that resolves once the dialog has closed                                                                     |
| `mfaDialogRef`, `mfaRecoveryCodesDialogRef` | The underlying `Dialog` refs, if you need them                                                                                 |
| `loadingMfaRecoveryCodesDialog`             | Loading state for the button that opens the recovery codes dialog, while it checks whether the password was confirmed recently |
| `loadingMfaDisableDialog`                   | The same for the button that opens the disable confirmation; a second click while it loads opens nothing                       |

### `useMfa()`

The state and endpoint calls behind the components: `mfaStep`, `mfaCredentials`, `mfaError`, `qrCode` (the SVG, reduced to the elements of a QR code), `qrCodeUrl` (the `otpauth://` link in the QR code), `setupKey` (its secret), `recoveryCodes`, `mfaStatusUnknown` (see [When a change gets no answer](#when-a-change-gets-no-answer)), the `loading*` flags, and `enableMfa()`, `disableMfa()`, `getQrCode()`, `enterCode()` (which reads the recovery codes first, and stops on the code step when they do not come), `getRecoveryCodes()` (the codes, or null when the request failed), `generateRecoveryCodes()` (which sets an error when the new codes do not come, as the old ones no longer work), `solveMfaChallenge()` and `resetMfa()`, which clears all of it: the dialogs call it when they close or unmount, `MfaSetup` and `MfaChallenge` on arriving and leaving, the challenge once it is solved. A failed read of the identity after a change the API has made (the challenge solved, MFA switched on or off) does not count as that change failing.

Reach for it to build your own flow. For the standard one, `useMfaDialog()` plus the two dialogs is all you need.

### Components

| Component                                                                            |                                                                                     |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `AuthPage`                                                                           | The frame of the sign-in pages                                                      |
| `OrganizationUsersTable`, `OrganizationInvitationsTable`, `OrganizationInviteDialog` | [Members and invitations](#organization-members-and-invitations) of an organization |
| `OrganizationUserDetails`, `OrganizationUserEditForm`                                | One member: their fields, the active switch and the delete                          |
| `OrganizationSettingsForm`                                                           | An organization's settings for its manager                                          |
| `OrganizationInvitationAccept`                                                       | Opening and accepting an invitation without signing in                              |
| `LoadingStatus`                                                                      | A loading text in a live region that is there before it: `loading`, `text`, a slot  |
| `LoginForm`                                                                          | Email + password sign-in, aware of a pending second factor                          |
| `PasswordForgotForm`, `PasswordResetForm`                                            | Request a reset link, set a new password from it                                    |
| `PasswordSignedInNotice`                                                             | In place of those two forms for a visitor who is signed in                          |
| `PasswordUpdateForm`                                                                 | Change the password while signed in                                                 |
| `PasswordRequirements`                                                               | The password rules, with the length checked while typing                            |
| `PasswordReveal`                                                                     | The reveal-password toggle beside a password field                                  |
| `MfaSettings`                                                                        | MFA status and actions for an account settings page                                 |
| `LogoutDialog`                                                                       | Asks before signing out                                                             |
| `SessionTimeoutDialog`                                                               | Warns before the session ends, extends it, says it ended                            |
| `AuthHosts`                                                                          | The dialogs and toasts a layout mounts once                                         |
| `AccountMenu`                                                                        | The signed-in user's menu in the header                                             |
| `MfaDialog`                                                                          | The enable/disable flow, all six steps. Emits `refresh`                             |
| `MfaSetup`                                                                           | The enable flow inline on a page, with an optional skip                             |
| `MfaRecoveryCodesDialog`                                                             | Regenerates the recovery codes and shows the new ones once                          |
| `MfaChallenge`                                                                       | The second-factor form used by the challenge page                                   |
| `MfaCode`, `MfaRecoveryCode`                                                         | The two inputs, with their validation and error region                              |
| `MfaQr`, `MfaEnableResult`, `MfaDisableResult`, `MfaRecoveryCodeList`                | Steps of the flow, reusable on their own                                            |
| `MfaSetupKey`                                                                        | The setup key as text, with a copy button                                           |
| `PasswordConfirmationDialog`                                                         | Asks for the password when Fortify's `password.confirm` does                        |
| `ProfileForm`                                                                        | The signed-in user's profile, for an account page                                   |
| `UserOnboardingDialog`, `OrganizationOnboardingDialog`                               | The onboarding steps of a new user and of a manager                                 |

`MfaQr` connects the authenticator app two ways. On a desktop the QR code leads, with the setup key behind a "can't scan?" toggle. On a phone (a coarse pointer below 480px), where the app is usually on the same device, a link that opens the app leads (the `otpauth://` link Fortify's QR code endpoint returns next to the SVG), with two fallbacks behind toggles: the setup key, for apps that do not open from the link, and the QR code, for another device.

`MfaEnableResult` and `MfaRecoveryCodeList` take a `headingLevel` (2–4) for the "Recovery codes" heading at the top of the codes card: `MfaEnableResult` defaults to 2, and `MfaRecoveryCodeList` shows no heading without one, since a dialog about recovery codes already says so in its title. Pick the level one below the heading the codes sit under; `MfaSetup` uses 3.

## Translations

English and Dutch ship in `i18n/locales`, under the `auth`, `mfa`, `password`, `password-confirmation`, `sign-in`, `first-password`, `session`, `unreachable`, `profile` (ProfileForm's labels, the job functions and the weekdays) and `onboarding` namespaces. `@nuxtjs/i18n` deep-merges the messages of every layer, so these arrive alongside your app's own namespaces without any configuration. Override a single string by declaring the same key in your app's locale file — the app's message wins.

The `mfa` namespace also holds the strings an app needs around these components — `mfa.setup-title` and `mfa.setup-description` for a setup page (`mfa.setup-required-description` when the user cannot skip it), `mfa.status-on`, `mfa.status-off` and `mfa.change-app-description` for an account settings page, `mfa.organization-required*` for an organization setting that requires MFA of every member — so every MFA string lives in one place.

The `password` namespace holds every password string: the field labels, the forgot, reset and update forms, and `password.requirements.*` for the policy `GET /api/v1/password-policy` describes — a minimum length checked while typing, and the breach, common-password and personal-information checks the API runs on save.

The layer also uses `general.back`, `general.continue`, `general.confirm`, `general.done`, `general.sign-in`, `general.email`, `general.avatar`, `general.name`, `general.first-name`, `general.last-name`, `general.phone-number`, `general.save-changes` and `toasts.profile-updated` from Cardan UI.

The forms show the API's errors in Cardan UI's ErrorMessage, as the backend sends them. The layer sends `Accept-Language` with the interface language (see [Language](#language)); translate Laravel's messages in the backend; ErrorMessage marks the messages with the `lang` of the API's `Content-Language` header, or English without one, so screen readers announce them in the right voice (WCAG 3.1.2).

## Accessibility

Built to WCAG 2.2 AA, like everything at Cardan:

- Following a link between the sign-in pages (back to login, forgot password) puts focus at the top of the new page, in the `AuthPage` frame, so keyboard and screen reader users start reading from the top. On a fresh load, `LoginForm` focuses the email field instead. A page whose form has already put focus inside the frame keeps it: after signing in, `/two-factor-authentication` starts in its code field. An app that moves focus on every route change should leave focus alone that the new page has moved itself, as Cardan UI's `AppShell` does.
- In the sign-in in steps, each new step moves focus: to the password field, to the first-time step's heading, back to the email field. On a fresh load the step the API names takes focus; after a link, focus stays at the top of the page, as above.
- What loads after a component has appeared (the sign-in steps, an invitation, an organization's settings, a member) is announced in a `role="status"` region that is in the page, empty, before its text. The text comes only when the answer takes longer than 400 milliseconds. The same region then says that a member or an organization was not found or may not be opened; when the API refuses an invitation link, focus goes to the message instead. After a link to a page that sets `AuthPage`'s `loading`, focus goes to the frame once the content is there, unless the user has moved it elsewhere.
- On `/unreachable` a press on "Try again" that fails again is announced in a `role="status"` region, which repeats the page's title and sentence, and focus stays on the button.
- When a QR code that did not come is loaded with "Try again", focus goes to the code's section, as the button is gone; after a code without an answer it goes to the emptied code field, and after "Try again" in `MfaSettings` to the status line.
- Each step moves focus deliberately — into the code input when the confirm step opens, onto the step's heading (`MfaSetup`) or content (`MfaDialog`) otherwise, once the password dialog has closed, and onto the other input when the user switches between an app code and a recovery code.
- The confirm button stays disabled until six digits are entered, so Enter in the field submits nothing before that; the input declares `inputmode="numeric"`, `pattern`, `autocomplete="one-time-code"` (the phone fills a code from SMS or mail, a password manager that holds the secret fills the app's) and its own error message. The recovery code field is `autocomplete="off"`: nothing fills that.
- An error the browser finds (a required field left empty, an email address that is not one) shows on its field, which is `aria-invalid` and described by it, and focus moves to the first such field after a failed submit. An error from the server renders in the base layer's ErrorMessage, a `role="alert"` region that a screen reader announces as it appears; focus stays where it was.
- The QR code is exposed as `role="img"` with a translated name, and the written setup instructions sit beside it rather than only inside the image.
- Dialogs are native `<dialog>` elements from Cardan UI: modal focus trapping, `Escape` to close, and a labelled heading. The one exception is `SessionTimeoutDialog`, which holds Escape and has no Close button: its "Extend session" and "Sign in again" are the ways out, so the chance to extend is not lost to a stray key.
- The reveal-password button beside every password field (`PasswordReveal`) is a real toggle button carrying `aria-pressed`, not an icon that silently swaps meaning, and the fields declare `autocomplete="username"` / `"current-password"` (WCAG 1.3.5).

## Development

This layer lives in the `auth/` directory of the Cardan UI repository. From the repository root:

- Run `pnpm i` to install dependencies
- Run `pnpm run dev` and open the Auth UI pages of the playground on [localhost:3003/auth](http://localhost:3003/auth)
- Run `pnpm run lint` before opening a pull request

The Cardan UI playground extends this layer and demoes it under `/auth` (the sign-in pages and the MFA dialogs), `/auth/account` (the profile and password forms, the MFA settings, onboarding, signing out and the session timeout), `/auth/private` (a page for signed-in users, which shows `/unreachable` while `/api/user` does not answer) and `/auth/organization` (the members, the invitations and the invite dialog, one member's page, the organization's settings, and links to `/auth/invitation`, which accepts an invitation; the invitations live in a `demo-invitations` cookie and the changes to members in a `demo-members` cookie, which signing out removes). It talks to mock Fortify endpoints in `.playground/server/routes`: any password is confirmed and any MFA code accepted except `000000`, and any password signs in except `wrong`; those show the validation error. The address `other@example.com` signs in as a second user, any other as the demo user, to try [two users in two tabs](#when-another-user-signs-in-in-another-tab). For a signed-in user, confirming the code turns the demo profile's `mfa_enabled` on and disabling MFA turns it off, so `MfaSettings` on `/auth/account` follows. The mock session lasts 60 minutes; the Session timeout section of `/auth/account` ends it sooner, to show the warning and the end. The identity endpoint answers 401 until the sign-in challenge is solved, which sets a `demo-session` cookie that signing out removes: a visitor is a guest, as with a real API, and a reload keeps a session. The pages render client-side only, like the single-page apps that use the layer. The playground turns `sanctum.globalMiddleware` off, since its documentation pages are for everyone, and sets `waitForIdentity: false` on every page but `/auth` and the sign-in pages, so they render without waiting for the user.

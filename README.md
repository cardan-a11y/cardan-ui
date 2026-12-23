# Cardan UI

Accessible Vue component library for [Nuxt](https://nuxt.com) in TypeScript, distributed as a [Nuxt Layer](https://nuxt.com/docs/getting-started/layers) from a [public GitHub repository](https://github.com/cardan-a11y/cardan-ui).

The components are brand-agnostic. The Cardan brand lives in the design tokens of [`app/assets/css/main.css`](app/assets/css/main.css), a template that each project copies into its own `main.css`.

## Usage

A project extends the layer at a version, a tag of this repository ([Releases](https://github.com/cardan-a11y/cardan-ui/releases)):

```ts
defineNuxtConfig({
  extends: ['github:cardan-a11y/cardan-ui#2.10.0'],
});
```

It takes a newer version by raising that number, after the steps [MIGRATION.md](MIGRATION.md) lists for the versions in between. Without a version it builds with the latest `main`.

The [`auth/`](auth/) directory holds Cardan Auth UI, a separate layer with the sign-in and MFA forms for Nuxt SPAs backed by Laravel Fortify. A project that needs it also extends `github:cardan-a11y/cardan-ui/auth#2.10.0`, always at the same version; see [auth/README.md](auth/README.md).

## Development

Run `pnpm i` to install the dependencies, then `pnpm run dev` to start the playground on [localhost:3003](http://localhost:3003).

## Browser support

Cardan UI supports these browsers:

- Chrome 131 and later
- Edge 131 and later
- Firefox 148 and later
- Safari 26 and later, on macOS and iOS

Tooltip, Popover, UserMenu, ComboBox and Button (the tooltip of `disabled-tooltip-text`) show their content with the Popover API and place it with CSS anchor positioning. UserMenu, ComboBox and Button use `anchor-scope`, which sets the Chrome and Edge versions. Tooltip and Popover use `position-try-order`, which sets the Firefox version. An older browser still opens and closes these components, but may show their content away from the trigger.

## What the layer configures

A project gets this configuration from the layer and does not need to copy it; its own configuration still wins ([how layers merge](https://nuxt.com/docs/getting-started/layers)).

- **Fonts**: [`@nuxt/fonts`](https://fonts.nuxt.com) loads Hanken Grotesk from Google, weights 400 to 800, normal and italic, `latin` and `latin-ext`.
- **Vite prebundling**: the packages of the layer's components are added to `vite.optimizeDeps.include`, but only those the project has installed.
- **Video thumbnails**: [`image.domains`](https://image.nuxt.com/get-started/configuration#domains) lists `i.ytimg.com` and `i.vimeocdn.com` for VideoPlayer.
- **Video titles**: the server route `/_cardan/video/<provider>/<id>[/<hash>]` gives VideoPlayer the title, size and thumbnail of a YouTube or Vimeo video from the provider's oEmbed, so the visitor's browser asks neither provider anything before the play button is pressed. It answers only for a video `parseVideoUrl()` accepts (400 for anything else), waits at most 3 seconds for the provider, and keeps an answer for a day. A project's Content Security Policy then needs YouTube and Vimeo in `frame-src` only, for the player, and not in `connect-src`. A VideoPlayer with a `title` asks nothing. The providers' endpoints are `runtimeConfig.cardanUi.oembedYoutube` and `oembedVimeo`, so a project's `test:browser` server can point them at a fake route of its own with `NUXT_CARDAN_UI_OEMBED_YOUTUBE` and `NUXT_CARDAN_UI_OEMBED_VIMEO` (the layer's suite does this in `test/browser/serve.mjs`, with `.playground/server/routes/_fake-oembed/`), and the suite asks neither provider anything.
- **Icons**: [`@nuxt/icon`](https://nuxt.com/modules/icon/bundles) bundles the icons the components show on first paint, scans the project's templates for more, and allows a bundle of 256 kB. The layer sets no `provider`: `@nuxt/icon` picks `'iconify'` for an SPA (`ssr: false`) or a static site and `'server'` otherwise. With `'server'`, the layer's `fallbackToApi: 'server-only'` keeps the browser away from Iconify's API: an icon outside the bundle comes from the project's own server. With `'iconify'` the browser loads such an icon from Iconify's API itself; an SPA that wants its server's endpoint instead sets `provider: 'server'`, and a static SPA sets `provider: 'none'`. The section "Icons in an SPA" below explains which setting a project needs.
- **Languages**: [`@nuxtjs/i18n`](https://i18n.nuxtjs.org) has the locales `nl` (the default, without a prefix) and `en`. A project with its own locale files keeps its own `i18n.locales` list, or those files are not loaded.
- **Markdown images**: `app.config.ts` holds `cardan.markdownImageHosts`, empty: MarkdownPreview's safe mode shows an image only from the page's own origin or a host on that list, and makes any other image a link. A project lists the first-party hosts its texts' images come from, such as its upload bucket (`defineAppConfig({ cardan: { markdownImageHosts: ['cdn.example.com'] } })`), and never a third party's. Its `img-src` in a Content Security Policy can then be the same list.
- **The rest**: color mode with the class suffix `-mode`, `<html lang>` and `dir` from the locale, Nuxt DevTools off, and `runtimeConfig.public.gtmId` for CookiesDialog.
- **Google Tag Manager**: with `runtimeConfig.public.gtmId` (`NUXT_PUBLIC_GTM_ID`) set, CookiesDialog registers Tag Manager behind a consent trigger, so the script loads only after Accept, or on a later visit when the stored choice is Accept. A project never registers Tag Manager itself, since a second `useScriptGoogleTagManager()` loads it at once; it sends its own events with `useCookiesDialog().pushDataLayer(event)`, which drops them until the visitor has accepted. A project whose layout mounts CookiesDialog sets a test id in its browser suite's server environment, as the layer's own suite does (`test/browser/serve.mjs`), and answers the request for `gtm.js` with `otherOrigins.answer()` in the tests that accept: the other-origin guard then fails any test in which Google is asked for something before an Accept. `/cookies` in the playground shows a first visit.

## Confirming an action

`useConfirm().confirm({ label, description, onConfirm })` asks before an action, in the dialog that `<ConfirmDialogHost />` (mounted once, in the layout) renders. It answers:

- `true` once `onConfirm` succeeded and the dialog has closed;
- `false` after a cancel: Cancel, the close button, Escape or a click outside. While `onConfirm` runs none of these closes the dialog;
- nothing yet after `onConfirm` threw: the dialog stays open with the error, which takes focus, until a retry succeeds (`true`) or the user cancels (`false`);
- `false` at once while another confirmation is open, or without a mounted host.

## Icons in an SPA

An icon reaches the page in one of two ways. Either it is in the client bundle, the icon data that ships with the app's JavaScript, or the browser asks for it while the page runs. The client bundle holds three things: the layer's `bundledIcons` (in `app/utils/icons.ts`), the icons in the project's own `icon.clientBundle.icons`, and every icon name that `@nuxt/icon`'s scan finds in a `.vue`, `.jsx`, `.tsx`, Markdown or YAML file of the project or of one of its layers. The scan does not read `.ts` files, and it cannot know a name that is built while the app runs.

An icon outside the bundle is asked for from the provider. The layer sets no provider, so `@nuxt/icon` chooses one: `'iconify'` when `ssr` is off for the whole app, for a static build and for `nuxt generate`, and `'server'` otherwise.

- With `'server'`, the browser asks the project's own server, which reads the icon from the collections the project installed. This works on any host that runs the app's Nitro server, such as Netlify. An app that renders on the server gets this provider by default.
- With `'iconify'`, the browser asks Iconify's API at `api.iconify.design`. Where the app's Content Security Policy does not allow that host, as in the Academy and the Auditor, the icon stays blank and the browser console shows `[Icon] failed to load icon`. A Cardan app should not depend on this provider either way: it tells a third party which pages a visitor opens.

What a pure SPA (`ssr: false` for the whole app) needs depends on where it is hosted:

- **On a host with a server**, such as Netlify, the SPA sets `icon: { provider: 'server' }` in its `nuxt.config.ts`. An icon outside the bundle then comes from its own server. cardan-auditor-nuxt does this.
- **On a static host without a server**, such as a static build served next to the API, there is nothing to ask, so the SPA sets `icon: { provider: 'none' }` and every icon the app shows must be in the client bundle. Without that setting `@nuxt/icon` picks `'iconify'` for the static build, and the browser asks `api.iconify.design` for every icon outside the bundle; the `'server'` provider asks the app's own `/api/_nuxt_icon`, which a static host does not have and which, next to a Laravel API, lands on Laravel. With `'none'` the browser never asks anyone for an icon. An icon name that only appears in a `.ts` file, such as the items of a menu in a composable or a map from a status to its icon, goes in the project's `icon.clientBundle.icons`. So does every icon whose name is built from a value, such as `` `material-symbols:${type}` ``: list each name it can become. A name in a template, even inside a ternary, is found by the scan and needs no entry.

What `'none'` does with an icon that is not in the bundle: the icon's element is on the page but empty, with no width, so nothing shows in its place, and the browser console has the warning `` [Icon] failed to load icon `<name>` ``. A screen reader notices nothing, since icons are hidden from it; an icon-only control keeps its `aria-label` but shows no symbol. It is a warning, not an error, so the browser suite's console guard (`withConsole()`), which counts errors and hydration warnings, does not fail a test on it. A missing icon is therefore caught before it ships by a copy of `test/icons.test.ts` for the project's `app/` folder, and by looking at the page. The layer's browser suite pins this behaviour on a static build of `test/fixtures/static-app` (`test/browser/static/`), which `serve({ static: true })` builds as `nuxt generate` does and serves as a static host does; a static SPA's own suite can do the same.

The bundle may be 256 kB (the layer's `sizeLimitKb`); the build warns above three quarters of that and fails above it. The layer's own components keep every icon they can show in a `.vue` file or in `bundledIcons`, and a test in the layer (`test/icons.test.ts`) fails when an icon is named only in a `.ts` file. A project can copy that test for its own `app/` folder.

The same applies to a project's vitest suite: an icon outside the bundle is fetched from Iconify's API over the network during the test, which fails offline and, with the console guard, fails the test as soon as the request does.

## A static SPA under a strict CSP

A static SPA is an app with `ssr: false`, built with `nuxt generate` and served as files, without a Nitro server, such as a frontend on the same host as its API. Its Content Security Policy comes from that server, not from Nuxt. When the policy has `script-src 'self'` and no `'unsafe-inline'`, every inline script in the built HTML needs its own hash in `script-src`, or the browser refuses it and the app does not start at all.

Every HTML file such a build writes (`index.html`, `200.html`, `404.html` and the folder of each route) is the same empty shell, with these inline scripts:

| Script                                                                                         | From                                                                                                           | What to do                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `<script type="importmap">` with `#entry`                                                      | Nuxt's `experimental.entryImportMap`, on by default. It names the entry chunk, so it changes with every build. | Turn it off: `experimental: { entryImportMap: false }`. It is an inline script under `script-src` like any other.                                                                                                                                                                                                                                            |
| The color-mode script, which sets the `light-mode` or `dark-mode` class before the first paint | The layer's `@nuxtjs/color-mode`, which has no option to leave it out                                          | A hash. It is the same in every build and changes only with color-mode's version or its options, which the layer sets.                                                                                                                                                                                                                                       |
| `window.__NUXT__={};window.__NUXT__.config=…`                                                  | Nuxt, always                                                                                                   | A hash, per build. It holds `runtimeConfig.public` and `app.buildId`, a new id for every build, so its hash changes with every build, and with any public setting. On a static host the runtime config is fixed when the app is built: a `NUXT_PUBLIC_*` variable counts at build time only, so staging and production differ when their public settings do. |
| `<script type="application/json" id="__NUXT_DATA__">`                                          | Nuxt                                                                                                           | Nothing: data, never run, so outside the policy.                                                                                                                                                                                                                                                                                                             |

Nothing else in the shell needs a source: it has no `<style>` element, no `style` attribute and no event handler attribute, so `script-src-attr 'none'` holds. The layer's only other inline script, AppSidebar's hint with `collapsible`, is written only into server-rendered HTML. While it runs, the app adds styles of its own, such as the icons' CSS, so `style-src` needs `'unsafe-inline'`; with `style-src 'self'` alone every page of the playground reports violations. `connect-src 'self'` is enough with the icon provider `'none'` (see "Icons in an SPA") and without a `gtmId` for CookiesDialog.

The hashes are computed by the app's own build, after `nuxt generate`, every time, and handed to the server with the files; they are never committed. A step that writes them:

```js
// scripts/csp-hashes.mjs, run after `nuxt generate`
import { createHash } from 'node:crypto';
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = '.output/public';
const hashes = new Set();
for (const file of globSync('**/*.html', { cwd: dir })) {
  const html = readFileSync(join(dir, file), 'utf8');
  for (const [, attrs, body] of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/g,
  )) {
    if (/\bsrc=|type="application\/json"/.test(attrs)) continue;
    hashes.add(
      `'sha256-${createHash('sha256').update(body).digest('base64')}'`,
    );
  }
}
// Outside the public folder, for the server's configuration
writeFileSync('.output/csp-script-hashes.txt', [...hashes].join(' '));
```

With the import map off, a build has two hashes. `script-src` is then `'self'` followed by them. The layer's browser suite pins all of this on a static build of `test/fixtures/static-app` (`test/browser/static/csp.spec.ts`): the build inlines just the two scripts that run, the page starts under the policy with their hashes in light and dark mode without a violation, and it does not start without them. A static SPA's own suite can test its build the same way.

On a static host, VideoPlayer gets no title and no size: its route `/_cardan/video/…` does not exist there, and the host answers it with the app's `200.html`. A thumbnail through `@nuxt/image`'s default provider fails the same way, since `/_ipx/…` is a server route too.

## What a project installs

The layer does not install the packages below. A missing one only shows in a production build: there the layer is a copy without `node_modules`, while in development and tests the checkout next to the project resolves every import. The projects' CI job builds for production too, so it shows there before a deploy. Keep each within the version range of the layer's `package.json`.

Every project needs the modules the layer registers, `@vueuse/core`, and the two icon collections of the bundled icons:

```bash
pnpm add \
  @nuxt/eslint \
  @nuxt/fonts \
  @nuxt/icon \
  @nuxtjs/color-mode \
  @nuxtjs/i18n \
  @vueuse/nuxt \
  @vueuse/core \
  @iconify-json/material-symbols \
  @iconify-json/svg-spinners
```

A project that uses one of these components also needs its packages. The two modules at the end also go in the project's `modules` in `nuxt.config.ts`.

```bash
# FileInput
pnpm add compressorjs

# MarkdownPreview
pnpm add markdown-it @mdit/plugin-attrs highlight.js

# MarkdownEditor
pnpm add @tiptap/core @tiptap/vue-3 @tiptap/pm @tiptap/starter-kit @tiptap/extension-table @tiptap/extension-code-block prosemirror-markdown markdown-it @mdit/plugin-attrs highlight.js

# DatePicker
pnpm add @vuepic/vue-datepicker date-fns

# VideoPlayer, or a video link in MarkdownPreview
pnpm add @nuxt/image

# CookiesDialog
pnpm add @nuxt/scripts
```

The auth layer's `nuxt-auth-sanctum` is the same case; see its README.

FileInput loads compressorjs only once an image is chosen, in a chunk of its own, but the build still resolves it, so a project that uses FileInput installs it even for `mode="document"` alone.

# Upgrading Cardan UI

This guide is for developers of projects that extend the layer. Each section says what a project must do or check for a release: new tokens for its `main.css`, renamed props or classes, modules or CSP hosts. The components read their design tokens from the project's own `main.css`, a copy of the template in [`app/assets/css/main.css`](app/assets/css/main.css), so a token a release adds has to be pasted there.

A release that needs nothing from projects has a one-line section that says so; what it changed is in the playground's changelog ([`.playground/pages/changelog.vue`](.playground/pages/changelog.vue)). The newest minor is at the top. Within a minor, its own notes come first, by topic, and its patch releases follow, newest first. The projects are kept up to date, so the file only holds the five most recent releases that ask something of them, with the one-line sections in between: each release that asks something removes the notes older than that. Older notes are in the history of this file (`git log -p MIGRATION.md`).

## Upgrading to 2.10

New: **a version in `extends`**. Every release has a tag, and production builds with the one a project pins: `github:cardan-a11y/cardan-ui#2.10.0`, and `github:cardan-a11y/cardan-ui/auth#2.10.0` where it extends the auth layer, always the same version. Development and tests keep `../cardan-ui`. A `layer-ref` in the project's `ci.yml` goes: CI reads the pin.

Fixed in the template: **code keeps its size in the production build**. The minifier strips the repeated name in `font-family: monospace, monospace`, so production showed code at 13px in text of the default size. In its `main.css`, each of the five projects changes the rule `:where(code, kbd, samp, pre)` to `font-family: monospace, serif`.

Changed: **a Callout without a `color` is `default`**, the grey notice with its info icon and the hidden word "Notice", where it was `accent`; so is `:::callout` without a colour, or with an unknown one, in MarkdownPreview and MarkdownEditor. `default` is another name for `blue`, which keeps working. Check: one that should stay `accent` gets `color="accent"`, in a stored markdown text too. Every `<Callout>` in the five projects sets a colour; cardan-support-nuxt has eight `::callout` blocks without one in `content/docs/`, which turn grey.

Changed: **an `accent` Callout has an icon**, a lamp. Check: one that should have none, such as a quote, gets `:icon="false"`. cardan-all-access-nuxt has two without an icon, in `AuditRequestDialog.vue` (the quote) and `ProductAddDialog.vue`.

Changed: **MarkdownPreview renders its text as Vue nodes**, no longer through `v-html`. The elements, classes and attributes are the same, but for one wrapper: next to a video or a callout the text stood in a `<div class="markdown-chunk">` and now stands directly in the root, as in any other text. Nothing to do: none of the five projects styles or queries `.markdown-chunk`.

Removed: **`trusted` on MarkdownPreview**, which let raw HTML, every `{…}` attribute and an image from any host through. Raw HTML in markdown always shows as text now. Nothing to do: none of the five projects sets it. HTML the team wrote, such as a CMS field, goes in Prose's `trusted-html`; an image from a host of the project's own needs that host in `cardan.markdownImageHosts`.

New, optional: **`cardanAuth.changePasswordPage`** (Auth UI), the path of the page where a signed-in user changes the password. `/forgot-password` and `/reset-password` show a visitor who is signed in a notice in place of the form, and link to that page; without the setting the link is left out. Set it in `app/app.config.ts`: the Academy `/account/password`, the Auditor and All-Access `/account/security`. Nothing else to do: no project replaces these two pages.

Changed: **the number challenge of ConfirmDialog is a spin button**. Its field has the role `spinbutton`, where it was `textbox`: a test that finds it by role changes that.

Changed: **`confirm()` of `useConfirm()` stays pending after a failed action**, until a retry succeeds (`true`) or the user cancels (`false`), and the dialog cannot be closed while the action runs. Check: code that waits for `false` after a failure.

New in the auth layer: **`/unreachable`**, which a page for signed-in users shows in place of the login page when the API does not answer. Nothing to do for a project with nuxt-auth-sanctum's guards. Check: a guard or page of your own that sends a guest elsewhere reads `useAuth().isIdentityUnknown` first, and a project has no page of its own at that path.

Changed in the auth layer: **`sanctum:logout` also fires when a session has ended**, once, during use or at the next page load, and before another user replaces the one in a tab. Check: a listener only clears what the app keeps of a user, and does not navigate. A test that fakes an ended session gets the clean-up too.

New in the auth layer: **a tab that comes back asks the API who is signed in**, one request to `sanctum.endpoints.user` per return. Check: the payload has a `uid` or an `id`; without either, a changed e-mail address counts as another user. A browser test that fakes the API answers that request.

Removed: **`vue-axe`, `vitest-axe`, `@mdit/plugin-mark` and `@vueuse/integrations`** from the layer's dependencies. A project removes the first three from its `package.json`, and keeps `@vueuse/integrations` only when its own code imports it, as cardan-auditor-nuxt's does.

New, for a project's token test: **`checkLayerSelectors()`** (`#layer-test/tokens`), which fails on a selector that names a class of the layer, **`checkNames()`** (`#layer-test/names`), which fails on a component, composable or util that replaces a layer one, and **`checkReview()`** (`#layer-test/review`), which fails on a `REVIEW.md` that repeats the shared review base. `node ../cardan-ui/test/layer-selectors.mjs --init test/layer-selectors.json` writes the first baseline of the selectors a project has, which can only shrink. cardan-cms-nuxt's `test/tokens.test.ts` has all three calls.

### 2.10.4

Removed: **`sort()`**, the util that sorted an array in place by a dotted path. An array's own `toSorted()` with a comparator replaces it. Only cardan-auditor-nuxt called it, once, in `AuditReportFlatView.vue`: it replaces that call before it moves its pin. Nothing to do for the other projects.

### 2.10.3

Removed in the auth layer: **`enabled` on MfaSettings**. It reads the user payload's `mfa_enabled`, as it did without the prop. Only cardan-auditor-nuxt set it, for its API's `2fa-status`, and Auditor API sends `mfa_enabled` now: it drops the prop before it moves its pin. Nothing to do for the other projects.

New, optional: **an `end` slot on Switch**, for a Tooltip beside it. cardan-auditor-nuxt can move the Tooltips it lines up with a Switch by hand (AuditForm, FindingForm, DefaultFindingForm) into it. What the user must know before using the switch stays in `instruction`.

### 2.10.2

2.10.2 needs nothing from projects. See changelog for details.

### 2.10.1

2.10.1 needs nothing from projects. See changelog for details.

## Upgrading to 2.9

### 2.9.3

Fixed in the template: **a key has a text colour of its own**. `:where(kbd)` has a background but took its text colour from around it, so a key in a selected quiz answer was white on white. A project adds one line to that rule in its `main.css`; all five have the old rule:

```css
:where(kbd) {
  color: var(--color-text);
  /* the rest of the rule stays */
}
```

New: **callouts in MarkdownPreview and MarkdownEditor**, without `trusted`: the lines between `:::callout{color="orange"}` and `:::` are a Callout, in cardan-support-nuxt's notation. The colour is `accent` (the default), `blue`, `green`, `orange` or `red`, and the only attribute. MarkdownEditor shows a callout and keeps its notation; it has no button for one. `removeMarkdown()` leaves its lines of colons out. Nothing to do. Check: a stored text that already has these lines, which showed as text, now shows a Callout.

### 2.9.2

New: **`usePagedList(key, request, options)`**, the page, the page size and the reload of a list that a Laravel API pages, on `useAsyncData()`. The request is the project's own: it gets `{ page, per_page }` for its query and returns the API's `{ data, meta }`. Another page loads that page; another page size, or a change in `watch`, loads page 1, each with one request. The playground's `/table` shows it. Nothing to do. cardan-auditor-nuxt's paged lists (`ClientList.vue`, `ProjectList.vue`, `pages/client/[clientId]/index.vue` and the others) can drop their `page` ref, `handlePageChange()` and reload for it, with a writable `computed` on `userPrefs.value.per_page` as `perPage` (a `toRef()` on `userPrefs.value` would keep the old object after `resetUserPrefs()`).

Changed in the template: **code has the size of the text around it**. A bare `monospace` made `<code>`, `<kbd>`, `<samp>` and `<pre>` 13px in text of the default size, while they inherited any size a parent set (18px in 18px text), and the monospace font differs per browser and system (Menlo is 11% larger than Hanken Grotesk at the same size, Courier 8% smaller). They now always inherit the size and get the x-height of the text. To get it, a project copies two things into its `main.css`: `--font-x-height: 0.49;` next to `--font-family` (Hanken Grotesk's; another font has another value), and the rule `:where(code, kbd, samp, pre) { font-family: monospace, serif; font-size-adjust: var(--font-x-height); }`. Code in text of the default size grows from 13px to the text's x-height, so check a tight spot, such as a table cell. Code whose size was set, or inherited from text of a set size, shrinks where the monospace font has the larger x-height (about 10% with Menlo), so check small code too, such as a `<pre>` at `--font-size-xs`. Without them code looks as it did. A project that copied `font-family: monospace, monospace`, as this section first said, changes it to `monospace, serif`: the production build strips the repeated name.

Fixed: **code in a table cell keeps its words whole** in Prose and MarkdownPreview, where a narrow column broke `description` in the middle. The column is now as wide as its longest word of code, as it is for text. Nothing to do. Check: a table in Prose with a very long word of code, such as a URL, at 320px, since Prose gives a table no scroll area of its own (MarkdownPreview does).

Changed: **a password confirmation the user cancels shows no error**. `withPasswordConfirmation()` still rethrows the 423, now marked, and `useConfirm()`, `useErrorMessage()` and `useApiAction()` show nothing for it, where they showed the API's "Password confirmation required.". A `catch` of your own can ask `isCancelled(error)`. Nothing to do.

Changed in the auth layer: **OrganizationInvitationAccept shows the first and the last name side by side** with `name-fields="split"`, as ProfileForm does. Nothing to do.

Changed in the auth layer: **its own `usePagedList(endpoint, filters)` is `useEndpointList()`**, on the base layer's composable, which takes over the name. OrganizationUsersTable and OrganizationInvitationsTable behave as before. No project calls it, so nothing to do.

### 2.9.1

Changed: **MarkdownEditor is a rich text field on Tiptap**, in place of md-editor-v3's source editor with a preview. The text shows formatted, as MarkdownPreview renders it; typing markdown (`## `, `- `, `**bold**`, a backtick) formats it, and the toolbar is the layer's: an APG toolbar of Buttons, one tab stop. `v-model` is still the markdown, and a text nobody edited is emitted unchanged; an edit rewrites only the block it is in, in one notation (`-` for a bullet, `*` and `**` for italic and bold). Its props, `label` slot, `blur` and `focusEditor()` are as they were, but for one. It now renders through FormField, as Input and Textarea do: the label is a `<label>`, the error stands above the instruction, an attribute on the component with a text or number value (`aria-label`, `data-*`) goes to the textbox and `class` and `style` to the field, while a listener such as `@keydown` is not passed on (`blur` is its one event), and it takes `name` (the value in a native form post), `readonly`, `show-invalid`, `aria-describedby` and the `end` slot. A disabled editor has no tab stop, its toolbar included. Only cardan-auditor-nuxt uses the component. A project that does:

1. Replaces the package: `pnpm remove md-editor-v3` and `pnpm add @tiptap/core @tiptap/vue-3 @tiptap/pm @tiptap/starter-kit @tiptap/extension-table @tiptap/extension-code-block prosemirror-markdown`. `highlight.js` stays: MarkdownPreview and the editor's code blocks use it. A project whose tests mount the editor from the sibling checkout needs no `inline` entry: `cardanVitestConfig()` inlines `@tiptap/vue-3` as it did md-editor-v3.
2. Removes the `preview` prop where it passes one: there is no preview pane and no fullscreen button, the text is the preview.
3. Removes styles of its own on md-editor-v3's classes (`.md-editor…`) and on `.markdown-editor-label`, which is gone: the label is FormField's, and the `label` slot stands under it, as Textarea's does. The editor needs a name: a `label` (with `hide-label` where the page shows none) or an `aria-label` on the component; cardan-auditor-nuxt's `MarkdownWrapper.vue` passes neither, so its textbox has no name, and its `.markdown-editor .label` rule matches nothing.
4. Checks its page-level shortcuts against the editor's keymap, which the playground lists on its own page, `/markdown-editor`. The editor binds nothing to Option (Alt) with a letter, with Enter or with an arrow up or down, nor to Tab, and does not act on a key the page has cancelled: a shortcut bound on `window` that cancels its `keydown` runs and types nothing. Tab and Shift+Tab always leave the text, so the Ctrl+M (Alt+Shift+M) mode of 2.9 is gone; a list item is indented with Ctrl/Cmd+] and the toolbar (on a German, French or Belgian layout, where the brackets need AltGr, which the editor leaves to the page, with the toolbar only).

Changed: **`useComboBoxStatus()` is `useStatusMessage()`**, the status text that ComboBox and MarkdownEditor share: said, and out of the page again after 3 seconds. No project calls it.

New: **Button's `tooltip-text`**, a short text in the button's tooltip while it is available, shown on hover and on focus and read as its description: the shortcut of a toolbar button. With `tooltip-is-name` the text starts with the name of an icon-only button and is shown only, not read as the description; the shortcut then goes in `aria-keyshortcuts`. `disabled-tooltip-text` still says why a button is unavailable. Nothing to do.

New: **`cardanAuth.mfaRequiredNotice`**, off by default: `MfaSettings` shows a notice in place of the disable and reset button for an account that must keep MFA. Projects need do nothing; cardan-auditor-nuxt sets `mfaRequiredNotice: true`.

New: **`--app-nav-display`**, which AppShell sets beside `--app-sidebar-display`: `none` below `sidebar-beside`, `initial` from it, and in the `stacked` layout too when it is given `sidebar-beside` (without it, `stacked` sets none of the variables, as before). What the menu replaces reads `display: var(--app-nav-display, flex)`, with the display of its own as the fallback. cardan-cms-nuxt and cardan-auditor-nuxt, whose stacked header nav reads `--app-sidebar-display` with a width of their own, read `--app-nav-display` instead and set it in place of `--app-sidebar-display` on their shell class, `none` below their width and `initial` from it, next to `--app-menu-display`. Other projects need do nothing.

New: **MobileMenu's `--mobile-menu-padding-inline-inner`, `--mobile-menu-padding-block` and `--mobile-menu-gap`**, on a class of the project's own on the menu: the content's padding at the dialog's edge (0.25rem at most by default, the room for a focus ring), its block padding (one or two values, 4rem by default) and the space between its parts (none by default). A project that sets `padding` or `gap` on the layer's `.dialog-content` in a MobileMenu sets these instead: cardan-auditor-nuxt's main menu (`AppSidebarLeft.vue`), filter menus (`main.css`, which also drops its own offset of `.close-button` for the layer's 1.25rem) and criteria menus. Other projects need do nothing.

New: **AppSidebar's `--app-sidebar-padding-block-start` and `--app-sidebar-padding-block-end`**, each falling back to `--app-sidebar-padding-block`. cardan-support-nuxt sets them in place of its `.app-sidebar > .app-sidebar-content` rule. Other projects need do nothing.

Fixed: **a `topbar` MenuList's Popover lines up with its links**: its trigger reaches into the `inline` list's gap by its padding, so `--menu-list-gap` is the same between every item. cardan-auditor-nuxt's header nav sets `--menu-list-gap: var(--space-xxxl)` in place of its margins on `.menu-list-item` and `.popover-wrapper`. Other projects need do nothing.

Fixed: **a `sidebar` Button's icon changes colour with its text on hover**, not after it. cardan-auditor-nuxt drops its `transition-duration: 0s` on `.menu-list-item .iconify`. Nothing else to do.

Fixed: **a MobileMenu whose button cannot take focus back gives it to the AppShell**: after a close because its button was hidden, and when it is unmounted while open (cardan-auditor-nuxt's `MobileToolbar.vue`, cardan-all-access-nuxt's header `start` slot). The first Tab reached nothing; now it reaches the skip link. Nothing to do.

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

New: **browser helpers for three more criteria**, in `test/browser/helpers.ts`: `focusObscuredBy()` tells what covers the focused element entirely (WCAG 2.4.11), with no list of sticky parts, and passes a cover that is gone within a second, such as a popup closing as focus leaves it; `setTextSpacing()` sets the four values of 1.4.12; `cutOffAfter()` names the text a change cuts off in a box that clips, for text spacing and for a viewport of half the size (1.4.4); `sideScroll()` is how far the page scrolls sideways. The layer's `test/browser/wcag.spec.ts` runs them over every playground and auth page. Nothing to do: a project that wants them in its own sweep follows that spec.

Changed: **the Tooltip trigger and Switch are 24px targets**. The Tooltip's button has `padding: 0.25rem` and `margin: -0.25rem` (and a minimum of 1.5rem each way) in place of the invisible `::after` around it: an icon of 16px sits where it sat, and its focus ring too. Check a project rule that sets the padding or a margin of `.tooltip-trigger-button`: with a padding of its own it also sets `margin: 0`, or the button overlaps its neighbour by 4px (cardan-auditor-nuxt's TooltipChip does; cardan-cms-nuxt's TableTooltip sets neither). Switch's button is at least 1.5rem high, about 2px more than it was with a one-line label.

Changed: **the template's secondary text, `--color-grey-text`, is softer**, so it stands apart from the body text: `var(--cardan-warm-grey)` (`#5b544c`, a grey with the beige-sand hue) in light mode instead of `--cardan-body-grey`, and `var(--cardan-dark-text-67)` (`#aeaeae`) in dark mode instead of `--cardan-dark-text-secondary` (`#e8e8e3`), which the template no longer has. It keeps 4.5:1 on every surface the layer puts text on. A project pastes the two new primitives into its `main.css`, points `--color-grey-text` at them in both modes, and drops `--cardan-dark-text-secondary` once nothing else reads it. Until then it keeps its darker grey, which passes as well; cardan-cms-nuxt already has the dark value and the earlier light one, `--cardan-body-77` (`#59565d`). The contrast check in `test/browser/helpers.ts` (`contrastPairs()`) now also checks the text tokens on `--color-grey-bg` and `--color-grey-light`. A project's own suite runs these pairs against its `main.css` at its next layer update.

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

Changed: **grey text never sits on a tint**, EmptyMessage's included: an EmptyMessage goes on a regular card (`--color-card-bg`). The contrast check (`contrastPairs()` in `test/browser/helpers.ts`) no longer pairs `--color-grey-text` with every `--color-*-bg` tint, as it did since 2.7.3, when EmptyMessage kept its grey on a tint. A project's contrast test may then report a listed known failure of that pair as passing: take it out of the list. Move an EmptyMessage that sits on a tint onto a regular card, or set `--empty-message-color: var(--color-text)` on that tint.

Removed: **`--color-secondary-hover`** leaves the template: no component reads it since Button's secondary variant hovers on a mix of `--color-grey-light` and `--color-black`. Nothing to do; a project may delete it from both modes of its `main.css`.

New: **the contrast check covers every `--color-*` token**. `contrastPairs()` in `test/browser/helpers.ts` also checks `--color-accent-text-hover` on the page and card backgrounds, text on `--color-secondary` (AuthPage's frame) and on `--color-ghost-hover-bg`, white on `--color-green` (Button's green variant), `--color-green` and `--color-black` as graphics on the page and card backgrounds, and `--color-red` on `--color-input-bg` (InputError's underline). `unpairedTokens(mainCss)` names a declared `--color-*` token that is in no pair and not in `contrastExceptions` (the translucent overlays, the categorical solids, `--color-scheme`). Nothing to do: the five projects' `main.css` passes the new pairs in both modes. A project that wants the completeness check runs `unpairedTokens()` on its own `main.css`, as the layer's `test/tokens.test.ts` does; it names `--color-secondary-hover` until the project deletes that token, and a token of the project's own until it is in a pair or in the `exceptions` it passes.

### 2.8.2

New: **quotes with a source, figures with a caption and keyboard keys in MarkdownPreview**, without `trusted`: a quote whose last paragraph starts with `-- ` is a `<figure>` with that line as its source, an image alone in its paragraph with a title (`![alt](src "caption")`) is a `<figure>` with the title as caption, and `[[Ctrl]]` is a `<kbd>`. Stored content changes only where a quote already ends in a paragraph that starts with `-- `, or a text has `[[…]]` that is not a link: those render as a source and a key now.

Changed: **quotes are upright, in medium weight, with their marks around the whole quote**, and MarkdownPreview no longer styles a quote itself: it takes the template's `:where(blockquote)`. A project replaces the `:where(blockquote)` block in its `main.css` with this one (cardan-auditor-nuxt, cardan-all-access-nuxt, cardan-cms-nuxt and cardan-support-nuxt have the old block; cardan-academy-nuxt adds it). MarkdownPreview's keys take the template's `:where(kbd)`: cardan-academy-nuxt and cardan-cms-nuxt add that block, from the template, too.

```css
:where(blockquote) {
  margin: 0;
  border-inline-start: 3px solid var(--color-grey-light);
  padding-inline-start: 1.35em;
  quotes: '“' '”';
  font-weight: var(--font-weight-medium);

  > p {
    margin-block-start: 0;
    text-wrap: balance;
    hanging-punctuation: first last;
  }

  > p:first-child::before,
  > :is(ul, ol):first-child > li:first-child::before {
    content: open-quote;
  }

  > p:last-child::after,
  > :is(ul, ol):last-child > li:last-child::after {
    content: close-quote;
  }
}
```

Check: a `<blockquote>` of the project's own that is no quote, such as a saved answer, now gets the border and medium weight; its own class resets them (cardan-academy-nuxt's ExamPractical).

Changed: **list markers are Body grey** in the `main.css` template: a bullet and a number take `--color-grey-text`, a number in medium weight, where a bullet took the text's color and a number the accent. A project copies the two rules into its `main.css`:

```css
:where(ul) > li::marker {
  color: var(--color-grey-text);
}

:where(ol) > li::marker {
  color: var(--color-grey-text);
  font-weight: var(--font-weight-medium);
  font-variant-numeric: tabular-nums;
}
```

New: **Prose, one spacing rhythm for running text**. `<Prose>` spaces its children only above an element that follows another, in em: `0.35em` between list items, `1.25em` between paragraphs and other blocks, `0.75em` of a heading under it and `2em` of a heading above it, so the first and last child never add to the padding of a card, dialog or page. A `section` that starts with a heading is part of the flow. `font-size` sets the text's size, `as` the element or component it renders as (`:as="ContentRenderer"` for Nuxt Content). `trusted-html` takes the text as an HTML string in place of the slot, unsanitised, for a CMS field the team wrote. The playground's `/prose` shows it.

Changed: **MarkdownPreview takes the same rhythm**: the space under a heading is now `0.75em` of the heading, list items are `0.35em` apart, and a MarkdownPreview right after a heading in Prose is that heading's text. A project removes the spacing it set on running text itself, on the branch that takes this release:

- cardan-auditor-nuxt: `AuditReportIntro` renders in `<Prose font-size="lg">` with a `section` per part, and the `h2` margins of `.report-main-text` go; the first- and last-child resets on `.cardan-markdown-preview` in `main.css`, `ActivityMapper` and `CommentCard` go.
- cardan-academy-nuxt: the table's bottom margin in `main.css` goes where it only served running text; check the chapter, quiz and exam pages and `QuizAnswer`'s explanation at 320px.
- cardan-support-nuxt: the site-wide heading margins in `main.css` go, `ArticleMarkdown` renders `ContentRenderer` as Prose, and its accordion margin goes; check the changelog pages.
- cardan-cms-nuxt: `PageBlockColumns` and `PageBlockFixedScroll` render their text in Prose and drop their first- and last-child resets.
- cardan-all-access-nuxt: `ResultExplanationDialog`'s first-child reset goes if its text is in Prose.

Changed: **MarkdownPreview has no `md` default for `font-size`**: without the prop it takes the size around it, as Prose does, so a MarkdownPreview in `<Prose font-size="lg">` is `lg` without repeating it. Both set `--prose-font-size`; `--markdown-preview-font-size` is gone. A project checks each block MarkdownPreview without `font-size` (cardan-auditor-nuxt and cardan-academy-nuxt have them): where the text around it is not `md` and the Markdown should be, it gets `font-size="md"`; inside Prose the repeated size goes.

### 2.8.1

Changed: **the template's grey for borders and icons, `--color-grey-graphic`, is warmer**, as `--color-grey-text` became in 2.8: `var(--cardan-warm-grey-60)` (`#857b6f`, the warm grey's hue at the old lightness) in light mode and `var(--cardan-dark-text-50)` (`#7f7f7f`, a neutral grey) in dark mode, both instead of `--cardan-body-60` (`#7e7c81`), which the template no longer has. Each keeps 3:1 on the page, card and white surfaces, as before. A project pastes the two new primitives into its `main.css`, points `--color-grey-graphic` at them in both modes, and drops `--cardan-body-60` once nothing else reads it. Until then it keeps the cooler grey, which passes as well.

```css
--cardan-warm-grey-60: #857b6f;
--cardan-dark-text-50: #7f7f7f;
```

## Upgrading to 2.7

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

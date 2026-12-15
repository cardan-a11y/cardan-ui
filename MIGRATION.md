# Upgrading Cardan UI

This guide is for developers of projects that extend the layer. Each section says what a project must do or check for a release: new tokens for its `main.css`, renamed props or classes, modules or CSP hosts. The components read their design tokens from the project's own `main.css`, a copy of the template in [`app/assets/main.css`](app/assets/main.css), so a token a release adds has to be pasted there.

A release that needs nothing from projects has a one-line section that says so; what it changed is in the playground's changelog ([`.playground/pages/changelog.vue`](.playground/pages/changelog.vue)). The newest minor is at the top. Within a minor, its own notes come first, by topic, and its patch releases follow, newest first. The projects are kept up to date, so the file only holds the five most recent releases that ask something of them, with the one-line sections in between: each release that asks something removes the notes older than that. Older notes are in the history of this file (`git log -p MIGRATION.md`).

## Upgrading to 2.9

New: **the flow tokens `--flow-xxs` to `--flow-xxl`** (0.125em to 2em), the space between text and what belongs to it. The form components, Prose, MarkdownPreview and the auth and MFA screens read them, without a fallback: paste the block under `--size-xxxs` from the template into the project's `main.css`. A project rule that spaces text against its own text (a label, a heading, an intro) uses them too, in place of a rem value.

Changed: **the spacing around text follows its font size.** The labels, instructions and errors of the form components are 0.5 to 1px tighter at 14px and 12px; the small legends of LanguageSelect and ThemeSelect are 6px from their options (was 8px), and a RadioGroup's legend 12px (was 8px), as CheckboxGroup's. In the auth and MFA screens a heading is 0.75em from its text (was 1.5rem in MfaSetup), an intro 2em from its form (was 2.5rem), the onboarding dialog's text 20px from what follows (was 24px) and the recovery codes' description 20px from the heading above (was 16px). ConfirmDialog's error is 17.5px from the text above (was 16px), and PricingCard's title and description margins follow the card's font size. Check: a screenshot test of a form, a sign-in page or a dialog.

Changed: **DatePicker shows the reader's language's short date** (`15-03-2026` in Dutch, `15/03/2026` in English) in place of `yyyy-MM-dd`. A form still posts `yyyy-MM-dd` under its `name`, from a hidden input, and a `formats.input` of the project's own stays what is shown and posted, so `FormData` and the API need nothing. Check: a test that fills or reads the visible input in `yyyy-MM-dd` uses the language's format (All-Access's planner test).

Changed: **a Button in Prose stands further from the text around it**: `2em` (`--prose-gap-control`, `--flow-xxl`) above a Button that follows a block of text, in the button's em, and above the block after it, in that block's, in place of the paragraph gap of `1.25em`. The `link` variant, text without a box, keeps the paragraph gap. Under a heading a Button keeps the heading's gap, and a heading after it the space before a section. A project that added a margin of its own to a button in running text removes it.

New: **ButtonGroup**, a wrapping row of buttons with its own CSS: `align` (`start`, `end`, `between`), `grow` (the buttons share the width) and `stack` (full-width buttons in a column in a container narrower than 30rem), a `group` only with an `aria-label` or `aria-labelledby`, its gap in `--button-group-gap` (`var(--size-xs)` by default). MfaSettings and CookiesDialog use it and no longer carry the class `button-group`, so their buttons keep their row in a project whose `main.css` lacks `:where(.button-group)` (cardan-all-access-nuxt's MfaSettings stacked them). Check: a project rule on `.mfa-settings .button-group` or `.cookies-dialog .button-group` moves to `.mfa-settings-actions` or `.cookies-dialog-buttons`; none of the five has one. Nothing else to do: the template's `:where(.button-group)` stays until every project's own button rows use ButtonGroup.

New: **the `fieldset` reset is part of the template's base reset**, as cardan-academy-nuxt and cardan-cms-nuxt each wrote it. cardan-all-access-nuxt, cardan-auditor-nuxt and cardan-support-nuxt paste it into their `main.css`, next to `:where(figure)`:

```css
:where(fieldset) {
  border: none;
  padding: 0;
  margin-inline: 0;
}
```

New: **the helper-class check**, `checkClasses()` in `test/tokens.ts`, next to `checkTokens()`. It fails when a `main.css` lacks a rule of `TEMPLATE_RULES`, the rules the layer's components rely on besides the tokens (`.visuallyhidden`, `box-sizing: border-box` on `*` and its pseudo-elements, the `button` reset's `font` and `color`, the `ul`/`ol[role='list']` reset and the `fieldset` reset), and when the `main.css` styles a class that a layer component's template uses, other than `.visuallyhidden`: a component that relies on it, or a project's global class that restyles a layer component. A project's look goes through the tokens and a component's custom properties instead, and the space around a component through a class of the project's own on it. A project runs it in its `test:layer` suite, next to its token test:

```ts
import {
  checkClasses,
  describeClassCheck,
  reachableFiles,
} from '#layer-test/tokens';

it('has the template rules and restyles no class of a layer component it uses', () => {
  const sources = [join(layer, 'app'), join(layer, 'auth')];
  const result = checkClasses({
    mainCss: join(project, 'app/assets/main.css'),
    sources,
    reachable: reachableFiles(join(project, 'app'), sources),
  });

  expect(describeClassCheck(result, layer)).toBe('');
});
```

What it reports for each project's `main.css` on `origin/main`, against the components it uses:

- cardan-all-access-nuxt: the `fieldset` reset; `.auth-page-content` (delete it: its value is AuthPage's default now).
- cardan-auditor-nuxt: the `fieldset` reset; `.auth-page-content` (set `--auth-page-min-height: calc(100svh - var(--app-header-height) - 6rem)` instead); `.auth-page`'s `margin-block` (on the layout's element around the page instead); `.empty-message`'s and `.error-message`'s margins and `.card:has(table)`'s `max-width` (on a class of the project's own where each is used).
- cardan-academy-nuxt: `.auth-page-content` (delete it); `.auth-page`'s `padding-inline` (on the layout's element around the page); `.video-player`'s `margin-block-end` (on a class of its own where it is used).
- cardan-support-nuxt: the `fieldset` reset.
- cardan-cms-nuxt: nothing.

Changed: **AuthPage sets its own minimum height**, `--auth-page-min-height`, by default `calc(100svh - var(--app-header-height) - 5rem)`: the frame is centred in the viewport without a rule of the app's. An app no longer defines `.auth-page-content`; one whose layout has more around the frame sets the custom property in its `main.css`. An app's own `.auth-page-content { min-height }` ties with the frame's rule, so the stylesheets' order decides which applies: cardan-all-access-nuxt and cardan-academy-nuxt delete theirs, whose value is the default, and cardan-auditor-nuxt replaces its 6rem with the custom property, as the list above says.

Changed: **PricingCard's title class is `pricing-card-title`** (was `title-wrapper`), so a project's global `.title-wrapper` (cardan-auditor-nuxt has one) no longer restyles it. None of the projects styles the old class inside a PricingCard. **MarkdownEditor's label class is `markdown-editor-label`** (was `label`, which the template's `.label` rule reached): cardan-auditor-nuxt's MarkdownWrapper renames `.markdown-editor .label` to `.markdown-editor .markdown-editor-label`, or its label loses its `0.25rem` margin.

New: **PageHeader and SectionHeader**, the title row of a page and of a section, in place of the projects' own components and of `.section-topbar` and `.title-wrapper`. PageHeader is the page's `h1`: `title` (or a `title` slot), `icon`, `lang`, a `before` slot above the title, the description in the default slot (grey, at most 67ch), an `actions` slot on the title's top edge that goes under the title when the row has no room, `divider` and `focusable` (`tabindex="-1"` on the `h1`, and `focus()`). SectionHeader is an `h2` to `h6` from the required `level`, sized `xl`, `lg` or `md` by it unless `font-size` says otherwise, with `icon`, a `chip` slot beside the heading and an `actions` slot. On both the heading has no margin, attributes reach the heading (`id`, `aria-live`) and `class` and `style` the wrapper, and the header owns the space under it, `--page-header-gap` (`var(--flow-xl)`) or `--section-header-gap` (`var(--flow-lg)`), taking the top margin off what follows. Both are new custom properties with a default, not template tokens: nothing to copy into `main.css`. Nothing changes until a project uses them: a project's own `PageHeader.vue` shadows the layer's while it exists, and the classes keep working. Each project moves over on its own branch, for a later layer release:

- cardan-all-access-nuxt: delete `app/components/page/PageHeader.vue`. Its uses keep `title`, `lang`, `focusable` and the `before`, `actions` and default slots; the `status` slot (the appointment page's `AppointmentStatusChip`) goes into `before`. A `.section-heading` `h2` or `h3` becomes `<SectionHeader :level>` with its `id`; the class leaves `main.css`, and rows such as `.results-card-header` and `.product-monitor-header` become a SectionHeader with `actions`.
- cardan-academy-nuxt: delete `app/components/PageHeader.vue`. Its `h1` always had `tabindex="-1"`: add `focusable` where a page calls `focus()` (`organization/settings.vue`, the checkout). `description` (the prop and the slot) moves to the default slot, `divider` stays; `catalog/index.vue`'s rule on `.page-header.page-header--divider` moves to a class of its own on the component. A `.main-content-title` `h1` (the cart, the checkout pages, the quiz, the course chapter, closing and exam pages) becomes a PageHeader with `focusable` where it had `tabindex="-1"`, and the class leaves `main.css`; rows such as `.checkout-participant-heading` and `.exam-overview-head` become a SectionHeader. In `my-progress.vue` the Chip leaves the `h2`, into SectionHeader's `chip` slot.
- cardan-auditor-nuxt: `.section-topbar` and `.title-wrapper` leave `main.css`, with their overrides in `AuditToolsList`, `AuditTechnologiesList`, `FileList`, `AuditCriteria`, the sample page, `profile.vue`, `user.vue` and `team.vue`, and the copies `.dashboard-topbar` (`Dashboard`) and `.finding-topbar` (`FindingListItem`). A list page's `h1` with its icon and `aria-live="polite"` becomes `<PageHeader :icon aria-live="polite">` (the spinner while loading is the `icon`); a section's row becomes a SectionHeader, its `.button-group` the `actions` slot. Its `.section-topbar h1` is `--font-size-lg`; PageHeader's title is `--font-size-xxxl`, as in the other projects, so the list pages' titles grow: check them in a screenshot.
- cardan-support-nuxt: `.section-topbar` (with `.subtitle`, which becomes PageHeader's description) and `.title-wrapper` leave `main.css`, with the override in `HealthStatusCards`; the docs, status and home pages and `ChangelogList` use the components.
- cardan-cms-nuxt: `AuditorPricingCard`'s Chip leaves its heading, into SectionHeader's `chip` slot with its `hTag` as `level`.

New: **DetailsList and DetailsItem**, a list of labels with their values, in place of the projects' `.details-list`, `.definition-list` and per-component `dl` classes. DetailsList is a `dl` with no layout prop: each pair stacked (the term above the value) and two columns, the terms lined up, from a list width of 20em in its own font size (320px at `md`), by a container query; it takes its container's full width. `font-size` (`md` by default) sizes the values, the terms are one step smaller, grey (`--color-grey-text`) and medium, and a value wraps anywhere. DetailsItem is one pair, a `div` with a `dt` and a `dd`: `term` (or a `term` slot), the value as its content, `icon` before the term and `term-hidden` for a term only screen readers read. `--details-list-gap` (`var(--flow-lg)`) and `--details-list-column-gap` (`var(--flow-xl)`) are new custom properties with a default, not template tokens: nothing to copy into `main.css`. Nothing changes until a project uses them; each moves over on its own branch, for a later layer release. A `dl` that drops a wrapper `div` per pair (`<template v-for>` around a `dt` and a `dd`) gets one DetailsItem per pair; a `dt` with `.visuallyhidden` becomes `term-hidden`.

- cardan-all-access-nuxt: `.details-list`, `.details-term` and `.details-value` leave `main.css`; their uses (`AppointmentPlannerConfirm`, the appointment, audit, product, monitor and `organization/ai` pages) become DetailsList, one DetailsItem per `div`. Those lists were always stacked: from 320px wide they are columns now, so check them in a screenshot. `ProductCard`'s pairs, stacked several to a row, stay its own layout: its `dl` keeps `product-card-details` with its grid, plus the `display: grid` and `margin: 0` it had from `.details-list`, and its `div`s become DetailsItem children, `product-card-place-row` a class on the last one.
- cardan-auditor-nuxt: `.definition-list` leaves `main.css`. `AuditDetails`' `.audit-details-list`, `SampleDetails`' `.sample-details-list`, `TeamDetails`' and `DefaultFindingDialog`'s `.definition-list`, `UserDetails`' `.details-list`, `AuditReportDetails`' `.audit-report-details-list`, the client page's `.client-details-list` and the crawler test page's `.definition-list` become DetailsList, their rules gone (`TeamDetails`' `white-space: pre-wrap` moves to a class on the value that needs it). The small lists of `CrawlerDetails`, `SampleStats` and `FindingMetaCard` become `<DetailsList font-size="sm">`, `TeamContact`'s `font-size="xs"` with `icon` and `term-hidden` in place of the icon and `.visuallyhidden` in its `dt`s; these were always columns and stack in a container under 20em (280px at `sm`, 240px at `xs`). `FindingChips` is a row of chips, not this layout: it keeps its own class, without `role="list"` on its `dl`. `DashboardCard` and `DashboardCardRank` (a count at the row's end), `AuditReview`, `TeamPlanDetails`, `ShortcutsList`, `ActivityListItem`, `UserSecurity` and `AuditTitle` are other patterns and keep their own `dl`.
- cardan-academy-nuxt: delete the unused `.definition-list` from `main.css`.
- cardan-support-nuxt: `HealthStatusCards`' load figures become `<DetailsList font-size="xs">`, its `dl` rules gone.
- cardan-cms-nuxt: nothing.

New: **RowList and RowListItem**, a list of rows with a line between them, in place of All-Access's `.row-list` and the lists every project drew its own lines for, with a border, an `hr` or a `div` per row. RowList is a `ul` (`is="ol"` for an `ol`) with `role="list"` and no markers. `lines="between"` (the default) draws a line between the rows only and takes the space off above the first row and under the last, for a list in a Card or under a heading; `lines="all"` also draws one above the first row and under the last, with the rows' space inside them, for a list on its own on the page. The line is 1px in `--card-border-color` in every project: lines in `--color-grey-bg` or `--color-grey-light` take that colour. RowListItem is an `li` whose parts sit side by side (the first at the start, the last at the end) and wrap under each other; a row whose parts stack wraps them in one element of its own. `--row-list-padding` (a row's block padding, `var(--size-xs)`) and `--row-list-gap` (between a row's parts, `var(--size-xs) var(--size-lg)`) are new custom properties with a default, not template tokens: nothing to copy into `main.css`; a list with other values sets them on a class of its own. RowList is the one way to put lines between the items of a list: no `.divided` class, no Divider per item. Nothing changes until a project uses them; each moves over on its own branch, for a later layer release.

- cardan-all-access-nuxt: `.row-list` and `.row-list-item` leave `main.css`. `AuditRows` and `AppointmentRows` become `<RowList is="ol">`, their `:first-child` and `:last-child` rules gone (`between` does that), their row's grid on one element inside each RowListItem, `--row-list-padding: 1rem` on their class. The monitor's results pages (`.result-page-tests` on `results/pages/[page].vue`, the pages list of `results/tests/[test].vue`) and `ResultTestList`'s `.result-tests` drew a line above every row, the first included: they become `<RowList lines="all">` (`ResultTestList` with `--row-list-padding: 1rem` and `--row-list-gap: 0.75rem 2rem`; its counts are centred on the row now, not at its top, so check it in a screenshot). `ResultOccurrencesDialog`'s `.result-occurrences-list` keeps its own `ol`: its numbers, which `start` carries across pages, are content, and RowList shows no markers.
- cardan-auditor-nuxt: `UserNotificationsAccordion`'s list becomes `<RowList lines="all">`, its `.notification-item` border rules gone. `UserNotificationsList`'s `.notifications-list` becomes a RowList, its `.notification-item` border gone; the selected row hid the lines around it, which a RowList keeps: its grey background stays on `.notification-item-content`, so check it in a screenshot. `FindingList` without `card` becomes a RowList and its `.hr-between-findings` goes (`--row-list-padding: 1.25rem` on its class keeps about the space it had); with `card` it stays a list of cards with a gap. `ActivityList` is a timeline of cards, not rows: it keeps its own `ol`, and the `hr` inside `ActivityListItem` is the Divider issue's.
- cardan-academy-nuxt: `checkout/participants.vue`'s `.checkout-participants` becomes `<RowList is="ol">` with `--row-list-padding: 1.5rem` on its class, each participant's grid on one element inside its RowListItem; the line under the last participant goes, the form's gap holds the actions. `CatalogCourseContent`'s `.catalog-content-lessons` becomes `<RowList lines="all">` with `--row-list-padding: 0` (the Accordion's trigger has its own). `CourseNav`'s lessons and exams, with an `hr` between each, become a RowList each, `--row-list-padding: 0`; the `hr`s between its sections (lessons, quizzes, exams, the closing page) are the Divider issue's.
- cardan-support-nuxt: `SearchDialog`'s `.search-results-list` becomes a RowList, the `hr` in each `.search-result` and its `:last-of-type` rule gone; `--row-list-padding` on its class keeps the space between results.
- cardan-cms-nuxt: `StatamicSearch`'s `.results-list` becomes `<RowList lines="all">`, the `div.hr` at the top of each result and its rule gone.

New: **NavTabs**, links to pages that look like Tabs, in place of All-Access's `.tab-line` and the Auditor's `nav` of `variant="tab"` Buttons. It is a `nav` named by its required `label`, with a `ul role="list"` of Button links: no tab roles, no arrow keys, every enabled link a stop of the Tab key. `items` takes `label`, `to` and optionally `icon`, `disabled` (dimmed, no href, not a Tab stop: a page that is not there yet) and `exact`. An item is current on its own page (`aria-current="page"`) and, without `exact`, also on the pages under its path (`aria-current="true"`, as Button with `:exact="false"`): an overview whose path starts the others' (`/products/12` beside `/products/12/monitor`) takes `exact: true`, or it is current on all of them. `variant`, `size`, `font-size`, `icon-size` and `color` look as on Tabs, from one stylesheet the two share. NavTabs calls `useSkipPast()` itself: the page's content after it goes in a SkipTarget, and the project's own `useTemplateRef`/`useSkipPast()` around its nav goes. Tabs gets an optional `#label="{ tab }"` slot, NavTabs the same `#label="{ item }"`, which takes the place of the icon and label inside the tab, such as a Chip with a count; without it nothing changes (Tabs renders as in 2.8, so no tab may have the value `label`). New custom properties with a default, for both, set on a class of the project's own on the component, nothing to copy into `main.css`: `--tabs-gap` (the row's gap, from `size`), `--tabs-padding-block` (`0 0.65rem`), `--tabs-line-width` (1px in `default`, 2px in `minimal`), `--tabs-line-color` (`--color-grey-bg`) and `--tabs-current-font-weight` (medium). Button's `tab` variant stays until 3.0. Nothing changes until a project uses NavTabs; each moves over on its own branch, for a later layer release.

- cardan-all-access-nuxt: `ProductTabs` and `PartnerTabs` become `<NavTabs variant="minimal" font-size="md">` with their items (ProductTabs' Overview with `exact: true`; PartnerTabs' `soon` items `disabled`), and `.tab-line`, `.tab-line-list` and `.tab-line-link` leave `main.css` and the CSS line of `.claude/rules/screens.md`. What differs from `minimal`, set on `.product-tabs` and `.partner-tabs`: `--tabs-gap: 0.25rem 1.5rem`, `--tabs-padding-block: 0.5rem`, `--tabs-line-width: 1.5px`, `--tabs-line-color: var(--card-border-color)`, `--tabs-current-font-weight: var(--font-weight-semibold)`, and the `margin-block-end: 1.5rem` the tab line had. One difference is no property: the tab line drew its line under the whole row (a `box-shadow` on the `nav`), `minimal` draws it under each tab only; `variant="default"` keeps the line under the row, with the same properties. Check both in a screenshot and pick one. The Monitor tab is now current on the monitor's results pages (`aria-current="true"`), where the tab line marked no tab.
- cardan-auditor-nuxt: `pages/user.vue`'s `.user-profile-nav` becomes `<NavTabs :label="$t('user.settings')">` with its three items and their icons (Account, `/user`, with `exact: true`), its own `useSkipPast()` and the `.user-profile-nav` and `.user-profile-links` rules gone; the skip target of the pages under it stays. It takes the look of the Tabs in `UserPreferences` (`default`, `sm`) in place of the `tab` Buttons' rounded, accent-coloured current tab: check it in a screenshot. The counts in the labels of `DashboardAuditsDue`, `report/[reportAuditId]/sample` and `audit-url/[auditUrlId]` ("Pages (12)") may move into the `#label` slot as a Chip; nothing requires it.
- cardan-academy-nuxt, cardan-support-nuxt, cardan-cms-nuxt: nothing; none has a row of links to pages as tabs.

New: **Button `stretched`**, for a card or a table cell that is one link, in place of the template's `clickable-card`, All-Access's `.clickable-cell` and the Auditor's `.cell-with-link`. A Button link (`to` or `href`) with `stretched` gives up its own `position: relative`, and its `::after` covers its nearest positioned ancestor, so a click anywhere on it follows the link. A Card with one inside notices it with `:has()`, no prop: it turns `--color-white` on hover, the link's area takes the card's radius and border, the focus ring goes around the whole card (forced colors too, as the `::after`'s outline, only while focused), and any other link, button or field in it is lifted above the link with `position: relative` and `z-index: 1` in a `:where()`, so it keeps its own click without `clickable-card-control`. A `th` or `td` with one inside a Table positions itself, so the link covers that cell and not the row, with its ring drawn inside the cell. The link goes inside the heading, so the heading's text is its name: `<h3><Button :to label variant="link" stretched /></h3>`. Text the link covers cannot be selected with the pointer, as with the classes. In development a stretched link that covers neither a Card nor a table cell warns. The `NuxtLink`s these patterns needed become Buttons, and their lint exceptions and comments go. A positioned element after the link inside the card sits above its `::after`, so a press on it is not the link's: give it `pointer-events: none` when it is decoration. The template's `clickable-card` block stays until All-Access and Support have moved; a project removes it from its own `main.css` once it no longer uses it. Each project moves over on its own branch, for a later layer release:

- cardan-all-access-nuxt: `ProductCard`, `AuditList` and `SelfServiceTile` drop `clickable-card`, `clickable-card-link` and `clickable-card-control` (ProductCard's "Turn on monitoring" Button needs no class now) and their `NuxtLink` becomes `<Button variant="link" stretched>`; SelfServiceTile's link is not in a heading, so its title becomes one, or its link stays its name as it is. `partner/CustomerTable`'s `th.clickable-cell` loses the class and its `NuxtLink class="clickable-cell-link"` becomes a stretched Button; the cell's `min-inline-size: 10rem` and `overflow-wrap: anywhere` move to a class of its own, and `test/partner/customers.test.ts` finds the link by its role and name, not by `th.clickable-cell a.clickable-cell-link`. The `.clickable-cell` and `clickable-card` blocks leave `main.css`, the four `NuxtLink` exceptions (TheLogo's stays) and the `clickable-cell` mention leave `.claude/rules/screens.md`, and `products.md` names Button `stretched` in place of `clickable-card`.
- cardan-auditor-nuxt: the six `.cell-with-link` cells (`AuditTable`, `ProjectTable` twice, `ClientTable`, `AuditCriteriaTable`, `AuditReviewTable`) lose the class and their `NuxtLink` becomes `<Button variant="link" stretched>`; `min-width: 240px` and `overflow-wrap: anywhere` move to a class of the cells' own (`.title`, `.name`, `.client` are there already), and `.cell-with-link` leaves `main.css`. AuditCriteriaTable's `title` on the cell stays where it is.
- cardan-academy-nuxt: `CourseCard`, `CourseGroupCard`, `CatalogCard`, `UserCourseProgressCard` and `my-progress.vue`'s total card build it by hand on a `div` or `article`; each becomes a `<Card>` (with `is="article"` where it is one) with a stretched Button in its heading, and its own `position: relative`, `::after`, hover and `:has(:focus-visible)` rules go. CourseCard and CourseGroupCard put the heading inside the link: the link moves into the heading. The total card's link has no heading: its text stays the link's name. Their images and padding differ from Card's: set `padding-block`/`padding-inline` on Card and check each in a screenshot, in both modes.
- cardan-support-nuxt: `LinkCard` drops `clickable-card` and `clickable-card-link` for a stretched Button in its heading, and its own `:has(.clickable-card-link:focus-visible)` rules go, since the Card draws the ring; then `clickable-card` leaves `main.css`.
- cardan-cms-nuxt: `ArticleCard` and `ServiceCard` become a Card with a stretched Button in the heading, and their `.card-link::after`, hover and focus rules go. ArticleCard's `.card-image` is positioned and after the link, which is why its `::after` has `z-index: 1`: with the layer's link it gets `pointer-events: none`. ServiceCard becomes `<Card is="li">`; its external link's own `target` and "opens in a new window" text go, since Button adds both for an address on another origin; its outline on `:focus-within` and hover becomes the Card's ring and hover; its `outline` variant (the CTA card, which has no link) stays as it is.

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

### 2.8.3

Changed: **on a touch screen Button's `sidebar` and `topbar` variants underline the current page only**, with the 1.5px line a mouse gets; every label was underlined there, the current page with 3px. Check: a project rule that removes the underline of a `sidebar` Button's `.button-text` now ties with the layer's rule for the current page (`.button-variant--sidebar.router-link-exact-active .button-text`), so the order of the stylesheets decides. cardan-academy-nuxt's CourseNavLink has one: look at the course navigation on a phone, and give the rule the current page's class too if the current chapter is underlined. Nothing to do for the other projects.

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

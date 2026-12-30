<script setup lang="ts">
useHead({ title: 'Changelog' });
</script>

<template>
  <div class="demo-page changelog-page">
    <p class="demo-eyebrow">Start</p>
    <h1>Changelog</h1>
    <p class="demo-lead">
      Release notes for new features and bug fixes. What a project must do for a
      release is in <code>MIGRATION.md</code>.
    </p>

    <ChangelogReleases>
      <ChangelogEntry v="2.10.3" date="2026-12-28">
        <p>
          Switch takes a control beside it, such as a Tooltip. MfaSettings has
          no
          <code>enabled</code> prop any more: remove it where a project passes
          it (MIGRATION.md, 2.10.3).
        </p>

        <h3>New features</h3>
        <ul>
          <li>
            <strong>Switch</strong>: an <code>end</code> slot for a control
            beside it, such as a Tooltip with optional help. What the user must
            know before using the switch stays in <code>instruction</code>,
            which describes it
          </li>
        </ul>

        <h3>Improvements</h3>
        <ul>
          <li>
            <strong>MfaSettings</strong>: in the auth layer, it has no
            <code>enabled</code> prop any more. Whether MFA is on comes from the
            user payload's <code>mfa_enabled</code> (MIGRATION.md, 2.10.3)
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.10.2" date="2026-12-28">
        <p>
          The error page's link back no longer leads to the page that was
          refused.
        </p>

        <h3>Fixes</h3>
        <ul>
          <li>
            <strong>Error page</strong>: in a client-only app, a page that
            middleware refuses on the first load no longer gets a "Back to the
            previous page" that leads to the refused page itself. The link goes
            to the previous page of the site, or home when there is none
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.10.1" date="2026-12-28">
        <p>
          Two fixes to alignment and spacing, in DetailsList and AccountMenu.
        </p>

        <h3>Fixes</h3>
        <ul>
          <li>
            <strong>DetailsList</strong>: in columns, a term starts at the top
            of its value. It shared the value's baseline, which put it at the
            bottom of a value that is an image, such as a logo
          </li>
          <li>
            <strong>AccountMenu</strong>: in the auth layer, the space between
            the name and the <code>after-name</code> slot follows the font size
            of the slot's text
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.10.0" date="2026-12-24">
        <p>
          Releases have a version tag that a project pins the layer to, the auth
          layer tells an API that does not answer apart from a guest, and
          MarkdownPreview renders Vue nodes instead of <code>v-html</code>. A
          Callout without a color is now grey and MarkdownPreview lost its
          <code>trusted</code> prop: a project follows MIGRATION.md, 2.10.
        </p>

        <h3>New features</h3>
        <ul>
          <li>
            <strong>Version tags</strong>: releases have a version tag, and a
            project pins the layer to one:
            <code>github:cardan-a11y/cardan-ui#2.10.0</code> (README)
          </li>
          <li>
            <strong>Unreachable page</strong>: in the auth layer,
            <code>/unreachable</code> says the app cannot be reached, with "Try
            again", in place of the login page when the API does not answer who
            the user is. <code>useAuth().isIdentityUnknown</code> tells that
            apart from a guest
          </li>
          <li>
            <strong>Returning tab</strong>: in the auth layer, a tab that comes
            back asks who is signed in, so it no longer shows one user while its
            requests run in the session of another. Another user gets the app's
            start page
          </li>
          <li>
            <strong>Password pages</strong>: in the auth layer,
            <code>/forgot-password</code> and <code>/reset-password</code> tell
            a visitor who is signed in so, with a sign-out that stays on the
            page and a link to <code>cardanAuth.changePasswordPage</code>
          </li>
          <li>
            <strong>Timeouts</strong>: the auth layer's settings
            <code>cardanAuth.identityTimeout</code> (10 seconds) and
            <code>cardanAuth.signInTimeout</code> (30 seconds), the time a
            request for the user and a sign-in, password or MFA request may take
          </li>
          <li>
            <strong>LoadingStatus</strong>: in the auth layer, a loading text in
            a live region that is on the page before its text
          </li>
          <li>
            <strong>Callout</strong>: <code>color="default"</code>, also in the
            notation in markdown, is the grey notice; <code>blue</code> keeps
            working. The notation takes an icon in place of the color's own:
            <code>:::callout{icon="material-symbols:lock-outline"}</code>
          </li>
          <li>
            <strong>Checks for a project's tests</strong>:
            <code>checkLayerSelectors()</code> fails on CSS that names a class
            of the layer, <code>checkNames()</code> on a component, composable
            or util with the name of a layer one, and
            <code>checkReview()</code> on a REVIEW.md that repeats the shared
            review base
          </li>
          <li>
            <strong>Claude Code plugin</strong>: a style snapshot that names the
            elements a CSS change altered, one shared review base, and shorter
            guidelines
          </li>
        </ul>

        <h3>Improvements</h3>
        <ul>
          <li>
            <strong>Callout</strong>: without a <code>color</code> it is
            <code>default</code>, the grey notice, where it was
            <code>accent</code>. An <code>accent</code> Callout has an icon, a
            lamp, which <code>:icon="false"</code> removes (MIGRATION.md, 2.10)
          </li>
          <li>
            <strong>MarkdownPreview</strong>: it renders its text as Vue nodes,
            not through <code>v-html</code>, and has no
            <code>trusted</code> prop any more. HTML the team wrote goes in
            Prose's <code>trusted-html</code> (MIGRATION.md, 2.10)
          </li>
          <li>
            <strong>ConfirmDialog</strong>: the dialog, also from
            <code>useConfirm()</code>, cannot be closed while its action runs.
            When the action fails, it stays open with focus on the error, and
            <code>confirm()</code> waits for a retry or a cancel. Its number
            challenge is a SpinButton, and a wrong number says so
          </li>
          <li>
            <strong>Ended session</strong>: in the auth layer,
            <code>sanctum:logout</code> also fires, once, for a session that has
            ended, so the next user of the tab finds nothing of the previous one
          </li>
          <li>
            <strong>MFA settings</strong>: in the auth layer, they say what may
            have happened when a change gets no answer
          </li>
          <li>
            <strong>PasswordConfirmationDialog</strong>: in the auth layer, a
            shorter text
          </li>
          <li>
            <strong>Dependencies</strong>: the latest versions, except
            TypeScript. <code>vue-axe</code>, <code>vitest-axe</code>,
            <code>@mdit/plugin-mark</code> and
            <code>@vueuse/integrations</code> are gone
          </li>
        </ul>

        <h3>Fixes</h3>
        <ul>
          <li>
            <strong>Focus in Safari</strong>: focus goes back to the button that
            opened a Dialog or MobileMenu after it closes
          </li>
          <li>
            <strong>MarkdownEditor</strong>: it keeps a link, bold, italic,
            struck or marked text around inline code, where an edit dropped it.
            It writes what the writer saw: text that markdown would read as
            syntax is escaped, a typed <code>:::callout</code> included, and a
            line break in a heading or a table cell becomes a space. Ctrl/Cmd+K
            opens the link dialog only where the Link button is available
          </li>
          <li>
            <strong>Redirects from the API</strong>: in the auth layer, one no
            longer counts as success, so the forms do not report a reset link
            that was never sent or a password that was never changed
          </li>
          <li>
            <strong>Language of the first page</strong>: in the auth layer, the
            first page waits for the language of the profile, so its title and
            messages are in that language
          </li>
          <li>
            <strong>Loading messages</strong>: in the auth layer, they are
            announced to a screen reader, and so is a member or an organization
            that was not found
          </li>
          <li>
            <strong>Invitation token</strong>: in the auth layer, it stays out
            of <code>?redirect=</code>, also when the address is written in
            capitals
          </li>
          <li>
            <strong>Code in main.css</strong>: code in the template keeps the
            size of the text around it in the production build (MIGRATION.md,
            2.10)
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.9.3" date="2026-12-24">
        <ul>
          <li>
            New
            <ul>
              <li>
                Callouts in MarkdownPreview and MarkdownEditor, without
                <code>trusted</code>: the lines between
                <code>:::callout{color="orange"}</code> and <code>:::</code> are
                a Callout, in the notation of Nuxt Content. The editor shows the
                same box with text to edit and keeps the notation; it has no
                button for a callout. <code>removeMarkdown()</code> leaves the
                lines of colons out. The playground's <code>/markdown</code> and
                <code>/markdown-editor</code> show it.
              </li>
              <li>
                The cardan Claude Code plugin: a
                <code>cardan:accessibility</code>
                skill with the accessibility rules that automated tests do not
                catch, which the guidelines point to.
              </li>
            </ul>
          </li>
          <li>
            Fixed
            <ul>
              <li>
                A key (<code>&lt;kbd&gt;</code>) in the <code>main.css</code>
                template has a text color of its own, where it took the color
                around it and was white on white in a selected quiz answer
                (MIGRATION.md, 2.9.3).
              </li>
              <li>
                Wide content in a Callout, such as a table or a line of code,
                stays inside its box.
              </li>
            </ul>
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.9.2" date="2026-12-22">
        <ul>
          <li>
            New
            <ul>
              <li>
                <code>usePagedList()</code>, the page, the page size and the
                reload of a list that a Laravel API pages, with the project's
                own request: one request per change, only the last answer kept,
                and the rows stay while another page loads. The playground's
                <code>/table</code> shows it.
              </li>
              <li>
                <code>useQueryFilters()</code>, a list's filters and page number
                in the address, so its link can be shared and Back returns to
                the filters before. <code>queryParam</code> names the kinds of
                parameter: a string, a number, a boolean or a list. The
                playground's <code>/table</code> shows it with
                <code>usePagedList()</code>.
              </li>
              <li>
                <code>isCancelled(error)</code>, whether a request failed
                because the user cancelled a step of it, and
                <code>markCancelled(error)</code>, which marks such an error.
              </li>
              <li>
                Auth layer: a <code>loading</code> prop on AuthPage, which shows
                only a spinner in the frame until the content is there.
              </li>
            </ul>
          </li>
          <li>
            Changed
            <ul>
              <li>
                Code, keys and sample output in the
                <code>main.css</code> template have the size of the text around
                them, and its x-height in every browser's monospace font, with
                the new token <code>--font-x-height</code> (MIGRATION.md,
                2.9.2).
              </li>
              <li>
                Auth layer: OrganizationInvitationAccept shows the first and the
                last name side by side, as ProfileForm does; they stack on a
                narrow screen.
              </li>
              <li>
                Auth layer: the text of PasswordConfirmationDialog fits every
                action that asks for the password, where it named the
                multi-factor authentication settings.
              </li>
              <li>
                Auth layer: its own <code>usePagedList()</code> is
                <code>useEndpointList()</code>, on the base layer's composable.
              </li>
            </ul>
          </li>
          <li>
            Fixed
            <ul>
              <li>
                Cancelling the password confirmation of a request shows no error
                in a confirmation dialog, <code>useErrorMessage()</code> or
                <code>useApiAction()</code>, where the API's "Password
                confirmation required." appeared.
              </li>
              <li>
                Auth layer: the token of an invitation or a password reset stays
                out of <code>?redirect=</code>. The MFA setup no longer
                interrupts a sign-in page, the app's own
                <code>authPages</code> included, and an ended session keeps only
                the destination such a page already had.
              </li>
              <li>
                Auth layer: the title of OrganizationInvitationAccept no longer
                moves up once the link is checked.
              </li>
              <li>
                Auth layer: MfaCode's field is six digits wide in MfaChallenge
                too, and the submit button under it has the same width.
              </li>
              <li>
                Code in a table cell of Prose and MarkdownPreview keeps its
                words whole, where a narrow column broke them in the middle.
              </li>
            </ul>
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.9.1" date="2026-12-21">
        <ul>
          <li>
            New
            <ul>
              <li>
                A <code>tooltip-text</code> prop on Button, a short text in its
                tooltip while it is available, shown on hover and on focus and
                read as its description, such as a toolbar button's shortcut.
                With <code>tooltip-is-name</code> the text starts with the name
                of an icon-only button and is only shown, not read a second
                time. The playground's <code>/buttons</code> shows it.
              </li>
              <li>
                Auth layer: <code>cardanAuth.mfaRequiredNotice</code>, off by
                default. MfaSettings then shows a notice in place of the disable
                and reset button for an account that must keep MFA, for an API
                that refuses to remove its last factor.
              </li>
              <li>
                <code>--app-nav-display</code>, which AppShell sets beside
                <code>--app-sidebar-display</code> for what the menu replaces,
                in the <code>stacked</code> layout too when it is given
                <code>sidebar-beside</code>. MobileMenu takes
                <code>--mobile-menu-padding-inline-inner</code>,
                <code>--mobile-menu-padding-block</code> and
                <code>--mobile-menu-gap</code>, and AppSidebar
                <code>--app-sidebar-padding-block-start</code> and
                <code>-end</code>, so a project sets them in place of its own
                rules on the layer's classes. The playground's
                <code>/layout</code> and <code>/shell/stacked</code> show them.
              </li>
            </ul>
          </li>
          <li>
            Changed
            <ul>
              <li>
                MarkdownEditor is a rich text field on Tiptap, in place of
                md-editor-v3's source editor with a preview: the text shows
                formatted, as MarkdownPreview renders it, typing markdown
                formats it, and the toolbar is an APG toolbar of the layer's
                Buttons with its shortcuts in <code>aria-keyshortcuts</code>.
                <code>v-model</code> is still the markdown: a text nobody edited
                is emitted unchanged, and an edit rewrites only its own block. A
                link goes in through a Dialog, a code block has a Language
                select and its code is highlighted as in MarkdownPreview, and
                Tab and Shift+Tab always leave the text. It renders through
                FormField, as Input and Textarea do, and takes
                <code>name</code>, <code>readonly</code>,
                <code>show-invalid</code>, <code>aria-describedby</code> and the
                <code>end</code> slot; the <code>preview</code> prop is gone
                (MIGRATION.md, 2.9.1). The playground's new
                <code>/markdown-editor</code> shows it with its keymap.
              </li>
              <li>
                <code>useComboBoxStatus()</code> is
                <code>useStatusMessage()</code>, the status text ComboBox and
                MarkdownEditor share.
              </li>
            </ul>
          </li>
          <li>
            Fixed
            <ul>
              <li>
                A MobileMenu whose button cannot take focus back, because it was
                hidden or the menu was unmounted while open, gives focus to the
                AppShell, so the first Tab reaches the skip link instead of
                nothing.
              </li>
              <li>
                A <code>topbar</code> MenuList's Popover lines up with its
                links, so <code>--menu-list-gap</code> is the same between every
                item, and a <code>sidebar</code> Button's icon changes colour
                with its text on hover, not after it.
              </li>
              <li>
                Auth layer: the code field of MfaChallenge is as wide as its
                submit button, and LoginForm's "Use a different email address"
                is centred, as the links under the form are.
              </li>
            </ul>
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.9.0" date="2026-12-20">
        <ul>
          <li>
            New
            <ul>
              <li>
                AppShell's <code>sidebar-beside</code> also hides the menu
                button: a <code>&lt;MobileMenu shell&gt;</code> shows its button
                below that width only, and every MobileMenu closes when its
                button stops being displayed. An app with a width of its own
                sets <code>--app-sidebar-display</code> and
                <code>--app-menu-display</code> in one media query on its shell.
                MobileMenu's <code>trigger</code> slot also gets
                <code>isVisible</code> and the dialog's <code>id</code>, for the
                <code>aria-expanded</code> and <code>aria-controls</code> of a
                project's own button, and
                <code>--mobile-menu-nav-padding-inline</code> sets the padding
                of a <code>.mobile-nav</code> in its slot alone. The
                playground's <code>/dialog</code> and <code>/layout</code> show
                them.
              </li>
              <li>
                A <code>font-size</code> prop on Switch: <code>md</code> for a
                setting in a form on a page, with its instruction at
                <code>sm</code>; <code>sm</code> stays the default. The auth
                layer's OrganizationSettingsForm, OrganizationUserDetails and
                OrganizationOnboardingDialog set <code>md</code>. The
                playground's <code>/form</code> shows it.
              </li>
              <li>
                Auth layer: <code>layout="cards"</code> on ProfileForm, for an
                account page: two cards on the page's width, the details with
                the address first, then the picture with the language and the
                theme, and a <code>description</code> slot under the heading.
                The playground's <code>/auth/account</code> shows it in the
                All-Access tab.
              </li>
              <li>
                <code>removeMarkdown(text)</code>, the plain text of markdown
                for a page title or a meta description; a fenced code block goes
                with its code. The playground's <code>/markdown</code> shows it.
              </li>
              <li>
                A <code>framed-images</code> prop on MarkdownPreview, which
                gives every image in the text a frame of a fixed height, so
                nothing below it moves when it loads. A large image shrinks to
                fit and a small one keeps its own size. The playground's
                <code>/markdown</code> shows it.
              </li>
              <li>
                An <code>end</code> slot on FormField and DatePicker for a
                control beside the input, such as a Tooltip with help. It is
                centred on the input, also when the label wraps or an error
                shows under it, and follows the input in the focus order.
              </li>
              <li>
                ButtonGroup, a wrapping row of buttons with its own CSS, with
                <code>align</code>, <code>grow</code> and <code>stack</code>.
                MfaSettings and CookiesDialog use it, so their buttons stay in a
                row in a project without <code>.button-group</code>; AuthPage
                sets its own minimum height
                (<code>--auth-page-min-height</code>), PricingCard and
                MarkdownEditor name their classes after themselves, and the
                template's base reset has the <code>fieldset</code> reset. A new
                check, <code>checkClasses()</code>, fails on a
                <code>main.css</code> without <code>.visuallyhidden</code> or
                the reset, or that styles a class of a layer component
                (MIGRATION.md, 2.9). The playground's
                <code>/button-group</code> shows it.
              </li>
              <li>
                PageHeader and SectionHeader, the title row of a page and of a
                section, with the actions on the heading's top edge, a chip
                beside the heading and not in its name, and the space under the
                header owned by the component. Both take <code>font-size</code>,
                set on the heading itself, <code>icon-size</code>, a
                <code>chip</code> slot, <code>align-items</code> (<code
                  >center</code
                >
                centres the chip and the actions on the heading) and
                <code>focusable</code> with <code>focus()</code>; SectionHeader
                has a <code>before</code> slot for an anchor link and a
                description in its default slot,
                <code>--section-header-description-gap</code> under the heading
                and <code>--flow-xl</code> under the header then, so the
                description reads as the header's and not the content's. A
                project keeps its own title weight with a custom property. They
                replace the projects' own PageHeader components and
                <code>.section-topbar</code> and <code>.title-wrapper</code>,
                which the playground no longer has (MIGRATION.md, 2.9). The
                playground's <code>/page-header</code> shows them.
              </li>
              <li>
                DetailsList and DetailsItem, a list of labels with their values:
                stacked in a narrow container and two columns from a list width
                of 24em in its own font size (384px at <code>md</code>), with
                <code>font-size</code>, <code>term-color="grey"</code> for terms
                that are grey in columns too, <code>fit</code> for a list as
                wide as its content, an <code>icon</code> before the term,
                <code>--details-list-columns</code> and
                <code>--details-item-column</code> for one list in two halves,
                <code>term-hidden</code> for a term only screen readers read
                (with an icon, the icon stays beside the value at every width)
                and <code>values</code> for several values of one term, one
                <code>dd</code> each, with a <code>value</code> slot. They
                replace the projects' <code>.details-list</code> and
                <code>.definition-list</code>, which the playground no longer
                has (MIGRATION.md, 2.9). The playground's
                <code>/details-list</code> shows them.
              </li>
              <li>
                RowList and RowListItem, a list of rows with a 1px line in
                <code>--color-grey-light</code> between them, also in a Card
                with a coloured border: a <code>ul</code> or
                <code>ol</code> that stays a list without markers, with
                <code>lines="between"</code> for a list in a Card and
                <code>lines="all"</code> for one on its own, and rows whose
                parts wrap. They replace All-Access's <code>.row-list</code> and
                the lines each project drew with an <code>hr</code>, a
                <code>div</code> or a border per row (MIGRATION.md, 2.9). The
                playground's <code>/row-list</code> shows them.
              </li>
              <li>
                NavTabs, links to pages that look like Tabs: a
                <code>nav</code> with a list of links, the current page marked
                with <code>aria-current</code>, an item without
                <code>exact</code> also current on the pages under it, and the
                skip link passing it. Tabs and NavTabs share their CSS and its
                new custom properties (<code>--tabs-gap</code>,
                <code>--tabs-padding-block</code>,
                <code>--tabs-line-width</code>, <code>--tabs-line-color</code>,
                <code>--tabs-current-font-weight</code>). It replaces
                All-Access's <code>.tab-line</code> and the Auditor's
                <code>tab</code> Buttons (MIGRATION.md, 2.9). The playground's
                <code>/nav-tabs</code> shows it.
              </li>
              <li>
                Tabs' <code>#label="{ tab }"</code> slot, in place of a tab's
                icon and label, such as a Chip with a count; NavTabs has the
                same slot. Without it Tabs renders as before, but for a row that
                wraps: its lines are now 1rem apart (1.25rem at
                <code>md</code>), not the gap between its tabs. The playground's
                <code>/tabs</code> shows it.
              </li>
              <li>
                Button <code>stretched</code>, for a card or a table cell that
                is one link: the link in the heading covers its Card or cell, so
                a click anywhere follows it. A Card with one notices it by
                itself: one hover, the focus ring around the whole card, also in
                forced colors, a <code>link</code> link that reads as the title
                (no underline, also on hover: the card's background is the
                feedback), icons that let the click through, and any other
                control in it keeps its own click; a cell positions itself, so
                the link covers the cell and not the row. In development a
                stretched link elsewhere warns. Without
                <code>stretched</code> Button renders as before. It replaces
                <code>clickable-card</code>, All-Access's
                <code>.clickable-cell</code> and the Auditor's
                <code>.cell-with-link</code> (MIGRATION.md, 2.9). The
                playground's <code>/cards</code>, <code>/table</code> and
                <code>/buttons</code>
                show it.
              </li>
              <li>
                Divider, a line between two sections with the space around it as
                a prop, which draws its own line, 1px in
                <code>--color-grey-light</code>, also in forced colors:
                <code>size</code> from <code>xs</code> (0.5rem) to
                <code>xxl</code> (2rem), <code>size-start</code> and
                <code>size-end</code> for one side, <code>bleed</code> to reach
                the edges of a Card, Dialog, Popover, UserMenu, AppSidebar or
                MobileMenu (<code>--divider-bleed</code>), and
                <code>decorative</code> for a line that is only rhythm. With
                <code>collapse</code> a Divider that separates nothing, as the
                first or last element or right after another, is not drawn, so a
                parent puts <code>v-if</code> on its sections alone. The auth
                layer and the playground use it in place of their own
                <code>hr</code> margins and divider classes; AccountMenu's lines
                no longer sit inside its optional blocks (MIGRATION.md, 2.9).
                The playground's <code>/divider</code> shows it.
              </li>
              <li>
                AppShell's <code>layout</code>, the grid the header, the band,
                the sidebar, <code>main</code> and a footer sit in, in place of
                each project's own: <code>sidebar</code> (the sidebar at full
                height beside the rest), <code>centered</code> (the sidebar
                beside main in a centred box) or <code>stacked</code> (no
                sidebar), with <code>sidebar-beside</code> for the width from
                which the sidebar shows. The shell is at least as tall as the
                viewport and main takes what is left. Without it nothing changes
                (MIGRATION.md, 2.9). <code>/layout</code> and the
                <code>/shell</code> pages show it.
              </li>
              <li>
                AppBand, a bar under the header that sticks with it and sets its
                height as <code>--app-header-sticky-below</code> while it does,
                in place of the script each project copied.
              </li>
              <li>
                AppMain's <code>contained</code>, the content box: the page's
                content centred at most <code>--content-max-width</code> wide,
                with <code>--main-padding-inline</code> beside it and
                <code>--main-padding-block</code> above and below, three new
                tokens in the template. Without it AppMain renders as before
                (MIGRATION.md, 2.9).
              </li>
              <li>
                PageContainer, the same width and inline padding for each
                centred part of a page with full-width parts, which turns the
                box off with
                <code>definePageMeta({ fullWidth: true })</code>. The layout
                reads that with <code>usePageContained()</code>, which keeps the
                box for an error page on such a route.
                <code>/shell/full-width</code> shows it.
              </li>
              <li>
                <code>code</code> and <code>meta</code> in what
                <code>extractApiError()</code> answers: the first JSON:API
                error's <code>code</code> and <code>meta</code>, as the API sent
                them, so a page can act on why the API refused a request, such
                as an appointment slot that was taken in the meantime.
                ErrorMessage does not show them. The playground's
                <code>/form</code> describes them.
              </li>
            </ul>
          </li>
          <li>
            Changed
            <ul>
              <li>
                MobileMenu's <code>close-on-desktop</code> is off by default: a
                menu closes when its button stops being displayed, so the 1024px
                rule only closed a menu whose button still showed at another
                width. A menu whose button no rule hides sets it (MIGRATION.md,
                2.9).
              </li>
              <li>
                Breadcrumbs keeps <code>--space-md</code> under it, as
                PageHeader spaces itself, so a page's content, its loading state
                and its error start at the same height below the trail.
                <code>--breadcrumbs-gap</code> sets another distance, and a
                trail with <code>in-content</code> has none. A project removes
                its own margin on the block after the trail (MIGRATION.md, 2.9).
                The playground's <code>/breadcrumbs</code> shows it.
              </li>
              <li>
                A row header in a Table's body (<code>tbody th</code>) is medium
                (500) where it was semibold (600), so a date or a name that
                names its row stands out less against the cells beside it. The
                column headers stay semibold.
              </li>
              <li>
                The space scale <code>--space-xxs</code> to
                <code>--space-xxxxl</code> (0.25rem to 4rem, <code>md</code> is
                1rem) replaces <code>--size-*</code>. Every gap, margin and
                padding of the layer whose value is a step reads its token, also
                as the default of a component's own property, and nothing
                changes on screen. Divider and Spacer take a step by its name,
                so Spacer's <code>size</code> names each move one step up (1rem
                is <code>md</code>, the default is <code>lg</code>); Skeleton's
                <code>size</code> keeps its names and heights, and is typed.
                <code>checkSpace()</code> in <code>test/tokens.ts</code> fails
                on a plain rem value that equals a step, and
                <code>test/space-tokens.mjs</code> rewrites them in a project
                (MIGRATION.md, 2.9). The playground's
                <code>/typography</code> shows the steps.
              </li>
              <li>
                The <code>main.css</code> template is now
                <code>app/assets/css/main.css</code>, next to the layer's other
                stylesheets; each project moves its own copy to the same path
                (MIGRATION.md, 2.9).
              </li>
              <li>
                A ghost Button hovers to
                <code>--color-grey-light</code> (was
                <code>--color-grey-bg</code>), and a current ghost Button has no
                hover background, so its accent text never sits on the hover
                colour. ErrorMessage takes its outer space from
                <code>--error-message-margin-block</code> and
                <code>--error-message-margin-inline</code>, and DetailsList's
                <code>font-size</code> goes from <code>xxs</code> to
                <code>xl</code>.
              </li>
              <li>
                AppHeader and AppSidebar are the card colour
                (<code>--color-card-bg</code>). The header was
                <code>--color-white</code>, the sidebar had no background and
                showed the page; <code>--app-header-bg</code> and the new
                <code>--app-sidebar-bg</code> set another (MIGRATION.md, 2.9).
              </li>
              <li>
                Card's <code>padding-block</code> and
                <code>padding-inline</code> hold at every width. Under 480px a
                Card took 1.25rem and 1rem whatever the props said; now only a
                Card without <code>padding-inline</code> narrows its sides to
                1rem there, so a Card with <code>0</code> keeps an edge-to-edge
                image at 320px, and a Divider's <code>bleed</code> follows the
                padding that applies (MIGRATION.md, 2.9).
              </li>
              <li>
                RadioGroup's <code>card</code> variant: an option's border
                hovers in <code>--color-grey-graphic</code>, and a checked
                option keeps its accent border on hover. FileInput's preview
                stands <code>--flow-md</code> under the field, with no margin
                under it.
              </li>
              <li>
                MenuList: an item's <code>group</code> draws a line where the
                group changes, never before the first item or after the last,
                and <code>divider: true</code> on the last item no longer draws
                one. The line's space is MenuList's alone, per variant; Popover
                sets it with
                <code>--menu-list-divider-space</code> (MIGRATION.md, 2.9).
              </li>
            </ul>
          </li>
          <li>
            Fixed
            <ul>
              <li>
                AppSidebar sticks and scrolls its navigation on its own at every
                viewport height. Under 480px high it scrolled along with the
                page, as the header does, and had no scrollbar of its own: a
                navigation taller than the viewport was cut off, and in Chrome
                the mouse wheel over it did nothing. The header, AppBand and a
                sticky SidebarLayout panel keep their condition; in the
                <code>centered</code> layout the sidebar sticks at the top of
                the viewport while the header does not stick.
              </li>
              <li>
                Tab and Shift+Tab move focus out of MarkdownEditor, as in every
                other field, also in a Dialog. Tab indented the text and kept
                focus in the editor, so a keyboard user could not leave it. To
                indent with Tab, Ctrl+M (Alt+Shift+M on macOS) switches
                CodeMirror's tab-focus mode off and on. The playground's
                <code>/markdown</code> shows it, in a dialog too.
              </li>
              <li>
                Code in MarkdownPreview, inline and in a block, has the size of
                the text around it: inline code is no longer a step smaller, and
                a code block has the size of a plain <code>&lt;pre&gt;</code>
                again.
              </li>
              <li>
                Escape in a DatePicker's calendar inside a Dialog closes only
                the calendar, with focus back on the field; a second Escape
                closes the dialog. The dialog closed with the calendar, as the
                calendar kept Escape from the page. The playground's
                <code>/dialog</code> shows it.
              </li>
              <li>
                Lines in forced colors: MenuList draws its own line, 1px in
                <code>--color-grey-light</code> as a border, and the
                <code>main.css</code> template's <code>:where(hr)</code> is a
                border too, with the same box and look. A line drawn as a
                background disappeared in forced colors, which paint every
                background in the page's colour. Each project pastes the new
                <code>hr</code> rule into its <code>main.css</code>, and a rule
                that recolours an <code>hr</code> with
                <code>background-color</code> sets
                <code>border-block-start-color</code> (MIGRATION.md, 2.9).
              </li>
              <li>
                AppShell: its own outline, drawn in forced colors only, shows
                only while it has focus, and AppMain draws its outline just
                inside its edge, so all four sides of a focused
                <code>main</code> show in forced colors.
              </li>
            </ul>
          </li>
          <li>
            Auth layer
            <ul>
              <li>
                OrganizationUsersTable shows each member's photo before the
                name, from <code>avatar_url</code>, or else the initials of the
                name. The Avatar is decorative: the row is still named by the
                member's name alone. <code>nameInitials(name)</code> is the
                helper behind it and behind <code>useAuth()</code>'s
                <code>userInitials</code>.
              </li>
              <li>
                <code>fetchDownload(url, fileName)</code> fetches a file with
                the session's client and saves it under the given name. A
                failure is thrown with its status, and a JSON error that came as
                a blob is parsed, so ErrorMessage shows its message in its own
                language. The playground's <code>/auth/account</code> shows it.
              </li>
              <li>
                An <code>enabled</code> prop on MfaSettings, for an API whose
                user payload names MFA otherwise than <code>mfa_enabled</code>.
                Unset, it reads <code>mfa_enabled</code> as before; the setup
                reminder always does.
              </li>
              <li>
                MfaSettings has no space above it, so it starts at the top of a
                Card; under a PageHeader the header's gap applies (MIGRATION.md,
                2.9).
              </li>
              <li>
                AuthPage's footer is in the text colour and weight, with the
                same space above and below its divider. MarkdownEditor has a
                little more space under its label (<code>--flow-xs</code>).
              </li>
              <li>
                OrganizationOnboardingDialog keeps focus on "Skip for now" when
                the organisation loads under it. The loading state had a button
                of its own, which was removed with focus on it, so Enter did
                nothing for a keyboard user.
              </li>
              <li>
                MfaCode's field is six digits wide and centred, where it took
                the width of its container, and shrinks with its font in a
                narrow container: at 320px the sixth digit no longer scrolls out
                of the field.
              </li>
              <li>
                OrganizationInviteDialog's Cancel and "Send invitations" are in
                the dialog's button row, as in the layer's other dialogs.
                OrganizationUserDetails with a <code>roles</code> prop offers no
                delete for a member who holds a role outside it, such as an
                owner seen by a manager; without <code>roles</code>,
                <code>deletable</code> alone decides, as before (MIGRATION.md,
                2.9).
              </li>
              <li>
                MfaSettings' status line is semibold, and
                OrganizationSettingsForm's default language is a select of the
                regular size.
              </li>
              <li>
                MfaChallenge: the "Use a recovery code" prompt has the text's
                colour, no longer grey.
              </li>
            </ul>
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.8.3" date="2026-12-11">
        <ul>
          <li>
            Button: on a touch screen the <code>sidebar</code> and
            <code>topbar</code> variants underline the current page only, with
            the 1.5px line a mouse gets. Every label was underlined there, the
            current page with 3px (MIGRATION.md, 2.8.3).
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.8.2" date="2026-12-11">
        <ul>
          <li>
            New: Prose, one spacing rhythm for running text. It spaces its
            children only above an element that follows another, in em, so the
            first and last child add nothing to a card's padding. It takes
            <code>font-size</code>, <code>as</code> (<code
              >ContentRenderer</code
            >
            for Nuxt Content) and <code>trusted-html</code> for a CMS field
            (MIGRATION.md, 2.8.2). The playground's <code>/prose</code> shows
            it.
          </li>
          <li>
            MarkdownPreview takes the same rhythm, and has no
            <code>md</code> default for <code>font-size</code>: without the prop
            it takes the size around it;
            <code>--markdown-preview-font-size</code> is gone (MIGRATION.md,
            2.8.2).
          </li>
          <li>
            MarkdownPreview and MarkdownEditor's preview: a quote that ends in a
            paragraph starting with <code>-- </code> is a figure with that
            source, an image with a title is a figure with the title as caption,
            and <code>[[Ctrl]]</code> is a key (MIGRATION.md, 2.8.2).
          </li>
          <li>
            Quotes are upright in medium weight instead of italic, easier to
            read at length, with their marks around the whole quote
            (MIGRATION.md, 2.8.2).
          </li>
          <li>
            List markers are Body grey in the <code>main.css</code> template, a
            number in medium weight (MIGRATION.md, 2.8.2).
          </li>
          <li>
            ThemeSelect: the options stay on one row in a narrow menu, also in
            Dutch.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.8.1" date="2026-12-10">
        <ul>
          <li>
            Button: <code>download</code> set to <code>false</code> no longer
            renders <code>download="false"</code>, which saved every link as
            <code>false.html</code>, and <code>true</code> no longer names the
            file "true".
          </li>
          <li>
            <code>--color-grey-graphic</code>, the grey for borders and icons,
            is warmer in light mode and neutral in dark mode, as
            <code>--color-grey-text</code> became in 2.8 (MIGRATION.md, 2.8.1).
          </li>
          <li>
            Auth layer: OrganizationSettingsForm exposes <code>refresh()</code>,
            which loads the settings again after something else saved them.
          </li>
          <li>
            Elements that only a script focuses (<code>tabindex="-1"</code>)
            show no focus ring, and still one in forced-colors mode: the
            invitation's result, the headings of MfaSetup, the recovery codes
            and LoginForm's steps, the organization tables and their empty
            message, the invite dialog's refusal and Pagination's page text.
          </li>
          <li>
            Auth layer: OrganizationInvitationAccept shows an accepted
            invitation as plain text, not a green Callout; a refused or unusable
            invitation is an outline Callout in the card color, in the md font
            size.
          </li>
          <li>
            Auth layer: PasswordForgotForm's sent message is still plain text,
            now in a box in the card color, so it stands out on the sign-in
            page's frame.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.8.0" date="2026-12-10">
        <ul>
          <li>
            Nuxt 4.7.1: the layer no longer adds its global types to the
            project's generated tsconfig, which Nuxt 4.6 needed (MIGRATION.md,
            2.8).
          </li>
          <li>
            Auth layer: the organisation's members, settings and invitations.
            OrganizationUsersTable, OrganizationInvitationsTable and
            OrganizationInviteDialog list members and invite;
            OrganizationUserDetails and OrganizationUserEditForm edit one
            member, with a delete that asks first; OrganizationSettingsForm
            saves the default language and required multi-factor authentication,
            with
            <code>locked</code> fields; OrganizationInvitationAccept accepts an
            invitation without signing in. New <code>cardanAuth.endpoints</code>
            keys, with the Academy's paths as defaults, and a playground page at
            <code>/auth/organization</code> (MIGRATION.md, 2.8).
          </li>
          <li>
            Auth layer: <code>roleInstruction</code>, a role's explanation under
            its radio in the invite dialog and the member's forms.
          </li>
          <li>
            Pagination: a <code>meta</code> prop takes the <code>meta</code> of
            a paged API answer whole, in place of <code>last-page</code>;
            <code>total</code> is deprecated, and a <code>label</code> names
            each Pagination on a page with more than one (MIGRATION.md, 2.8).
          </li>
          <li>
            Button: a link looks current on its own page only with
            <code>exact</code>, as its <code>aria-current</code> says, styled by
            the class <code>button--current</code> in place of
            <code>router-link-active</code> (MIGRATION.md, 2.8).
          </li>
          <li>
            Radio: <code>description</code> is <code>instruction</code>, as on
            Checkbox, and RadioGroup's <code>description-key</code> is
            <code>instruction-key</code> (MIGRATION.md, 2.8).
          </li>
          <li>
            Tooltip's trigger and Switch are targets of at least 24 by 24px
            (WCAG 2.5.8), without an invisible
            <code>::after</code> (MIGRATION.md, 2.8).
          </li>
          <li>
            The <code>main.css</code> template:
            <code>--color-grey-text</code> is softer, a warm grey in light mode
            and <code>#aeaeae</code> in dark mode, and stays at 4.5:1 on every
            neutral surface; Callout, the selects, ComboBox's message and the
            auth layer's texts that were grey for decoration take
            <code>--color-text</code>
            (MIGRATION.md, 2.8).
          </li>
          <li>
            Grey text never sits on a colored tint: EmptyMessage goes on a
            regular card (MIGRATION.md, 2.8).
          </li>
          <li>
            The <code>main.css</code> template: the title of a
            <code>clickable-card</code> has no underline (MIGRATION.md, 2.8).
          </li>
          <li>
            The <code>main.css</code> template:
            <code>--color-secondary-hover</code>
            is gone, which no component read (MIGRATION.md, 2.8).
          </li>
          <li>
            Tests: <code>runAxe()</code> checks the target size; the browser
            suite checks focus not obscured, text spacing and the 200% resize on
            every playground page, with the new helpers
            <code>focusObscuredBy()</code>, <code>setTextSpacing()</code>,
            <code>cutOffAfter()</code> and
            <code>sideScroll()</code> (MIGRATION.md, 2.8).
          </li>
          <li>
            Tests: <code>contrastPairs()</code> pairs every
            <code>--color-*</code> token, and
            <code>unpairedTokens()</code> names one that is in no pair
            (MIGRATION.md, 2.8).
          </li>
          <li>
            <code>pnpm test:projects --branch &lt;name&gt;</code> tests the
            branch in the worktree that holds it, also one under
            <code>.claude/worktrees/</code>, which it used to skip.
          </li>
          <li>Dependencies updated, TypeScript excepted.</li>
          <li>
            The cardan Claude Code plugin: the review hook links
            <code>../cardan-ui</code> into a project worktree under
            <code>.claude/worktrees/</code>, so a project's worktree extends the
            layer as its main checkout does.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.7.3" date="2026-12-07">
        <ul>
          <li>
            Button: a link to another origin opens in a new window by itself,
            with the icon and "(open in new window)" in its name, as a link in
            Markdown already did; an explicit <code>target</code> wins, and
            <code>target="_self"</code> keeps the window (MIGRATION.md, 2.7.3).
          </li>
          <li>
            Button: <code>disabled-tooltip-text</code>, the reason a button with
            <code>disabled</code> or <code>aria-disabled</code> is unavailable,
            in a tooltip on hover, on focus and on a press, and as the button's
            description; the button stays focusable.
            <code>aria-describedby</code>
            is a prop, which the tooltip joins.
          </li>
          <li>
            Button: <code>font-weight</code>, <code>regular</code> to
            <code>extrabold</code>, medium by default.
          </li>
          <li>
            The <code>main.css</code> template: helper classes for a card that
            is one link, <code>clickable-card</code>,
            <code>clickable-card-link</code> on the link in its heading, whose
            area covers the card with Card's radius, and
            <code>clickable-card-control</code> on any other control in it
            (MIGRATION.md, 2.7.3).
          </li>
          <li>
            Toast: a navigation to another path closes the toasts the user has
            seen; one created since the user's last click or key press stays on
            the next page, and a change of only the query or hash closes
            nothing.
          </li>
          <li>
            Checkbox: <code>instruction</code>, text under the label that
            describes the box, as the other fields have;
            <code>--checkbox-size</code> sets the box and the instruction's
            indent. The box has a 1.5px border.
          </li>
          <li>
            RadioGroup: a <code>card</code> variant, a bordered card per option
            with a bold label and a description (Radio's
            <code>description</code>, RadioGroup's
            <code>description-key</code>), clickable as a whole, in a grid of
            cards at least 14rem wide.
          </li>
          <li>
            LanguageSelect and ThemeSelect: the options wrap and keep their own
            width.
          </li>
          <li>
            UserMenu: the panel is at most 18rem wide, and its sign-out dialog,
            deprecated since 2.6.0, is gone with <code>logout</code>,
            <code>openLogoutDialog()</code>,
            <code>closeLogoutDialog()</code> and
            <code>general.sign-out-confirm</code> (MIGRATION.md, 2.7.3).
          </li>
          <li>
            Auth layer: AccountMenu's <code>under-name</code> slot, a line under
            the name, such as the organisation; the <code>after-name</code> text
            follows the name's last word and wraps with it.
          </li>
          <li>
            Auth layer: <code>cardanAuth.mfaReplace</code>, off by default: an
            account that must keep MFA sets up another app without switching MFA
            off first, through "Use another app" in MfaSettings or
            <code>useMfaDialog().openMfaReplaceDialog()</code> (MIGRATION.md,
            2.7.3).
          </li>
          <li>
            Auth layer: MfaSettings' buttons keep their own width in the button
            group.
          </li>
          <li>Table: the header cells are semibold.</li>
          <li>
            Colors: on a tinted (<code>-bg</code>) surface, text and icons are
            <code>--color-text</code>, the tint's own <code>-text</code> token
            only where the color is the message; EmptyMessage keeps
            <code>--color-grey-text</code>. The contrast helper checks both on
            every <code>-bg</code> surface.
          </li>
          <li>
            Playground: color pairs show foreground and background on lines of
            their own, and paragraphs have no maximum width.
          </li>
          <li>
            The cardan Claude Code plugin: the guidelines ask for a class of its
            own for every styled element, never a tag under a parent class, and
            <code>dev-stack</code> refuses a start below 20% free memory in
            place of a limit of two stacks.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.7.2" date="2026-12-03">
        <ul>
          <li>
            A field's <code>custom-error</code> shows again at the next valid
            submit of its Form while the prop holds text, also after the user
            changed the value: the same refusal twice no longer stays hidden. A
            page sets or clears the error in its submit handler (MIGRATION.md,
            2.7.2).
          </li>
          <li>
            MenuList: the <code>topbar</code> variant emits
            <code>click</code> for a sub-item in its popover, as a nested list
            does.
          </li>
          <li>
            Auth layer: MfaCode keeps the first six digits of what is typed,
            pasted or filled in, without a <code>maxlength</code>: a pasted
            <code>123 456</code> or <code>123-456</code> arrives whole (WCAG
            3.3.8).
          </li>
          <li>
            Button: the <code>sidebar</code> variant underlines its label as the
            <code>topbar</code> variant does, and no longer the icon: it slides
            in on hover with a mouse, shows always on a touch screen, and is a
            <code>text-decoration</code> in forced colors (MIGRATION.md, 2.7.2).
          </li>
          <li>
            The layer's components with an <code>&lt;hr&gt;</code> set its
            <code>margin-block</code> themselves, and the
            <code>main.css</code> template's <code>:where(hr)</code> has
            <code>margin-block: 0</code>: AccountMenu's dividers took the
            browser's margin in a project without a reset (MIGRATION.md, 2.7.2).
          </li>
          <li>
            The <code>main.css</code> template: <code>h1</code> has a fixed
            <code>--font-size-xxxl</code>, where it grew with the window to
            48px, and <code>:where(.button-group)</code> is back, which
            MfaSettings needs for its row of buttons (MIGRATION.md, 2.7.2).
          </li>
          <li>
            CheckboxGroup: <code>inline</code> puts the boxes in a row that
            wraps, as RadioGroup's.
          </li>
          <li>
            LanguageSelect and ThemeSelect: the options have the card's
            background, and white on hover, as menu buttons and as the field
            variant's tiles.
          </li>
          <li>
            Radio: a <code>tile</code> is white on hover, where it was
            <code>--color-grey-bg</code>, in every RadioGroup with tiles.
          </li>
          <li>
            FormField: the text of a readonly field is
            <code>--color-grey-text</code>.
          </li>
          <li>
            CookiesDialog: no extra space below the content of the bottom sheet.
          </li>
          <li>
            UserMenu and AccountMenu: even spacing between the lines, whatever
            the slots hold; AccountMenu's <code>after-name</code> text sits
            beside the name and wraps under it when the row is full.
          </li>
          <li>
            Auth layer: ProfileForm's working days are a ComboBox with
            checkboxes, with the same <code>working_days[]</code> in the
            request; a refused days field takes focus.
          </li>
          <li>
            Auth layer: LoginForm's "Use a different email address" follows Sign
            in on the password step, so Tab reaches Sign in first.
          </li>
          <li>
            Auth layer: PasswordForgotForm shows its sent message as plain text,
            not a Callout, still in the polite live region.
          </li>
          <li>
            Auth layer: UserOnboardingDialog's legends and file label have the
            size and color of the field labels.
          </li>
          <li>
            Auth layer: <code>user.profile</code> is "Profile" ("Profiel"), no
            longer "User profile" (MIGRATION.md, 2.7.2).
          </li>
          <li>
            The projects' CI job (<code>project.yml</code>) builds for
            production after the tests, with the script a project passes as
            <code>build-script</code>; an empty one skips the build
            (MIGRATION.md, 2.7.2).
          </li>
          <li>
            <code>pnpm test:projects</code> fails on a project that is not
            checked out or has no <code>test:layer</code>, unless
            <code>--skip &lt;name&gt;</code> leaves it out, fetches each
            checkout first and says how far each tested branch is behind;
            cardan-all-access-nuxt joins the list.
          </li>
          <li>
            Auth layer, tests only: the <code>/mfa-setup</code> page's own guard
            on arrival, the <code>X-XSRF-TOKEN</code> header on a write and a
            419 on a save (shown as the API's message, without a retry) are
            pinned, with the Academy API's 419 answers as fixtures in
            <code>test/fixtures/api-errors/</code>. The playground's mock API
            refuses a write without the header that matches its cookie.
          </li>
          <li>
            The cardan Claude Code plugin: the guidelines a session gets are
            short enough to arrive whole, with the review round, Notion issues,
            the projects' tests and workarounds as skills of their own; a
            re-review reads only the fixes since the last review; CLAUDE.md's
            component notes are path-scoped rules in
            <code>.claude/rules/</code>.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.7.1" date="2026-12-01">
        <ul>
          <li>
            Dates show in the reader's time zone, no longer always in Amsterdam
            time: <code>formatDateTime()</code> and
            <code>useDate()</code> format a moment in the browser's zone, or in
            the <code>timeZone</code> of the options, and a date without a time
            (<code>2026-11-10</code>) is that day in every zone. A
            server-rendered page is written in Europe/Amsterdam and moves to the
            reader's zone once it has hydrated. Options that name only a time
            give only the time. The playground's <code>/dates</code> shows it
            (MIGRATION.md, 2.7.1).
          </li>
          <li>
            DateTime shows a date in a template as a
            <code>&lt;time datetime&gt;</code>, with the formats of
            <code>formatDateTime()</code>, on Nuxt's
            <code>&lt;NuxtTime&gt;</code>: on a server-rendered page the
            reader's own time is in the HTML before it hydrates. A day without a
            time keeps that day in its <code>datetime</code>.
          </li>
          <li>
            The <code>main.css</code> template has a default for
            <code>&lt;hr&gt;</code>: one thin line in
            <code>--color-grey-light</code>. The dividers of AccountMenu and
            MenuList and ProfileForm's rule showed the browser's inset border in
            a project without a rule of its own (MIGRATION.md, 2.7.1).
          </li>
          <li>
            Button: with <code>:exact="false"</code> a link is also the current
            one on the pages under it (<code>/account</code> on
            <code>/account/password</code>), for a navigation link to a section:
            the look of the current page and <code>aria-current="true"</code>.
          </li>
          <li>
            Auth layer: MfaSettings moves focus to its status line when a dialog
            closes and its button is gone, because MFA was turned on or off:
            focus fell to the page's <code>&lt;body&gt;</code>. The playground's
            <code>/auth/account</code> shows MfaSettings.
          </li>
          <li>
            Auth layer: AccountMenu has an <code>after-name</code> slot for a
            line under the name, such as the user's roles, in the e-mail line's
            look.
          </li>
          <li>
            Auth layer: UserOnboardingDialog passes <code>jobFunctions</code> on
            to ProfileForm, for an API with its own list.
          </li>
          <li>
            Auth layer: OrganizationOnboardingDialog gives each language in the
            default language select its own <code>lang</code>, so a screen
            reader reads "Nederlands" in Dutch on an English page (WCAG 3.1.2).
          </li>
          <li>
            Auth layer: <code>useAuth().userInitials</code> takes only words
            that start with a letter: "Gemeente Duinhaven (demo)" is "GD", where
            it gave "G(".
          </li>
          <li>
            Textarea: with <code>autoresize</code> it has no resize handle, as
            its height follows the text: every <code>autoresize</code> Textarea,
            such as ProfileForm's bio, can no longer be resized by hand.
          </li>
          <li>
            The cardan Claude Code plugin: the cross-browser check refuses an
            argument it does not know, so an option and its value passed as one
            argument stop it, where <code>--login</code> was dropped and every
            browser showed the login page.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.7.0" date="2026-11-30">
        <ul>
          <li>
            The font size scale has a 20px step: <code>--font-size-xl</code> is
            1.25rem, and every size above it moves up one name (<code>xxl</code>
            24px, <code>xxxl</code> 32px, <code>xxxxl</code>
            48px); 64px is gone. The components and the headings read the new
            names, so nothing changes size. Breaking for a project's
            <code>main.css</code> and its own uses: see
            <code>MIGRATION.md</code>.
          </li>
          <li>
            Shared utilities: the global type <code>PaginationMeta</code>,
            <code>responseStatus()</code> (from the auth layer),
            <code>isNetworkError()</code>, <code>isRetryableError()</code> and
            <code>saveBlob()</code>. A project that declares its own
            <code>PaginationMeta</code> removes it when it upgrades.
          </li>
          <li>
            MobileMenu closes when the route's path changes
            (<code>close-on-navigate</code>, on by default), and its
            <code>closeDialog()</code> resolves once it has closed, as Dialog's
            does. An <code>openDialog()</code> during the exit animation of
            either opens once that has played.
          </li>
          <li>
            Auth layer: every sign-in ends in <code>completeSignIn()</code>,
            which fires the <code>sanctum:login</code> hook for an app's own
            step. LoginForm's unused <code>fields</code> slot is gone.
          </li>
          <li>
            The skip link's target, the page's <code>id="main"</code>, takes
            focus without a ring, as AppShell does after a navigation; forced
            colors show an outline.
          </li>
          <li>
            AppMain is the layout's named <code>&lt;main&gt;</code> and the skip
            link's target, which a <code>SkipTarget</code> (or
            <code>useSkipTarget()</code>) hands to a page's own content after
            breadcrumbs or tabs. Breadcrumbs, and Tabs with
            <code>page-navigation</code>, warn in development when the skip link
            does not pass them (<code>useSkipPast()</code>), and
            <code>skipLinkLanding()</code> checks a page in the browser. The
            auth layer adds AuthHosts, the dialogs and toasts a layout mounts
            once, and AccountMenu, the signed-in user's menu.
          </li>
          <li>
            Dates are day first in English (<code>10/11/2026</code>, "10
            November 2026") and always in Amsterdam time:
            <code>formatDateTime()</code> and <code>useDate()</code> map the
            locale as numbers do and take the zone Europe/Amsterdam, whatever
            runs the code.
          </li>
          <li>
            <code>useApiAction()</code> takes the steps around a save: loading,
            the error for ErrorMessage, a toast after a success (and, with
            <code>errorToast</code>, after a failure) and a rollback with
            <code>onError</code>. <code>run()</code> answers
            <code>{ ok, data }</code>, and a second run of the same action while
            one runs sends nothing. The form page shows it. Toast takes
            <code>lang</code> for a label in another language than the page,
            which the error toast sets from the API's answer.
          </li>
          <li>
            Auth layer: the sign-in in steps, the address first, behind five
            <code>cardanAuth</code> endpoints (off by default), and the password
            link <code>/reset-password/{token}</code> next to the one with a
            query, with <code>?first_password=1</code> for a first password.
          </li>
          <li>
            A static SPA sets the icon provider <code>'none'</code>: the browser
            asks no one for an icon, and one outside the client bundle stays
            empty with a console warning. The browser suite pins this on a
            static build, which <code>serve()</code> now makes with
            <code>static: true</code>.
          </li>
          <li>
            Auth layer: SessionTimeoutDialog and
            <code>useSessionTimeout()</code> warn before the API ends the
            session, extend it on request and say when it has ended (WCAG
            2.2.1); AuthHosts mounts the dialog. Its endpoints are
            <code>cardanAuth.endpoints.session</code> and
            <code>sessionExtend</code>, <code>false</code> for an API without
            them. The playground's Account and session page shows it.
          </li>
          <li>
            The README says what a static SPA's build inlines under a strict
            Content Security Policy, and how its build hashes the two scripts
            that run; the browser suite starts a static build under that policy.
          </li>
          <li>
            Auth layer: signing out of a session the API has already ended signs
            out all the same, with <code>sanctum:logout</code> and the redirect,
            where LogoutDialog showed "Unauthenticated."; through the new
            <code>useAuth().signOut()</code>.
          </li>
          <li>
            Auth layer: a 401 during use ends the session with a message: the
            login page loads afresh with the way back and says the session has
            ended, unless SessionTimeoutDialog is open and says it. A dialog of
            an app's own hooks <code>cardan-auth:session-ended</code>.
          </li>
          <li>
            LanguageSelect and ThemeSelect take <code>variant="field"</code>: a
            form field on RadioGroup's new <code>tile</code> variant, as the
            Academy's profile form, with a flag before each language and an icon
            before each theme. RadioGroup has an <code>option</code> slot for an
            option's label.
          </li>
          <li>
            Auth layer: ProfileForm saves the signed-in user's profile, with the
            fields a page picks, each API's shape (one name or two, an editable
            address, a separate picture upload) and a refused field's message on
            that field; a save with a picture goes as <code>POST</code> with
            <code>_method</code>. UserOnboardingDialog and
            OrganizationOnboardingDialog, with <code>useOnboarding()</code>, ask
            a new user for their profile and a manager for the organization's
            settings. A theme or language picked in AccountMenu is saved to the
            profile. New config: <code>endpoints.profile</code>,
            <code>onboardingUser</code>, <code>onboardingOrganization</code>,
            <code>organization</code> and <code>profileMethod</code>. The
            playground's Account and session page shows them.
          </li>
          <li>
            Auth layer: SessionTimeoutDialog's buttons are its only ways out:
            Escape does not close it, it has no Close button, a close the
            browser forces past that opens it again, and an extend whose answer
            still warns leaves it open with the new time. A 404 from the status
            route during the warning closes it. Dialog has a
            <code>hide-close-button</code> prop for such a dialog.
          </li>
          <li>
            Auth layer: UserOnboardingDialog marks the step done while it is
            open, so a failure shows in the dialog, where its toast sat under
            the next step's dialog, and the form submits again.
            <code>completeUserOnboarding()</code> takes
            <code>apply: false</code> and returns the answer. ProfileForm is
            600px wide at most, which
            <code>--profile-form-max-width</code> changes.
          </li>
          <li>
            Playground: <code>/auth</code> has the visitor's pages and the MFA
            dialogs, <code>/auth/account</code> the signed-in user's: the
            password form, the profile forms, onboarding, the sign-out and the
            session timeout.
          </li>
          <li>
            CardanLogo fits the All-Access lockup to its name with the hyphen,
            <code>product="All-Access"</code>, as the product is written.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.6.3" date="2026-11-29">
        <ul>
          <li>
            MarkdownPreview's safe mode shows an image only from the page's own
            origin or a first-party host in the app config's
            <code>cardan.markdownImageHosts</code>; any other image is a link to
            it, so its host no longer learns who read the text. A link to
            another origin gets <code>rel="noopener"</code>, a protocol-relative
            one too.
          </li>
          <li>
            VideoPlayer asks the project's own server for a video's title, at
            the layer's route <code>/_cardan/video/…</code> (3 seconds to
            answer, cached a day), where the browser asked YouTube or Vimeo on
            every page with a video. A URL that is no video is a plain link, and
            a <code>title</code> prop skips the request. YouTube is deprecated
            for VideoPlayer, and its thumbnail now comes through
            <code>/_ipx</code>.
          </li>
          <li>
            <code>useCookiesDialog().pushDataLayer()</code> sends a project's
            own event to Google Tag Manager once the visitor has accepted
            cookies, and drops it before. An Accept after a Deny in the same
            visit now loads Tag Manager.
          </li>
          <li>
            FileInput's form post carries the compressed image, and FileInput
            emits <code>ready</code> with the final file. In image mode
            <code>accept</code> turns down a file of another type, also one
            dropped or pasted; a paste puts only the first file in the input;
            <code>reset()</code> empties the value, the input and the preview.
            compressorjs loads on the first image. Its file-type icons are in
            the client bundle, where the browser fetched them at run time, and
            so is AvatarButton's person icon; the README has a new section,
            "Icons in an SPA".
          </li>
          <li>
            The auth layer refreshes the identity after the MFA code is
            confirmed, so an account that must set up MFA is no longer sent back
            to
            <code>/mfa-setup</code> after its recovery codes. MfaSetup has a
            <code>finishing</code> prop, and the page's error box is
            <code>.mfa-setup-page-error</code>, for a failed finish too. A
            sign-out forgets the address typed on the login page and the MFA
            setup reminder.
          </li>
          <li>
            ComboBox emits <code>error</code> with the cause of a failed load,
            Form has <code>resetValidity()</code>, honours a native reset and
            leaves a submit or reset of a form nested in it to that form, and
            SpinButton has a <code>readonly</code> prop and shows
            <code>null</code> as an empty field.
          </li>
          <li>
            The fields share one contract: a disabled or read-only field is
            never
            <code>aria-invalid</code>, also once it becomes so; Input's and
            Textarea's error names the check that failed ("Enter at least 3
            characters"); Select shows its placeholder for
            <code>undefined</code> and <code>null</code> and drops its error
            when its parent sets a valid value; RadioGroup counts only an
            option's value as a choice and is named by its label, not its
            tooltip; CheckboxGroup's model is always an array.
          </li>
          <li>
            Tabs' <code>aria-controls</code> and
            <code>aria-labelledby</code> hold for any value, and the
            <code>tabpanel</code> slot is one real tab panel that every tab
            controls.
          </li>
          <li>
            Dialog's and MobileMenu's styles stop at their own parts: a Dialog
            in a MobileMenu, or a heading or close button in a Dialog's slots,
            keeps its own style. A disabled link Button is not prefetched.
            UserMenu has room between the name and the e-mail address.
          </li>
          <li>
            The empty track of RangeInput, ProgressMeter and ProgressCircle is
            <code>--color-grey-light</code>, and <code>--color-track</code>
            leaves the template; in dark mode the fills stand out more.
          </li>
          <li>
            The auth layer's <code>useState</code> keys start with
            <code>cardan-auth:</code>, and every <code>@keyframes</code> with
            <code>cardan-</code>, so a project's own names no longer collide.
          </li>
          <li>
            The test harness: a console error or Vue warning fails a test unless
            the test names it (<code>expectConsole()</code>,
            <code>pageErrors.expect()</code>), and so does a browser request to
            another origin (<code>withOtherOrigins()</code>);
            <code>cardanVitestProjects()</code> shares one Nuxt app per worker;
            <code>serve()</code> reuses a build while nothing it is built from
            changed; <code>test/setup.ts</code> puts back the app's default
            language and the real clock after every test, and
            <code>layerSetup: true</code> lists it for every file of a shared
            app, where an import from a project's setup reached only the first
            files; the projects' CI job caches pnpm's store. The page sweep
            covers the auth pages, Dutch, 320px and open states.
          </li>
          <li>
            The cardan Claude Code plugin: a Notion issue is written to last,
            without line numbers, hashes or history.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.6.2" date="2026-11-26">
        <ul>
          <li>
            ComboBox selects several options with <code>multiple</code>: the
            same field, with a popup that is a dialog of checkboxes, which focus
            moves into to tick; <code>v-model</code> is an array of values and
            <code>name</code> gives a hidden input per value. It replaces
            MultiSelect's <code>multiple</code> and <code>tags</code> modes, so
            MultiSelect has no use left.
          </li>
          <li>
            ComboBox's <code>create-option</code> offers to create the typed
            text when no option has it, and emits <code>create</code>; an option
            whose <code>disabled-key</code> field is set is read and reached but
            never picked. Checkbox has an <code>aria-disabled</code> prop for
            the same: focusable, but a click or Space does not tick it.
          </li>
          <li>
            Button has an <code>aria-disabled</code> prop: read and shown as
            unavailable but still reached with Tab, where
            <code>disabled</code> takes it out of the Tab order. A submit button
            does not submit its form and a link is not followed, but a press
            still emits <code>click</code>, so the page can say why; the
            attribute alone, before, only told the screen reader. It dims its
            colours, not the whole button, so its focus ring keeps its contrast.
          </li>
          <li>
            A loading Button dims its colours instead of the whole button, so
            its focus ring keeps its contrast; in Windows' high contrast mode it
            shows in the system's grey.
          </li>
          <li>
            Dialog and MobileMenu close only on a press and a release on the
            backdrop. A click in the panel's empty space or padding closed them,
            and so did selecting text in a field with the mouse released over
            the backdrop, which lost what was typed. A project's vitest test
            closes them with <code>clickBackdrop()</code> from
            <code>test/dom.ts</code>.
          </li>
          <li>
            ComboBox scrolls the highlighted option fully into its list, where
            Chromium left it cut off by a fraction of a pixel at 400% zoom.
          </li>
          <li>
            The README lists the packages a project installs for the components
            it uses, such as <code>compressorjs</code> for FileInput: a
            production build fails without them.
          </li>
          <li>
            The layer's token test and contrast spec check only the template;
            each project checks its own <code>main.css</code> in its own suite.
          </li>
          <li>
            The playground shows ComboBox and ComboBox
            <code>multiple</code> side by side on one page.
          </li>
          <li>
            The cardan Claude Code plugin: the release skill also finds the
            release's Notion issues by their Release field.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.6.1" date="2026-11-26">
        <ul>
          <li>
            FileInput in document mode with a <code>name</code> keeps a valid
            file as its value and in its input, so a Form's submit posts it and
            <code>required</code> holds back a submit without one; a rejected
            file leaves the one before. Without <code>name</code> nothing
            changes.
          </li>
          <li>
            Form's <code>&lt;form&gt;</code> has <code>method="dialog"</code>,
            so a submit before hydration does nothing, where it posted the form
            with GET and put what was typed in the address.
          </li>
          <li>
            MarkdownPreview takes the attributes a page gives it, such as
            <code>class</code> or <code>id</code>, also when it renders in the
            browser: a comment beside its root made it drop them there. A test
            keeps a comment out of the root of every component.
          </li>
          <li>
            Popover returns focus to its trigger on close in Safari too, where
            Escape after a mouse open left focus on the page.
          </li>
          <li>
            DatePicker's calendar is no longer cut off in a Popover or a Dialog:
            it is placed with a fixed strategy, and neither holds a transform
            once open.
          </li>
          <li>
            AppSidebar keeps room for an overlay scrollbar at the navigation's
            inline end (<code>--app-sidebar-scrollbar-room</code>, 0.75rem).
          </li>
          <li>
            ComboBox: <code>v-model:selected</code> becomes <code>null</code>
            for a value the whole list has no option for (not with
            <code>server-search</code>), and a click no longer leaves its
            pointer state behind after focus returns or another window takes
            focus.
          </li>
          <li>
            Cardan Auth UI: a request that sets its own
            <code>Accept-Language</code> keeps it; the identity request's 10
            seconds also cover an answer that stalls half way; the theme from
            the profile takes only <code>light</code>, <code>dark</code> and
            <code>system</code>; a project's i18n hook that throws no longer
            aborts a navigation; <code>$identityReady</code> is a resolved
            promise on the server.
          </li>
          <li>
            A project's typecheck types the layer's browser test helpers with
            the project's own <code>@playwright/test</code>, so the two no
            longer have to be on the same version.
          </li>
          <li>
            The layer's workarounds use public APIs where its tripwires watched
            private ones (the error page's way back, the html-lang plugin,
            <code>expectNoViolations()</code>); the test harness is hardened
            (<code>serve()</code>, <code>withApi()</code>, the vitest API fake,
            which now answers <code>client.raw</code> only from the test's
            routes) and adds <code>loadIdentity()</code> for a project's
            start-up test.
          </li>
          <li>
            <code>cardanVitestConfig()</code> inlines the wrapped libraries
            (@vueform, @vuepic, md-editor-v3) by default, and the optimize-deps
            module resolves its packages in development only.
          </li>
          <li>
            The playground shows MultiSelect only where it is still used, and
            runs on compatibility version 4, as the projects do.
          </li>
          <li>
            The cardan Claude Code plugin: a workaround uses a dependency's
            public API, and a tripwire entry is only for a third-party internal,
            no longer for a wait on a Cardan UI release; Notion issues follow
            the work up to production, with a sweep of recently merged pull
            requests; the review hook counts a review of a worktree.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.6.0" date="2026-11-24">
        <ul>
          <li>
            New <strong>EmptyMessage</strong> component: the text of an empty
            list or search, with an optional decorative icon and an
            <code>actions</code> slot, styled through
            <code>--empty-message-color</code>,
            <code>--empty-message-font-size</code> and
            <code>--empty-message-font-style</code>. It replaces each project's
            own <code>.no-results</code> paragraph.
          </li>
          <li>
            <code>useNumber()</code> formats numbers, percentages and prices in
            the app's language, with the pure <code>formatNumber()</code>,
            <code>formatPercent()</code> and <code>formatCurrency()</code> (in
            euros by default, from cents with <code>cents: true</code>, whole
            with <code>decimals: 0</code>); PricingCard, Chip and
            <code>formatFileSize()</code> use them. The playground shows them in
            both languages at <code>/numbers</code>.
          </li>
          <li>
            <code>useDialog(key)</code> opens and closes a dialog that another
            component holds, through a shared key, with optional typed keys
            (<code>DialogKeys</code>); the auth layer's dialog composables use
            it.
          </li>
          <li>
            New <strong>ConfirmDialog</strong> and <code>useConfirm()</code>,
            with <strong>ConfirmDialogHost</strong> in the layout: one "are you
            sure?" dialog with an optional digit challenge, whose action travels
            with the request, so it never runs another list's handler.
            LogoutDialog is built on it, and Dialog has a
            <code>focus-cancel</code> prop.
          </li>
          <li>
            New <strong>ComboBox</strong> component: a searchable single select
            of our own, after the combobox pattern of the ARIA Authoring
            Practices Guide, with no library under it. Its value is always one
            of its options, <code>v-model:selected</code> holds the selected
            option so a field shows its label without its list, and
            <code>options</code> can be a function that is asked when the field
            is first touched, or that searches on the server and answers in
            pages (<code>server-search</code>). Its list is in the top layer and
            stays above a phone's keyboard.
            <strong>MultiSelect is deprecated</strong> and is removed in the
            next minor. The README lists the supported browsers with their
            versions.
          </li>
          <li>
            The layer sets the config its own components need, which each
            project copied until now: Hanken Grotesk with the weights 400 to 800
            (and
            <code>--font-weight-extrabold</code> in the <code>main.css</code>
            template), the packages of its components in
            <code>vite.optimizeDeps.include</code> (only those the project
            installs), VideoPlayer's thumbnail hosts in
            <code>image.domains</code>, and the icon bundle's
            <code>scan</code> and <code>sizeLimitKb</code> with
            <code>fallbackToApi: 'server-only'</code>. The locales are in the
            order Nederlands, English. The README lists what the layer
            configures.
          </li>
          <li>
            The layer no longer logs a hint at start-up when a project has no
            <code>@nuxt/image</code> or <code>@nuxt/scripts</code>: the README
            says which components need them.
          </li>
          <li>
            UserMenu: an item that closes it right after it opened, before the
            browser reported the opening, now closes it and leaves focus on its
            button. A sign-out dialog opened that quickly returned focus to the
            page instead of the button. In UserMenu and Popover, focus that
            already moved into the panel by then stays there.
          </li>
          <li>
            Cardan Auth UI 2.0.0 owns the Sanctum setup that each app wrote
            itself. It registers <code>nuxt-auth-sanctum</code> and sets the
            options every app shared (the sign-in and sign-out endpoints under
            <code>/api/</code>, the redirects to <code>/login</code>, the global
            middleware on), so an app sets only its <code>baseUrl</code>,
            <code>origin</code>, <code>endpoints.user</code> and its own
            redirects. With the global middleware on, a page for visitors only
            uses <code>definePageMeta({ sanctum: { guestOnly: true } })</code>.
          </li>
          <li>
            Cardan Auth UI loads the user itself, once, in the browser only, and
            gives up after 10 seconds, so a cached public page never holds a
            visitor's profile and a slow API never blocks the app. Its promise
            <code>$identityReady</code> resolves whatever the answer, and the
            layer's first middleware waits for it, so every other middleware
            knows whether someone is signed in; a route with
            <code>waitForIdentity: false</code> in its meta does not wait. This
            is the one part of 2.6.0 that is not additive: an app that keeps its
            own identity plugin fails at start-up, so the Academy and the
            Auditor adopt it in the same release, as MIGRATION.md describes.
          </li>
          <li>
            Cardan Auth UI sets the interface language: from the route's own
            language (<code>locale</code> in its meta), from
            <code>?locale=</code> on the signed-out pages, and for a signed-in
            user from the profile fields an app names in
            <code>cardanAuth.localeFields</code>. A language the user switches
            by hand stays for the session. After a save,
            <code>useProfileLocale().apply()</code> resolves once the interface
            shows the profile's new language, so a toast that follows is in it.
            Every request to the API carries that language in
            <code>Accept-Language</code>. With
            <code>cardanAuth.themeField</code> the color mode follows the
            profile too.
          </li>
          <li>
            Cardan Auth UI exports <code>isAuthPage(path)</code>, which knows
            its sign-in pages, <code>/mfa-setup</code> included, and the paths
            an app adds in <code>cardanAuth.authPages</code>. It adds a
            preconnect link to the API from
            <code>NUXT_PUBLIC_SANCTUM_BASE_URL</code>.
          </li>
          <li>
            <code>useLogoutDialog().open()</code> opens the sign-out dialog,
            also from a menu item: it waits until the closing menu has handed
            focus back to its trigger, so focus returns there when the dialog
            closes. UserMenu's own sign-out dialog (<code>logout</code>,
            <code>openLogoutDialog()</code>) is deprecated and is removed in the
            next major; the header's user menu in this playground signs out
            through the auth layer's LogoutDialog.
          </li>
          <li>
            A shared test harness for the projects, in the layer's
            <code>test/</code> folder: the vitest config, the browser suite's
            server and Playwright config, the tripwire runner (also for a
            workaround that waits for a Cardan UI release), API fakes for vitest
            and Playwright that fail a test on a request no route answers, the
            axe helper <code>expectNoViolations()</code> that needs no type
            shim, and a reusable CI workflow. The layer's own suite runs on it,
            and <code>test/projects.json</code> is the one list of projects. A
            project keeps its own files until it moves over.
          </li>
          <li>
            DatePicker: Escape and Shift+Tab in the calendar close it with focus
            back on the field, where it was left on the page, and with
            @vuepic/vue-datepicker 14.1 Tab from an empty field no longer closes
            the calendar (vue-datepicker#1283, Auditor finding CAN-11.F47).
            After a click outside, focus stays where the click put it.
          </li>
          <li>
            Switch keeps its width in a row that is too narrow for its label,
            which wraps instead.
          </li>
          <li>
            Dependencies updated: vue 3.5.46, vue-router 5.5.1, @vueuse 15.1,
            @playwright/test 1.65.1, vitest 5.1.1, md-editor-v3 7.1.1 and other
            patch and minor releases.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.5.3" date="2026-11-20">
        <ul>
          <li>
            SpinButton shows its range error as soon as a typed number is above
            its maximum or below its minimum, not only after a submit.
          </li>
          <li>
            DatePicker renders its own input in the library's
            <code>dp-input</code> slot, named by its label with the required
            chip, like Input; <code>placeholder</code> and
            <code>aria-describedby</code> reach it directly. Its
            <code>text-input</code> prop is gone: a date is picked in the
            calendar and the keyboard does not type one, since a typed date in
            another format than the field's was dropped without a message.
          </li>
          <li>
            MultiSelect's dropdown sits in the top layer at the field, so a
            scrolling or clipping container, such as a filter popover, no longer
            cuts it off; an option list that loaded empty loads again when the
            list opens.
          </li>
          <li>
            Button: a slotted icon gives way to the spinner while loading,
            <code>focusElement()</code> also focuses a link, and the label and
            slot text are separate words in its name.
          </li>
          <li>
            ErrorMessage shows its offline notice after a page text too, and
            Dialog's bottom sheet has end padding with the safe-area inset.
          </li>
          <li>
            RadioGroup without a <code>v-model</code> starts with no option
            checked.
          </li>
          <li>
            New message keys <code>general.first-name</code> and
            <code>general.last-name</code>, for a first and a last name in two
            fields.
          </li>
          <li>
            FileInput's file-type icons come from Material Symbols, which every
            project installs, instead of vscode-icons.
          </li>
          <li>
            Cardan Auth UI: the password requirements box shows on a card and in
            a dialog (<code>--password-requirements-bg</code> sets another
            background); the MFA-setup redirect no longer holds back the request
            that triggered it; <code>userInitials</code> takes the first and
            last name only; the signed-out pages follow <code>?locale=</code>;
            LoginForm waits its <code>loadingDelay</code> only after a sign-in
            that navigates on.
          </li>
          <li>
            Shared <code>useCustomError()</code>,
            <code>useControlAttrs()</code> and
            <code>useFocusLeave()</code> replace the copies in the field
            components and the popovers, and the code no longer carries comments
            that a name or a test can say.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.5.2" date="2026-11-19">
        <ul>
          <li>
            Popover no longer scrolls the page in Chromium as it opens: a menu
            that opened above its trigger, near the top of the screen, was
            scrolled to the middle as its first item took focus, page and
            trigger along, sometimes out of view.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.5.1" date="2026-11-17">
        <ul>
          <li>
            Cardan Auth UI: the sign-in page has a "Remember me" checkbox,
            unticked. LoginForm's <code>remember</code> prop shows it, and sends
            <code>remember: true</code> only when it is ticked, so a session now
            ends after the API's idle timeout unless the user asks to be
            remembered.
          </li>
          <li>
            A project's typecheck no longer fails on the layer's route types
            when its vite (or vue) differs from the layer's: the layer maps
            <code>vue-router</code> to the project's copy, so the project's
            typed routes reach the layer's files too. Until now TypeScript took
            the layer's own copy, the same only while vue-router and its peers
            had the same versions in both.
          </li>
          <li>
            Chip no longer has a grey color: <code>color="grey"</code> still
            works and renders as the default chip, as does RequiredChip, which
            was grey.
          </li>
          <li>
            Popover and UserMenu open onto what Tab reaches first: of a radio
            group, such as ThemeSelect's, the checked radio, no longer the first
            one, from which Tab skipped the rest of the group.
          </li>
          <li>
            Avatar renders <code>span</code>s, valid inside a button, and
            AvatarButton's name keeps a space between its label and the
            initials.
          </li>
          <li>
            Inline <code>code</code> in the <code>main.css</code> template has a
            little padding above and below.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.5.0" date="2026-11-16">
        <p>
          The app shell, a default error page, SpinButton and a second round of
          audit fixes, with an accessibility test suite that the projects run
          too.
          <code>MIGRATION.md</code> has what a project must do.
        </p>
        <ul>
          <li>
            New app shell, the layout rules the apps share, with the look left
            to each app's CSS variables (<code>/layout</code> in the playground,
            which uses all four):
            <ul>
              <li>
                AppShell holds the route announcer and the skip link, and moves
                focus to the shell after a navigation
                (<code>useRouteFocus()</code>), also when it mounts after the
                app has started, around the error page. It leaves focus that the
                new page moves itself, such as an <code>autofocus</code> field,
                the second factor's code field or AuthPage's frame.
              </li>
              <li>
                AppHeader is the sticky header frame with start, default and end
                slots and the loading indicator. It sticks from 360px wide and
                480px high, and AppSidebar and a sticky SidebarLayout panel with
                it. While it sticks, keyboard focus never hides under it, nor
                under a bar that sets <code>--app-header-sticky-below</code>
                (WCAG 2.4.11).
              </li>
              <li>
                AppSidebar is the side navigation: sticky, scrolling on its own
                and never sideways, collapsible to a rail of icons, the choice
                kept in the browser (<code>useAppSidebar()</code>) and applied
                from the first paint.
              </li>
              <li>
                SidebarLayout is a page in two columns whose sticky side panel
                runs from under the header to the bottom of the viewport and
                scrolls on its own. With the new <code>side-label</code> prop a
                panel of text only is a named <code>aside</code> and, while it
                scrolls, a tab stop, so the keyboard scrolls it in Safari too
                (WCAG 2.1.1).
              </li>
              <li>
                New <code>useResultsFocus()</code> brings a list of results to
                the reader after it changes in place (pagination, filters), and
                <code>useHashFocus()</code> focuses the element the address's
                hash names once a page's content has rendered.
              </li>
              <li>
                The template gains <code>--app-max-width</code>. A disabled
                Button link keeps the current page's look and
                <code>aria-current="page"</code>.
              </li>
            </ul>
          </li>
          <li>
            New default error page, the layer's <code>app/error.vue</code> with
            <strong>ErrorPageContent</strong> (<code>/error-page</code> in the
            playground): a heading and text per status (404/410, 401/403, 5xx,
            the rest) in the page's language, also as the document title, the
            status code, and one link on, back to the page before or home. A
            page's own text goes in <code>data.text</code>;
            <code>statusText</code> and the stack show in development only. It
            renders in the route's layout, so the playground moves its frame
            into <code>layouts/default.vue</code>.
          </li>
          <li>
            SkipLink moves focus to its target itself, without
            <code>#main</code> in the address: the hash was a router navigation
            that ran the middleware and, on the error page, cleared the error.
          </li>
          <li>
            UserMenu is a non-modal disclosure on the Popover API: its panel is
            in the top layer, anchored to the trigger, nothing is
            <code>inert</code> while it is open, and it closes when focus leaves
            it, on Escape, on a click outside and on a route change. Its trigger
            is named "User menu" and the initials it shows. A second press on a
            Popover trigger closes it in WebKit too.
          </li>
          <li>
            New SpinButton, the APG spinbutton for a whole number of zero or
            more, such as a quantity, as the alternative to
            <code>&lt;Input type="number"&gt;</code>. The base look of a text
            field moves from Input to FormField, so a page with a SpinButton and
            no Input gets it too.
          </li>
          <li>
            The second round of audit fixes:
            <ul>
              <li>
                Every field but FileInput, RangeInput and Switch takes
                <code>custom-error</code>, and is described by its error only
                while it shows. MultiSelect and DatePicker put an attribute on
                the control, <code>class</code> and <code>style</code> on the
                wrapper; DatePicker's input is named by its <code>label</code>;
                Escape in an open MultiSelect or DatePicker closes it and no
                longer the Dialog around it.
              </li>
              <li>
                A required Input refuses a value of only spaces, and an e-mail
                Input a domain without a dot, through its <code>pattern</code>,
                before the submit instead of from the server; a project's own
                pattern replaces the dot check. A Textarea of only spaces is
                left to the API.
              </li>
              <li>
                FocusLoop skips content that is hidden or inert; after a link in
                a modal dialog, route focus waits for the dialog to close and
                then reaches the new page; Popover and Tooltip stay open on a
                press inside them; a loading Popover trigger keeps focus
                (<code>aria-disabled</code>, <code>aria-busy</code>);
                ToastManager moves focus on when a toast is closed with its
                button.
              </li>
              <li>
                The layer sets <code>&lt;html lang&gt;</code> and
                <code>dir</code> from the locale (the html-lang plugin), and the
                shell of an <code>ssr: false</code> route gets the default
                locale's language before the app runs (the html-lang module),
                instead of a fixed <code>nl</code>.
              </li>
              <li>
                Custom properties set by a component are prefixed with its name
                (<code>--form-col-width</code>,
                <code>--multi-select-height</code>,
                <code>--ellipsis-line-clamp</code>,
                <code>--video-player-aspect-ratio</code>,
                <code>--table-shimmer-color-*</code>, …); the new
                <code>--font-family-input</code> token sets the fields' font; an
                inline MenuList spaces its items by
                <code>--menu-list-gap</code>.
              </li>
              <li>
                RangeInput without a model starts at <code>min</code> in its
                input too; a markdown link to another origin no longer gets a
                <code>title</code>, only its hidden "(open in new window)";
                VideoPlayer switches off the players' single-key shortcuts (WCAG
                2.1.4); CookiesDialog asks nothing of Google without a
                <code>gtmId</code>; <code>extractApiError()</code> reads
                Statamic's failed form posts; <code>useDate()</code> and the
                date utilities return nothing for a string that is not a date.
              </li>
              <li>
                Cardan Auth UI: the MFA challenge starts fresh on every sign-in,
                the setup secret and the codes go when a page is left with the
                browser's Back, and
                <code>useMfaDialog().loadingMfaDisableDialog</code>
                is new for a project's own Disable MFA button.
              </li>
              <li>
                Callout keeps its icon beside the first line of wrapping text;
                Dialog and MobileMenu no longer dim their dividers in dark mode;
                AuthPage keeps the focus a form already set.
              </li>
            </ul>
          </li>
          <li>
            An accessibility test suite: shared helpers in
            <code>test/</code> that the projects import, vitest tests for every
            component, a Playwright suite in <code>test/browser/</code> on the
            built playground (focus and Tab, Dialog and Popover, hidden content,
            token contrast and axe on every page in both modes), failed-request
            bodies of the projects' backends as fixtures, and
            <code>pnpm test:projects</code>, which runs each project's suites
            against this checkout. CI builds the playground on every pull
            request; the browser suite runs locally.
          </li>
          <li>
            MarkdownEditor keeps its text as typed: it no longer trims it when
            focus leaves, which took the space before a word being written when
            the writer switched windows or used the toolbar. A required editor
            of only spaces is still missing. A long URL shows in full while
            editing, no longer as "..." (md-editor-v3's link shortener is off).
          </li>
          <li>
            The layer holds every message key that two projects use: new
            <code>user.profile</code> and <code>toasts.profile-updated</code>,
            the Dutch <code>general.home</code> is "Homepagina", and 58 keys
            that nothing used are removed.
          </li>
          <li>
            <code>packageManager</code> pins pnpm 12.18.0, which CI and Netlify
            read; the unused <code>@nuxt/a11y</code> and
            <code>@nuxt/hints</code> dev dependencies are removed. The
            playground's favicon shows on pages below the root too.
          </li>
          <li>
            The cardan Claude Code plugin: Nuxt's documentation MCP server; the
            Playwright MCP servers run headless; the guidelines say how often to
            repeat a test run and describe the projects' tests ("Tests in the
            projects"); CLAUDE.md and REVIEW.md are reviewed as setup; the
            projects' marketplace auto-updates; i18n-pair looks in the layer
            first.
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.4.0" date="2026-11-10">
        <p>
          The accessibility release after the audit of November 2026: 98
          findings in the form fields, the overlays, the display components and
          the auth layer. <code>MIGRATION.md</code> has what a project must do.
        </p>
        <ul>
          <li>
            Form fields:
            <ul>
              <li>
                A field is described by its error only while the error shows,
                with
                <code>aria-invalid</code>; a valid field no longer reads "Value
                invalid" to a screen reader. Form provides the state to its
                fields.
              </li>
              <li>
                New <code>custom-error</code> prop on Input, Textarea and Select
                for an error the browser cannot find, such as one from the
                server: the field shows that text and is described by it until
                its value changes, without holding the form back.
              </li>
              <li>
                An attribute on Input, Textarea or Select goes to the control,
                <code>class</code> and <code>style</code> to the wrapper; Input
                has an <code>inputmode</code> prop.
              </li>
              <li>
                Removed <code>multiple</code> on Select and <code>pattern</code>
                on Textarea, which could not work, and the default
                <code>tel</code> pattern, which rejected every real phone
                number; a phone field's error is "Phone number is invalid".
              </li>
              <li>
                MultiSelect keeps the field label in the combobox's name once
                something is selected, passes its error and instruction to the
                combobox, passes the focus a Form gives its hidden required
                input on to the combobox, and counts in the Dutch "items
                geselecteerd".
              </li>
              <li>
                DatePicker attaches its error to its input, has
                <code>show-invalid</code>, and no longer announces its calendar
                through a live region. Every day of its calendar is named with
                its weekday, and the headers carry the full weekday names
                (Auditor finding CAN-11.F48); the keyboard access of the
                calendar waits on vue-datepicker#1283 (fixed in 2.6.0).
              </li>
              <li>
                FileInput: a paste into a text field, an editor or another
                FileInput is left to that field, and one FileInput per paste; a
                rejected file is not the value and shows its error at once; a
                required field without a file says so after a failed submit; a
                compressed result for a file that was replaced is dropped; the
                drop zone is a picture of the control for screen readers.
              </li>
              <li>
                RangeInput reads the label of the tick at its value as
                <code>aria-valuetext</code>, starts at <code>min</code> without
                a value, and has custom properties of its own
                (<code>--range-input-*</code>) with styles scoped to the
                component.
              </li>
              <li>
                The radios of a RadioGroup share a name by default; Switch has
                an
                <code>aria-checked</code> state also without a model; Textarea
                resizes to a value loaded after mount; Search's clear button is
                the only one (the native one was still there in Chrome and
                Safari); LanguageSelect has ids per instance; Form's exposed
                <code>submit()</code> reports and focuses like the submit
                button.
              </li>
            </ul>
          </li>
          <li>
            Overlays and navigation:
            <ul>
              <li>
                FocusLoop releases the page it made inert in every case: a loop
                that closes in the tick it opened, or unmounts while open, and
                leaves what another loop made inert; Tab and Shift+Tab at its
                edges go by where focus came from. Extensive tests.
              </li>
              <li>
                Popover: focus moves to the first item when it opens, Tab past
                the last item or leaving the trigger for the page closes it,
                Escape and a choice return focus to the trigger (it fell to the
                page). Its content is no longer in a FocusLoop; it is a
                disclosure, not a menu.
              </li>
              <li>
                MobileMenu returns focus to a trigger in the
                <code>trigger</code> slot, puts attributes on its dialog only,
                and its navigation label is an <code>h2</code> only with
                <code>nav-label</code>; its content is padded with
                <code>--app-padding-inline</code> on both sides.
              </li>
              <li>
                Tabs: ids per instance, the arrow keys move in page order also
                after a re-render, the tab list is reachable while nothing is
                selected, and the open panel is in the tab order.
              </li>
              <li>
                Pagination moves focus on when the button under it is disabled
                on the first or last page; Accordion emits
                <code>update:open</code>; a MenuList in a MenuList is no
                landmark of its own and emits the clicked sub-item; UserMenu
                closes before its sign-out dialog opens and is collapsed from
                the start.
              </li>
              <li>
                Toast has no <code>role</code>: ToastManager's polite live
                region announces every toast once, and it is teleported to
                <code>#teleports</code>; a toast id no longer needs a secure
                context. Table is <code>aria-busy</code> while it loads. Tooltip
                drops its <code>title</code> prop; Dialog its <code>modal</code>
                prop.
              </li>
              <li>
                Custom properties set from props are prefixed with the component
                (<code>--popover-*</code>, <code>--tooltip-*</code>,
                <code>--mobile-menu-width</code>, <code>--accordion-*</code>,
                <code>--toast-animation-*</code>), so they no longer leak into
                nested components, and Popover needs no <code>!important</code>.
              </li>
              <li>
                README has a "Browser support" section for the Popover API and
                CSS anchor positioning.
              </li>
            </ul>
          </li>
          <li>
            Display components and utilities:
            <ul>
              <li>
                A Button that opens a new window says so in its name, as a
                markdown link does. A loading Button keeps focus
                (<code>aria-disabled</code>, <code>aria-busy</code>) and
                swallows its clicks, instead of dropping focus to the page
                through <code>disabled</code>; the <code>topbar</code> variant
                shows the current page also with reduced motion; its radius
                property is <code>--button-radius</code>.
              </li>
              <li>
                Markdown links open in a new window only for another origin;
                MarkdownPreview drops the unused <code>ellipsis-lines</code> and
                gains <code>videos-as-links</code>, which keeps a video link a
                link where a player does not fit, such as a table cell;
                MarkdownEditor uses the same attribute allowlist as the preview,
                configures md-editor-v3 once and trims on blur. YouTube parses
                every URL form through <code>parseVideoUrl()</code>; VideoPlayer
                refetches on a URL change, falls back to the oEmbed thumbnail
                and <code>hqdefault.jpg</code>, and never titles a frame
                "undefined".
              </li>
              <li>
                PricingCard formats the price per locale; AvatarButton always
                has a name; CopyButton announces "Copied" or "Copy failed" each
                time and resets; LanguageSwitcher marks the current language
                with
                <code>aria-current</code>; the theme controls generate their
                ids; the playground sets <code>lang</code> from the locale.
              </li>
              <li>
                ProgressCircle has a <code>label</code> prop for its name
                ("Progress" by default) and says its value in
                <code>aria-valuetext</code>, as ProgressMeter does; both count
                from <code>min</code>. Skeleton is decorative
                (<code>aria-hidden</code>); the element it stands in for is
                <code>aria-busy</code>.
              </li>
              <li>
                <code>d()</code> is <code>formatDateTime()</code> with a
                required locale; <code>useDate().formatDate()</code> reads a
                future date too. The transition constants are
                <code>transitionDuration()</code>, which reads the
                <code>--duration-*</code> token from the page and is 0 with
                reduced motion.
              </li>
              <li>
                <code>sort()</code> no longer throws on a missing nested key;
                <code>formatFileSize()</code> no longer throws outside a Nuxt
                context; ProgressCircle, ProgressMeter, Skeleton and Spacer
                prefix their custom properties; the
                <code>no-explicit-any</code> and <code>no-v-html</code> lint
                rules are on.
              </li>
              <li>
                New ErrorMessage, <code>useErrorMessage()</code> and
                <code>extractApiError()</code>: one error box for Laravel's
                error shape and the JSON:API envelope, in the API's language;
                without a usable answer it tells an offline browser from a
                server error. It replaces the boxes of Cardan Academy, Cardan
                Auditor and the auth layer.
              </li>
              <li>
                New Breadcrumbs component: the trail to the current page as a
                named <code>nav</code> with an ordered list, the last item as
                text with <code>aria-current="page"</code>. The slash between
                the items is CSS generated content with an empty alternative
                text, so a screen reader does not read it.
              </li>
            </ul>
          </li>
          <li>
            Cardan Auth UI:
            <ul>
              <li>
                The forms show their errors in ErrorMessage; AuthError and
                <code>extractAuthError()</code> are gone. The code fields have
                <code>inputmode="numeric"</code>, the TOTP code
                <code>autocomplete="one-time-code"</code>.
              </li>
              <li>
                <code>requestPasswordConfirmation()</code> rejects without a
                mounted dialog and settles once the dialog has closed;
                MfaSettings and MfaSetup mount the dialog; MfaDialog focuses
                every step (<code>useMfaStepFocus()</code>).
              </li>
              <li>
                <code>useMfa()</code>: one <code>resetMfa()</code> clears codes
                and credentials on every exit; enabling stops when the recovery
                codes could not be fetched; a 401 on the challenge sends the
                user to /login with a toast; the QR SVG is reduced before it is
                inlined. An exempt account no longer loops to /mfa-setup; the
                reminder reads sessionStorage after hydration.
              </li>
              <li>
                Sign-out is awaited and a refusal shown; a reset whose sign-in
                fails goes to /login with the address; the forgot form accepts
                another address; the policy fetch no longer redirects a guest.
                Six auth tests.
              </li>
            </ul>
          </li>
          <li>
            Tokens: the dark-mode <code>--color-red-graphic</code> is the mix
            the red text uses (3.8:1 on the meter track, was 2.2:1), and
            <code>--app-header-height</code> is in the template.
          </li>
          <li>
            The cardan Claude Code plugin: the review round checks a changed
            page in Chrome, Firefox and WebKit with one script; a change to the
            plugin alone has its own reviewer,
            <code>cardan:plugin-reviewer</code>; the new
            <code>cardan-browsers</code> plugin adds Firefox and WebKit MCP
            servers, off by default; the guidelines are shorter, without what
            each project's CLAUDE.md says
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.3.8" date="2026-11-08">
        <ul>
          <li>
            Added props to FileInput component:
            <ul>
              <li>
                Add <code>mode</code> prop. Set to <code>document</code> for
                files that are uploaded as they are, such as a PDF: the file is
                checked against the extensions in <code>accept</code> and passed
                to the parent with the <code>select</code> event. Defaults to
                <code>image</code>.
              </li>
              <li>
                Add <code>shape</code> prop. Set to <code>circle</code> for
                avatar upload buttons.
              </li>
              <li>
                Add <code>hide-zone</code> prop. Shows only the error, for a
                "Replace" button that opens the picker with <code>open()</code>.
              </li>
            </ul>
          </li>
          <li>
            Fixed in FileInput component:
            <ul>
              <li>
                The preview follows <code>placeholder-url</code> when it changes
                after mount, and returns to it when the parent clears the value.
              </li>
              <li>
                The preview image has a real <code>alt</code> text, instead of
                an empty <code>alt</code> with an <code>aria-label</code>.
              </li>
              <li>
                A pasted file is checked before the <code>paste</code> event
                fires, so the parent reads the right <code>validity</code>.
              </li>
              <li>
                The error for a file that is too big names the limit: "This file
                is larger than 5 MB. Choose a smaller file."
              </li>
            </ul>
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.3.7" date="2026-11-07">
        <ul>
          <li>
            The <code>main.css</code> template: the light card surface is Kaart
            from the brand book, <code>#FBFAF9</code> (the new
            <code>--cardan-card</code>), where cards were white; text on it is
            14.6:1, and every text and graphic token still passes
          </li>
          <li>
            Tabs: the selected tab of <code>color="green"</code> has
            <code>--color-green-text</code> text (5.97:1 on the new card
            surface, where the base green is 4.43:1) and a
            <code>--color-green-graphic</code> border
          </li>
          <li>
            The <code>main.css</code> template has the brand gradient,
            <code>--gradient-bg</code>: Lavender to Mint from
            <code>--color-accent-bg</code> and <code>--color-green-bg</code>, in
            both modes (the brand book has a solid surface in dark mode), once
            per page under a card. The colors page shows it, in place of the
            playground's unused accent gradients
          </li>
          <li>
            The layer also bundles the 17 icons that two or more projects use
          </li>
          <li>
            The <code>main.css</code> template: the dark
            <code>--color-red-graphic</code> is the error colour (3.42:1, was
            2.66:1) and the light <code>--color-yellow-graphic</code> is darker
            (3.37:1, was 2.77:1), so error borders and icons and yellow
            indicators reach 3:1; projects paste the two values
          </li>
          <li>
            Toast pauses its timer while keyboard focus is in it, not only while
            the pointer is on it or the window is in the background
          </li>
          <li>
            Toast declares its <code>role</code> prop (<code>status</code> or
            <code>alert</code>); the <code>Toast</code> type no longer lists
            <code>text</code>, <code>lines</code> and <code>hideTimer</code>,
            which the component never showed
          </li>
          <li>
            A link in MarkdownPreview and in the MarkdownEditor preview says
            "(open in new window)" in hidden text, in the current language, and
            gets that title only when it has none of its own; the alternative
            text of the icon after it was Dutch on every page
          </li>
          <li>
            YouTube: the label of the play button is translated (was Dutch)
          </li>
          <li>
            Checkbox sets <code>required</code> on its input, so a Form no
            longer submits with a required box unticked, and shows "Tick this
            box to continue" under the box once the form reports it;
            CheckboxGroup has a <code>required</code> prop that asks for at
            least one box, through the validity of its boxes, with "Tick at
            least one option" under the group. Both take an
            <code>error-message</code> and <code>show-invalid</code>, like Input
          </li>
          <li>
            Tabs: an attribute on the component lands on the wrapper only (was
            also on the tablist); the arrow keys act on keydown instead of keyup
            and no longer scroll the page, and Home and End go to the first and
            last tab
          </li>
          <li>
            RadioGroup shows its error only once the form reports it, as the
            other fields do (a required group showed it from the start), and
            takes
            <code>error-message</code> and <code>show-invalid</code>
          </li>
          <li>
            Select, CheckboxGroup and RadioGroup type their options: the
            <code>value-key</code>, <code>label-key</code> and the other key
            props must name a field of the option (the new
            <code>SelectOption</code> and <code>GroupOption</code> types)
          </li>
          <li>
            Focus moves on Vue's next tick instead of a timer: into a Dialog or
            MobileMenu (FocusLoop), back to the trigger of UserMenu and
            MobileMenu, and into a MarkdownEditor with <code>autofocus</code>
          </li>
          <li>
            Focus returns to the element that opened a Dialog when it closes,
            also with Escape: FocusLoop lifts the <code>inert</code> it put on
            the page the moment it closes, before the browser restores focus,
            where it used to lift it a tick later and the restore failed
          </li>
          <li>
            Form focuses the first invalid control also when it is in a
            fieldset, as in a required RadioGroup or CheckboxGroup: until now
            the fieldset got the focus call, which does nothing, and focus
            stayed on the submit button
          </li>
          <li>
            LanguageSelect and LanguageSwitcher list the locales of the i18n
            config, and DatePicker maps its date-fns locale by locale code, so a
            language is added in the config only
          </li>
          <li>
            The layer bundles the icons its components show on first paint
            (<code>bundledIcons</code> in <code>app/utils/icons.ts</code>) for
            every project, declares <code>runtimeConfig.public.gtmId</code> for
            CookiesDialog, and says at startup which components need
            <code>@nuxt/image</code> or <code>@nuxt/scripts</code> when a
            project does not register them
          </li>
          <li>
            <code>useCookiesDialog()</code> holds an open flag
            (<code>cookiesDialogOpen</code>, <code>openCookiesDialog()</code>)
            instead of the dialog instance, and the shared state keys of
            <code>useToast()</code> and <code>useCookiesDialog()</code> are
            prefixed <code>cardan-ui:</code>
          </li>
          <li>
            The field components (Input, Select, Textarea, MultiSelect,
            DatePicker, RangeInput) render through the new FormField component,
            so the label, chip, error and instruction they share are one piece
            of markup and CSS; the error text sits directly under the field in
            every field, above the instruction
          </li>
          <li>
            FileInput keeps the chosen file as its value while an image is
            compressed, instead of an empty value until the compressed file
            arrives
          </li>
          <li>
            PricingCard draws its feature list with Material Symbols instead of
            the <code>solar</code> icons
          </li>
          <li>
            MobileMenu renders its dialog on the server through Nuxt's
            <code>#teleports</code>, always: the <code>teleport-to</code> prop
            is removed; VideoPlayer prefixes its data key;
            <code>useScreenSize()</code> is a shared composable made on first
            use; the components read <code>t()</code> from
            <code>useI18n()</code> in script instead of the global
            <code>$t</code>
          </li>
          <li>
            Input: a number outside <code>min</code> and
            <code>max</code> reaches the model and the field reports it as
            invalid, instead of the field showing a number the model did not
            have
          </li>
          <li>
            MobileMenu closes the way Dialog does, through the Web Animations
            API, so a cancelled animation no longer leaves it open
          </li>
          <li>
            ThemeToggle keeps its place on the server with an empty box of its
            size, as ThemeSwitch does
          </li>
          <li>
            UserMenu names its menu with a generated id, so two menus on a page
            no longer share one
          </li>
          <li>
            <code>downloadFile()</code> and <code>downloadCSV()</code> are
            removed from the utilities: no project used them, and
            <code>downloadFile()</code> saved every file with a
            <code>.pdf</code>
            extension
          </li>
          <li>
            The cardan Claude Code plugin: work in cardan-ui starts on the
            release branch of the next version, so fixes ship together; the
            release skill and the migration guide give the plugin update with
            <code>--scope user</code>; the guidelines ask browser checks to
            snapshot the element under test rather than the whole page
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.3.6" date="2026-11-06">
        <ul>
          <li>
            FocusLoop lifts the <code>inert</code> it put on the rest of the
            page when it is unmounted while still open, as when a link in
            MobileMenu leads to a page in another layout: until now nothing on
            the new page could be clicked or focused. Dialog and UserMenu, which
            use FocusLoop too, get the same fix
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.3.5" date="2026-11-06">
        <ul>
          <li>
            MarkdownPreview loads highlight.js only when a text has a code
            block, and with six grammars (HTML, CSS, JavaScript, TypeScript,
            JSON and bash) instead of 38: its chunk is half the size, and a page
            without code never loads highlight.js
          </li>
          <li>
            A code block is a dark block with plain text first and gets its
            colours a moment later; its <code>&lt;code&gt;</code> element
            carries the language in <code>data-lang</code>
          </li>
          <li>
            The header cells of a markdown table have
            <code>scope="col"</code>
          </li>
          <li>
            The playground's markdown page lists the grammars and shows a code
            block without a language
          </li>
          <li>
            The cardan Claude Code plugin: the release skill keeps the five most
            recent releases in MIGRATION.md
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.3.4" date="2026-11-05">
        <ul>
          <li>
            Accordion follows the APG accordion pattern: the new
            <code>h-tag</code> prop puts the trigger in a heading, and the panel
            is a <code>region</code> landmark only with the new
            <code>region</code> prop
          </li>
          <li>
            Accordion: a closing panel no longer paints over what follows and an
            opening one no longer clips focus outlines, also with reduced motion
          </li>
          <li>
            Accordion: an open panel keeps the width of the accordion, so a long
            word in it no longer makes the page scroll sideways at 320px
          </li>
          <li>
            Button: the outline variant has a grey-light border, so it stands
            out from the background
          </li>
          <li>
            MobileMenu pads its content with the project's
            <code>--app-padding-inline</code> (was 1.25rem), a token that is now
            in the <code>main.css</code> template
          </li>
          <li>LogoutDialog has more room above its buttons</li>
          <li>
            <code>formatFileSize()</code> counts in decimal units and formats in
            the current locale ("2,4 MB" in Dutch); a file just over 1 MB no
            longer shows "0 MB". FileInput uses it for its limit too
          </li>
          <li>
            LanguageSwitcher links to the home page of each locale under every
            i18n strategy and passes the typecheck with typed routes
          </li>
          <li>
            MarkdownEditor and MarkdownPreview no longer break a server build
            that inlines styles
          </li>
          <li>
            The Dutch label of a trigger without text is "Uitklappen" (was
            "Expand")
          </li>
          <li>
            The cardan Claude Code plugin: a review counts for the repository
            the reviewer names, the release skill runs a project's own release
            steps and trims MIGRATION.md, the Playwright browser has its own
            profile per session, and the guidelines describe the Netlify build
            skip for documentation, AI and CI changes
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.3.3" date="2026-11-04">
        <ul>
          <li>
            CardanLogo: a product lockup takes the room it gets in a flex row
            from the narrow width up at every screen width, no longer only from
            320px
          </li>
          <li>MobileMenu: the close button is md by default (was sm)</li>
          <li>
            Dialog: the new <code>--dialog-max-width</code> on a dialog's class
            sets its width (800px for one at the side by default; a centered one
            without it is as wide as its content)
          </li>
          <li>
            Dialog: the close button is ghost by default (was outline), and the
            buttons share the row at their own size (md, was lg)
          </li>
          <li>
            Dialog, MultiSelect, DatePicker and FileInput remove their event
            listeners when they unmount; a FileInput no longer keeps handling
            pastes after it is gone
          </li>
          <li>
            ThemeSwitch keeps its place on the server with an empty box of its
            size, so the header no longer moves when the switch appears
          </li>
          <li>
            Button no longer has <code>aria-live="polite"</code>, so a screen
            reader no longer announces a button whose text changes
          </li>
          <li>
            Button: no extra padding around its text, so a button with a label
            is a little narrower
          </li>
          <li>
            CopyButton announces "Copied" through a status message of its own,
            also when a project gives it its own label
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.3.2" date="2026-11-03">
        <ul>
          <li>
            Nuxt 4.6.4, a security update, and the latest versions of the other
            dependencies except TypeScript
          </li>
          <li>
            The cardan Claude Code plugin: the release skill also opens the
            release pull request from <code>develop</code> into
            <code>main</code> in Cardan Academy and Cardan Auditor, the
            guidelines describe the branches and releases of each project, and
            the review hook lets a pull request from a pushed branch through
            without a new review
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.3.1" date="2026-11-02">
        <ul>
          <li>
            MarkdownPreview renders a bare YouTube or Vimeo link in a paragraph
            of its own as a VideoPlayer, also without <code>trusted</code>; a
            link with its own text stays a link
          </li>
          <li>
            VideoPlayer shares its URL parsing with MarkdownPreview
            (<code>parseVideoUrl()</code>) and recognises YouTube shorts and
            live URLs
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.3.0" date="2026-10-29">
        <ul>
          <li>
            MarkdownPreview is safe by default: raw HTML shows as text and
            <code>{…}</code> sets only <code>lang</code>, <code>dir</code> and
            <code>class</code>; the new <code>trusted</code> prop allows both,
            for text the team wrote
          </li>
          <li>
            MarkdownPreview: the new <code>inline</code> prop renders a title or
            label in a <code>&lt;span&gt;</code>, and the new
            <code>heading-offset</code> prop moves the text's headings down
          </li>
          <li>
            MarkdownPreview has no margin outside the text, and a colour swatch
            only takes a plain colour value
          </li>
          <li>
            MarkdownPreview: a wide table scrolls on its own in a region named
            "Table" (new <code>aria.table</code> string) that takes keyboard
            focus, and keeps its table semantics
          </li>
          <li>
            MultiSelect opens its dropdown upwards when the list doesn't fit
            below the field and there is more room above, and caps its height to
            the room on that side, so it stays reachable inside a popover; an
            <code>open-direction</code> passed by the parent still wins
          </li>
          <li>
            Accordion has <code>aria-expanded="false"</code> from the start;
            legends of CheckboxGroup and RadioGroup are semibold, with a little
            more room below them in CheckboxGroup
          </li>
          <li>
            CardanLogo follows the second round of the brand book: product
            lockups have a divider and the product name with a capital, in Body
            or white at 0.8 times the logo height, the logo is 20px high by
            default (was 16px), a lockup takes the room it gets in a flex row,
            from 144px (new
            <code>narrow-width</code> prop) up to its height, so it fits in a
            320px app header, and the tile is the color symbol on a white tile
            (<code>variant="white"</code> for the purple tile)
          </li>
          <li>
            The favicon in <code>.playground/public</code> is the light round
            tile with the symbol at 72%
          </li>
          <li>
            The primary Button is white text on purple in dark mode too, with
            the
            <code>--color-accent</code>, <code>--color-on-accent</code> and
            <code>--color-accent-hover</code> tokens, which every project needs
            in its <code>main.css</code>; it replaces the <code>cta</code>
            Button, which is removed
          </li>
          <li>
            Cardan Auth UI: the buttons of the sign-in, password and MFA pages
            and of the logout dialog are lg, like the other Auth UI dialogs
          </li>
          <li>
            Cardan Auth UI: recovery codes are shown only when they are created,
            once in the setup and once after regenerating them; MfaSettings
            offers "Regenerate recovery codes" behind the password confirmation
            instead of showing the current codes, and the setup says the codes
            are shown this once
          </li>
          <li>
            Cardan Auth UI: "Disable MFA" in MfaSettings is a danger Button, and
            its description is at most 67ch wide (was 60ch)
          </li>
          <li>
            The md Button and the md Popover trigger have 16px text, and the md
            Button has 16px padding, as the brand book's button
          </li>
          <li>
            <code>--color-grey-graphic</code> is Body 60% in light mode too,
            instead of Always grey, and the template <code>main.css</code> no
            longer has <code>--cardan-always-grey</code>
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.2.1" date="2026-10-27">
        <ul>
          <li>
            Make the Popover trigger text one step smaller, like the Button of
            the same size: <code>sm</code> for <code>md</code>,
            <code>md</code> for <code>lg</code> and <code>lg</code> for
            <code>xl</code>
          </li>
          <li>
            Remove the <code>--color-accent-hover</code> design token from the
            template <code>main.css</code>; no component uses it since 2.2
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.2.0" date="2026-10-26">
        <ul>
          <li>
            Cardan Auth UI: the endpoints and the password policy are settings
            under <code>cardanAuth</code> in the app config, with the Cardan
            API's paths as defaults
          </li>
          <li>
            Cardan Auth UI: every password form has a reveal button (the new
            PasswordReveal component), the password requirements stay next to
            their field, and the reset page asks for the email address when the
            reset link has none
          </li>
          <li>
            Set the product name of CardanLogo in Hanken Grotesk, whatever font
            the project uses
          </li>
          <li>
            Feature: add <code>iconPos</code> prop to Accordion and
            AccordionDetails components, with the icon at the
            <code>end</code> by default
          </li>
          <li>
            AccordionDetails component shows the same chevron as Accordion
            instead of the native disclosure triangle, with
            <code>icon</code> and <code>arrow</code> props
          </li>
          <li>
            Feature: add <code>iconSize</code> prop to Accordion and
            AccordionDetails components
          </li>
          <li>
            Give each component its own font and icon size variables, such as
            <code>--button-font-size</code> and <code>--button-icon-size</code>,
            instead of the shared <code>--font-size</code> and
            <code>--icon-size</code>, so a Button inside a Callout, Tabs or
            Tooltip no longer takes over their sizes
          </li>
          <li>
            Fill the primary and CTA Button, the primary Popover trigger and the
            selected DatePicker date and MultiSelect group label with
            <code>--color-accent-text</code> and
            <code>--color-white</code> text; the primary and CTA Button hover to
            <code>--color-accent-text-hover</code>
          </li>
          <li>
            Show the checked LanguageSelect option with a
            <code>--color-accent-bg</code> background,
            <code>--color-accent-text</code> text and a
            <code>--color-accent-graphic</code> border
          </li>
          <li>
            Remove the <code>--color-on-accent</code> design token, use
            <code>--color-white</code> instead
          </li>
          <li>
            Use <code>--color-accent-graphic</code> for borders, focus lines and
            indicators and <code>--color-accent-text</code> for accent text:
            components no longer use <code>--color-accent</code> or
            <code>--color-accent-hover</code>
          </li>
          <li>
            Feature: add <code>outline-red</code> variant to Button component;
            the <code>danger</code> variant shows a red border on hover
          </li>
          <li>
            Make Popover component <code>md</code> by default, with 40px
            <code>md</code> and 44px <code>lg</code> triggers like Button and no
            default maximum width; the ghost trigger hovers to
            <code>--color-ghost-hover-bg</code> like the ghost Button
          </li>
          <li>
            Make MenuList buttons <code>md</code> by default instead of
            <code>lg</code>, and give popovers in an inline MenuList square top
            corners
          </li>
          <li>
            Make Search component <code>md</code> by default and the Dialog
            close button <code>md</code>
          </li>
          <li>
            MultiSelect component: borders use
            <code>--color-grey-graphic</code>, the highlighted option uses
            <code>--color-accent-bg</code> with
            <code>--color-accent-text</code>, and a highlighted selected option
            is red
          </li>
          <li>
            Use larger text in Avatar and UserMenu components, semibold Avatar
            initials and 14px labels in Switch component
          </li>
          <li>
            Use <code>--color-bg</code> as background of the flat grey Chip
          </li>
          <li>Fix: align the items of an inline MenuList vertically</li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.1.0" date="2026-10-16">
        <ul>
          <li>
            Cardan Auth UI: add the login, forgot password, reset password,
            sign-in challenge and MFA setup pages in the AuthPage frame, with
            PasswordUpdateForm, MfaSettings, LogoutDialog and the MFA setup
            reminder
          </li>
          <li>
            Cardan Auth UI: buttons use the <code>black</code> and
            <code>ghost</code> variants; remove the <code>submit</code> slot of
            LoginForm and the <code>actions</code> slot of MfaSetup
          </li>
          <li>
            Cardan Auth UI: add a <code>card</code> prop to MfaChallenge, and
            only follow a <code>?redirect=</code> to a path within the app
          </li>
          <li>
            Cardan Auth UI: the password forms call the Cardan API's
            <code>/api/v1</code> paths and read the password policy themselves,
            so <code>passwordPolicyEndpoint</code> is gone; AuthError reads
            JSON:API errors and marks them with the API's
            <code>Content-Language</code>
          </li>
          <li>
            Remove the <code>--auth-*</code> design tokens: Cardan Auth UI uses
            the font size scale and <code>--color-grey-light</code> directly
          </li>
          <li>
            Add the <code>--color-ghost-hover-bg</code> token for the hover
            background of the ghost Button; grey surfaces set it to
            <code>--color-bg</code>, as the grey Callout does
          </li>
          <li>
            Fix: Input without <code>v-model</code> no longer loses its value
            when one of its props changes
          </li>
          <li>
            Use the <code>--color-&lt;color&gt;-text</code> tokens for text on
            tinted surfaces in Chip, Callout and Select, and remove the
            <code>--color-&lt;color&gt;-on-bg</code> design tokens
          </li>
          <li>
            Remove the <code>--color-on-secondary</code> design token: the
            secondary Button uses <code>--color-text</code>
          </li>
          <li>
            New font size scale from <code>xxs</code> (10px) to
            <code>xxxxl</code> (64px): <code>lg</code> is 18px, the 11px and
            40px sizes and the <code>xxxs</code> and <code>xxxxxl</code> names
            are removed
          </li>
          <li>
            Use the 12px <code>xs</code> size for the small text in form fields,
            chips, small buttons and popovers that used the 11px size
          </li>
          <li>
            Feature: add RequiredChip component, used by all form components and
            now also shown in the legend of a required RadioGroup
          </li>
          <li>
            Rename the <code>black</code> variant of Button component to
            <code>3d</code>
          </li>
          <li>
            Feature: add a basic <code>black</code> variant to Button component,
            without shadow and with the default radius
          </li>
          <li>
            Feature: add <code>solid</code> variant to Chip component, using the
            <code>--color-&lt;color&gt;-text</code> tokens as background
          </li>
          <li>
            Feature: add <code>textTransform</code> prop to Chip component
          </li>
          <li>
            Remove the <code>capitalize</code> prop of Chip component, use
            <code>textTransform="capitalize"</code> instead
          </li>
          <li>
            Make <code>solid</code> the default variant of Callout component and
            rename the <code>default</code> variant to <code>outline</code>
          </li>
          <li>
            Add the <code>--color-accent-text-hover</code> design token for the
            hover text of the <code>sidebar</code> Button variant
          </li>
          <li>
            Remove the <code>--shadow-*</code> design tokens and the
            <code>shadow</code> prop of Card component
          </li>
          <li>
            The offset shadow of the <code>3d</code> Button variant is set in
            Button and no longer uses <code>--shadow-offset</code>
          </li>
          <li>Use 14px text in Callout component by default</li>
          <li>
            Set <code>--line-height-heading</code> to 1.25 in the
            <code>main.css</code> template
          </li>
          <li>
            Show the current page in the <code>sidebar</code> Button variant
            with the accent color and an underline, and give its icon the text
            color
          </li>
          <li>
            Use bold group labels and the <code>--color-accent-text</code> hover
            color in MenuList component
          </li>
        </ul>
      </ChangelogEntry>

      <ChangelogEntry v="2.0.0" date="2026-10-13">
        <p>
          Projects need to add new design tokens, see
          <code>MIGRATION.md</code> in the repository.
        </p>
        <ul>
          <li>Rename the library to Cardan UI (<code>@cardan/ui</code>)</li>
          <li>
            Add the Cardan brand identity to the <code>main.css</code> template:
            colors for light and dark mode, Hanken Grotesk, type scale and
            motion
          </li>
          <li>
            Feature: add CardanLogo component with full, symbol and tile forms
            and sub-brand lockups
          </li>
          <li>Feature: add <code>solid</code> variant to Callout component</li>
          <li>
            Add design tokens for button colors, text on tinted surfaces and
            tracks
          </li>
          <li>Load fonts with <code>@nuxt/fonts</code> in the layer</li>
          <li>
            Improve contrast of placeholders, MultiSelect options and tags,
            RangeInput labels and DatePicker in dark mode
          </li>
          <li>Announce disabled link buttons to assistive technology</li>
          <li>Replace the bouncing Toast animation with slide and fade</li>
          <li>Fix the transition of the Tabs component</li>
        </ul>
      </ChangelogEntry>
    </ChangelogReleases>
  </div>
</template>

<style>
/* Releases before 2.10.0: a list of kinds, each with a list of its own */
.changelog-page .changelog-entry ul ul {
  margin-block-end: var(--space-xxs);
  padding-inline-start: var(--space-md);
}
</style>

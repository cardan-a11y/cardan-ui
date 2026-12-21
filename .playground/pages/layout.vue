<script setup lang="ts">
useHead({ title: 'App layout' });

const demoNav: MenuItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'material-symbols:dashboard-outline-rounded',
  },
  {
    id: 'progress',
    label: 'My progress',
    icon: 'material-symbols:check-circle-outline-rounded',
  },
  {
    id: 'catalog',
    label: 'Catalog',
    icon: 'material-symbols:storefront-outline-rounded',
  },
  {
    id: 'account',
    label: 'My account',
    icon: 'material-symbols:account-circle-outline',
    group: 'account',
  },
];

const sections = [
  'Perceivable',
  'Operable',
  'Understandable',
  'Robust',
  'Text alternatives',
  'Time-based media',
  'Adaptable',
  'Distinguishable',
  'Keyboard accessible',
  'Enough time',
  'Seizures and physical reactions',
  'Navigable',
  'Input modalities',
  'Readable',
  'Predictable',
  'Input assistance',
  'Compatible',
];

const rules = [
  {
    title: 'The frame is in the layout',
    text: 'AppShell, the header and <main> go in the layout, not in app.vue, so the error page has them too.',
  },
  {
    title: 'One skip target',
    text: 'Exactly one element per page has id="main" and tabindex="-1", past everything that repeats.',
  },
  {
    title: 'Spacing inside the columns',
    text: 'A page’s spacing above and below belongs in the columns of a SidebarLayout, never on a wrapper.',
  },
  {
    title: 'One condition to stick',
    text: 'AppHeader, AppBand and a sticky SidebarLayout panel share one condition: 360px wide and 480px high. AppSidebar stands beside the page and sticks at every height.',
  },
];

const search = ref('');
const pageIsSkipTarget = ref(false);
const onlyOpen = ref(false);

// Not in the template, where Prettier would format them as HTML
const htmlFence = (code: string) => ['```html', code, '```'].join('\n');
const cssFence = (code: string) => ['```css', code, '```'].join('\n');

const shellExample =
  htmlFence(`<!-- app/layouts/default.vue: also around the error page -->
<AppShell layout="sidebar" sidebar-beside="md">
  <AppHeader>…</AppHeader>

  <AppBand>
    <PreviewBanner />
  </AppBand>

  <AppSidebar>…</AppSidebar>

  <AppMain>
    <slot />
  </AppMain>

  <AuthHosts />
</AppShell>`);

const widthExample = cssFence(`/* A width of the app's own: the header's navigation from 1110px */
.auditor-shell {
  --app-nav-display: none;
  --app-menu-display: initial;
}

@media (min-width: 1110px) {
  .auditor-shell {
    --app-nav-display: initial;
    --app-menu-display: none;
  }
}

.header-nav {
  display: var(--app-nav-display, flex);
}

/* A page that keeps the menu button up to 1280px */
@media (max-width: 1279px) {
  .app-shell.has-course-nav {
    --app-menu-display: initial;
  }
}`);

const bandExample = htmlFence(`<AppBand>
  <section v-if="preview" aria-label="Preview" class="preview-banner">
    …
  </section>
</AppBand>`);

const mainExample = htmlFence(`<!-- A page with breadcrumbs at its top -->
<Breadcrumbs :items="trail" />

<SkipTarget>
  <h1>…</h1>
</SkipTarget>

<!-- Tabs that are the page's navigation: the open panel is the target -->
<Tabs v-model="tab" :tabs="tabs" page-navigation>
  <template #account>
    <SkipTarget :active="tab === 'account'">…</SkipTarget>
  </template>
</Tabs>`);

const containedExample =
  htmlFence(`<!-- app/layouts/default.vue, with const contained = usePageContained() -->
<AppMain :contained="contained">
  <slot />
</AppMain>

<!-- A page with a full-width hero: definePageMeta({ fullWidth: true }) -->
<div class="hero">
  <PageContainer>…</PageContainer>
</div>

<PageContainer>…</PageContainer>`);

const headerExample = htmlFence(`<AppHeader>
  <template #start>
    <MobileMenu :list="navList" />
    <CardanLogo product="auditor" />
  </template>

  <MenuList :list="navList" inline button-variant="topbar" />

  <template #end>
    <UserMenu />
  </template>
</AppHeader>`);

const sidebarExample = htmlFence(`<AppSidebar collapsible>
  <template #header>
    <CardanLogo product="academy" />
  </template>

  <MenuList :list="navList" button-variant="sidebar" />
</AppSidebar>`);

const layoutExample = htmlFence(`<SidebarLayout sticky beside="xl">
  …

  <template #side>
    <aside aria-label="Filters">…</aside>
  </template>
</SidebarLayout>`);

const orderLines = Array.from({ length: 24 }, (_, i) => ({
  title: `Training ${i + 1}`,
  price: `€${(i + 1) * 25}`,
}));
const orderTotal = `€${orderLines.length * (orderLines.length + 1) * 12.5}`;

const orderExample = htmlFence(`<SidebarLayout sticky side-label="Your order">
  …

  <template #side>
    <h3>Your order</h3>
    <dl>…</dl>
  </template>
</SidebarLayout>`);
</script>

<template>
  <div class="demo-page layout-page">
    <p class="demo-eyebrow">Layout</p>
    <h1>App layout</h1>
    <p class="demo-lead">
      The parts every Cardan app builds its pages in. They hold the rules that
      are easy to get wrong (what sticks where, what scrolls on its own, where
      focus goes after a navigation) and leave the look to the app. This
      playground uses all five.
    </p>

    <ul role="list" class="demo-grid demo-tips">
      <li v-for="rule in rules" :key="rule.title" class="demo-tile">
        <strong>{{ rule.title }}</strong>
        <span>{{ rule.text }}</span>
      </li>
    </ul>

    <section class="demo-section" aria-labelledby="layout-shell">
      <h2 id="layout-shell">AppShell</h2>
      <p class="demo-hint">
        The wrapper around the header, the navigation and the pages, and with
        <code>layout</code> the grid they sit in.
      </p>

      <Card>
        <ul class="layout-notes">
          <li>
            It announces a new page to screen readers and puts the skip link
            first.
          </li>
          <li>
            It takes focus after a navigation to another page, and when the
            <NuxtLink to="/error-page">error page</NuxtLink> replaces the app,
            so the next Tab is the skip link.
          </li>
          <li>
            Focus the new page moves into its <code>&lt;main&gt;</code> itself
            stays there (a code field, a heading), and an address with a hash
            focuses the element it names (<code>useHashFocus()</code>).
          </li>
          <li>
            The skip link's target is exactly one element per page with
            <code>id="main"</code> and <code>tabindex="-1"</code>, past
            everything that repeats from page to page (WCAG 2.4.1): the app's
            <code>&lt;main&gt;</code>, or, where breadcrumbs or tabs repeat at
            the top of the pages, the page's own content after them.
          </li>
          <li>
            The shell and the skip link's target take focus without a ring: they
            are no controls, and a ring around the whole page says nothing. In
            forced colors they show an outline, AppMain's just inside its own
            edge, where neither the header nor the sidebar covers it.
          </li>
          <li>
            Without <code>layout</code> the shell has no layout of its own: its
            parts follow each other as blocks, as before 2.9. With it, the shell
            is at least as tall as the viewport, and AppHeader, AppBand,
            AppSidebar, AppMain and a <code>footer</code> element each take
            their own place in it. Main takes the height that is left, so the
            footer stays at the bottom of a short page. What else the layout
            puts in the shell, such as dialogs and AuthHosts, takes no room.
          </li>
          <li>
            <code>layout="sidebar"</code>: the sidebar runs the full height of
            the viewport beside the header, the band, main and the footer.
          </li>
          <li>
            <code>layout="centered"</code>: the header and the band run across
            the viewport, and the sidebar sits beside main in a centred box of
            <code>--app-max-width</code>, <code>--app-shell-sidebar-gap</code>
            (2rem) from main, sticky under the header and the band. This
            playground uses it.
          </li>
          <li>
            <code>layout="stacked"</code>: header, band, main and footer, one
            under the other, without a sidebar.
          </li>
          <li>
            <code>sidebar-beside</code> is the viewport width from which the
            sidebar shows: <code>md</code> (768px), <code>lg</code> (1024px, the
            default) or <code>xl</code> (1280px). Below it the shell hides the
            sidebar and the app's menu takes over: a
            <code>&lt;MobileMenu shell&gt;</code> in the header shows its button
            below that width only, and closes when the window reaches it. When
            the menu closes because its button went, or is unmounted while it is
            open, focus goes to the shell, so the next Tab reaches the skip
            link.
          </li>
          <li>
            A stacked layout has no sidebar, but often a navigation in the
            header that the menu replaces on a small screen. The shell sets
            <code>--app-nav-display</code> for it, in every layout (in a stacked
            one only when it is given <code>sidebar-beside</code>):
            <code>none</code> below <code>sidebar-beside</code> and
            <code>initial</code> from it, so the navigation reads
            <code>display: var(--app-nav-display, flex)</code> and chooses its
            own display where it shows. <code>--app-sidebar-display</code> stays
            the sidebar's. The stacked arrangement below shows it.
          </li>
          <li>
            An app with a width of its own sets
            <code>--app-sidebar-display</code> (or
            <code>--app-nav-display</code>) and
            <code>--app-menu-display</code> on a class of its own on the shell,
            each below that width and from it, as in the example below: where
            the app sets nothing, the shell's own value from
            <code>sidebar-beside</code> applies. A page that keeps the
            menu button past that width, such as a course page whose sidebar
            holds the course and whose menu holds the site, sets
            <code>--app-menu-display: initial</code> on a class on the shell up
            to the width where the menu should go: the button shows again, and
            MobileMenu still closes the menu once it is hidden.
          </li>
        </ul>

        <ul role="list" class="layout-shell-links">
          <li v-for="item in shellArrangements" :key="item.id">
            <Button variant="link" :to="item.to" :label="item.label" />
          </li>
        </ul>

        <MarkdownPreview :content="shellExample" class="layout-demo-code" />
        <MarkdownPreview :content="widthExample" class="layout-demo-code" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="layout-main">
      <h2 id="layout-main">AppMain</h2>
      <p class="demo-hint">
        The page's <code>&lt;main&gt;</code>, in AppShell: named, and the skip
        link's target.
      </p>

      <Card>
        <ul class="layout-notes">
          <li>
            Where tabs or breadcrumbs repeat at the top of the pages, the page's
            own content after them takes the skip link's target over in a
            <code>SkipTarget</code>; AppMain then has no <code>id</code> of its
            own.
          </li>
          <li>
            The claim follows a condition, <code>active</code>, and ends when
            the element goes. <code>useSkipTarget()</code> gives the same
            attributes to an element of the page's own.
          </li>
          <li>
            Breadcrumbs, and Tabs with <code>page-navigation</code>, warn in
            development and in tests when they are inside the skip link's
            target; a project's own navigation joins with
            <code>useSkipPast()</code>.
          </li>
        </ul>

        <h3 class="layout-subheading">The content box</h3>

        <ul class="layout-notes">
          <li>
            With <code>contained</code>, AppMain centres the page's content at
            most <code>--content-max-width</code> wide, with
            <code>--main-padding-inline</code> beside it and
            <code>--main-padding-block</code> above and below it. That property
            takes one value, or two for a different space above and below. The
            three are set once, in the app's <code>main.css</code>; a page wraps
            nothing and needs no class. This playground uses it.
          </li>
          <li>
            The box is padding of <code>&lt;main&gt;</code> itself, so its focus
            outline in forced colors still runs along main's edge.
          </li>
          <li>
            In AppShell's <code>centered</code> layout the shell's own edges
            already hold the content off the viewport's sides: there AppMain
            adds no inline padding, only centring where main is wider than
            <code>--content-max-width</code>.
          </li>
          <li>
            Without <code>contained</code> AppMain sets no width and no padding,
            as before 2.9.
          </li>
          <li>
            A page with parts that run from edge to edge, such as a coloured
            hero, turns the box off with
            <code>definePageMeta({ fullWidth: true })</code>, which the layout
            reads with <code>usePageContained()</code> (an error page on that
            route keeps the box), and wraps each centred part in a
            <code>PageContainer</code>: the same width and inline padding as the
            box, without the padding above and below. No part reaches the edge
            with negative margins.
          </li>
        </ul>

        <Button
          variant="link"
          to="/shell/full-width"
          label="A page with full-width parts"
          class="layout-full-width-link"
        />

        <MarkdownPreview :content="containedExample" class="layout-demo-code" />

        <Switch
          v-model="pageIsSkipTarget"
          label="The box below is the skip link's target"
        />

        <SkipTarget :active="pageIsSkipTarget" class="layout-skip-target">
          <p>
            {{
              pageIsSkipTarget
                ? 'Skip to main content lands here.'
                : 'Skip to main content lands on AppMain.'
            }}
          </p>
        </SkipTarget>

        <MarkdownPreview :content="mainExample" class="layout-demo-code" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="layout-header">
      <h2 id="layout-header">AppHeader</h2>
      <p class="demo-hint">
        The bar at the top, with the page loading indicator: the menu button and
        the logo in <code>start</code>, the navigation in the default slot and
        the user menu in <code>end</code>.
      </p>

      <Card>
        <ul class="layout-notes">
          <li>
            It stays in view from 360px wide and 480px high. On a smaller or
            lower screen, or zoomed in, it scrolls along.
          </li>
          <li>Its height is <code>--app-header-height</code> plus its line.</li>
          <li>
            Its look: <code>--app-header-bg</code>, the card colour
            (<code>--color-card-bg</code>) by default,
            <code>--app-header-border-color</code>,
            <code>--app-header-max-width</code> and
            <code>--app-header-gap</code>.
          </li>
        </ul>

        <MarkdownPreview :content="headerExample" class="layout-demo-code" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="layout-band">
      <h2 id="layout-band">AppBand</h2>
      <p class="demo-hint">
        A bar under the header that sticks with it, such as a notice that the
        user previews a course or works in a customer of a partner.
      </p>

      <Card>
        <ul class="layout-notes">
          <li>
            It takes the band's place in the shell's layout, between the header
            and main, and sticks under the header from 360px wide and 480px
            high, as the header does.
          </li>
          <li>
            While it sticks, its height is
            <code>--app-header-sticky-below</code> on the root element: the
            scroll padding, the sidebar and a sticky SidebarLayout panel make
            room for it, so it covers no focused element. When the band is empty
            or gone, the property is gone too.
          </li>
          <li>
            Its content brings its own landmark and name, and may render
            nothing: AppBand stays and takes no height.
          </li>
          <li>
            The pages of the arrangements above each have one, with a switch to
            take its content away.
          </li>
        </ul>

        <MarkdownPreview :content="bandExample" class="layout-demo-code" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="layout-sidebar">
      <h2 id="layout-sidebar">AppSidebar</h2>
      <p class="demo-hint">
        The app's side navigation, a labelled landmark that stays in view and
        scrolls its navigation on its own.
      </p>

      <Card>
        <ul class="layout-notes">
          <li>
            It is as tall as the viewport at every height, also under 480px
            high, where the header scrolls along. A navigation that is taller
            than that room scrolls inside the sidebar, so no link is cut off.
          </li>
          <li>
            Its background is the card colour (<code>--color-card-bg</code>), as
            the header's; <code>--app-sidebar-bg</code> sets another, and
            <code>transparent</code> shows the page behind it.
          </li>
          <li>
            With <code>collapsible</code> a button folds it to a rail of icons.
            The choice is kept in the browser (<code>useAppSidebar()</code>).
          </li>
          <li>
            In AppShell's <code>sidebar</code> and <code>centered</code> layouts
            the shell hides it below <code>sidebar-beside</code>; without a
            layout the app hides it where its menu takes over, with
            <code>--app-sidebar-display: none</code>.
          </li>
          <li>
            The navigation keeps room at its inline end for the scrollbar, which
            macOS and phones draw over the content: without that room it would
            cover the end of the links while the reader scrolls.
          </li>
          <li>
            That room is <code>--app-sidebar-scrollbar-room</code>, 0.75rem by
            default, and a minimum: an app whose
            <code>--app-sidebar-padding-inline</code> is at least as wide
            already has it and sees no change.
          </li>
          <li>
            The collapsed rail hides its scrollbar, so it keeps its own padding
            and its icons stay centered.
          </li>
          <li>
            A MenuList item is the current one only on its own page. An item
            that leads to a section, such as Products with a page per product
            under it, takes <code>exact: false</code>: it then stays current,
            with <code>aria-current="true"</code>, on every page whose path
            starts with its own.
          </li>
        </ul>

        <div class="sidebar-demo">
          <AppSidebar id="demo-sidebar" label="Demo sidebar" collapsible>
            <template #header>
              <CardanLogo decorative />
            </template>

            <MenuList
              :list="demoNav"
              button-variant="sidebar"
              aria-label="Demo navigation"
            />
          </AppSidebar>

          <p class="sidebar-demo-page">The page</p>
        </div>

        <MarkdownPreview :content="sidebarExample" class="layout-demo-code" />
      </Card>
    </section>

    <section class="demo-section" aria-labelledby="layout-sidebar-layout">
      <h2 id="layout-sidebar-layout">SidebarLayout</h2>
      <p class="demo-hint">
        A page in two columns: the main content and a side panel. Scroll this
        page to see the sticky panel below scroll on its own, from 1280px wide.
      </p>

      <ul class="layout-notes">
        <li>
          The panel sits beside the main content from
          <code>beside</code> (<code>md</code>, <code>lg</code> or
          <code>xl</code>, or a boolean the app works out itself). Below that
          width they stack.
        </li>
        <li>
          It follows the main content in the document, or comes first with
          <code>side="start"</code>.
        </li>
        <li>
          With <code>sticky</code> it stays in view under the header and scrolls
          on its own when it is taller than the viewport.
        </li>
        <li>
          The page's spacing above and below is each column's own (<code
            >--sidebar-layout-padding-start</code
          >
          and <code>--sidebar-layout-padding-end</code>), so the panel runs down
          to the end of the page instead of being cut off above a wrapper's
          padding.
        </li>
      </ul>

      <MarkdownPreview :content="layoutExample" class="layout-demo-code" />

      <SidebarLayout sticky beside="xl" class="layout-demo">
        <Card v-for="section in sections" :key="section">
          <h3>{{ section }}</h3>

          <p>
            Information and user interface components must be presentable to
            users in ways they can perceive, operate and understand, in a wide
            variety of user agents, including assistive technologies.
          </p>
        </Card>

        <template #side>
          <aside aria-label="Filters" class="layout-demo-side">
            <Card class="layout-demo-filters">
              <h3>Filters</h3>

              <Input v-model="search" label="Search" type="search" />

              <Switch v-model="onlyOpen" label="Only open findings" />
            </Card>

            <Card>
              <h3>On this page</h3>

              <ul role="list">
                <li v-for="section in sections" :key="section">
                  <Button variant="link" :label="section" to="#" />
                </li>
              </ul>
            </Card>
          </aside>
        </template>
      </SidebarLayout>
    </section>

    <section class="demo-section" aria-labelledby="layout-side-label">
      <h2 id="layout-side-label">A panel of text alone</h2>
      <p class="demo-hint">
        A panel with nothing focusable in it, such as an order summary, takes
        <code>side-label</code>. Below, from 1024px wide, Tab reaches the order
        and End scrolls it to the total.
      </p>

      <ul class="layout-notes">
        <li>
          The panel is then an <code>aside</code> with that name. Its content
          brings no landmark of its own.
        </li>
        <li>
          While it scrolls it is in the tab order itself: Safari does not focus
          a scroll container on its own, so without it the end of the order
          would be out of reach of the keyboard.
        </li>
        <li>
          On a screen tall enough for the whole order, the panel is no tab stop.
        </li>
      </ul>

      <MarkdownPreview :content="orderExample" class="layout-demo-code" />

      <SidebarLayout sticky side-label="Your order" class="layout-demo">
        <Card>
          <h3>Payment</h3>

          <p>
            You pay with iDEAL, a credit card or Bancontact on the next page.
            The invoice reaches you by email once the payment is in.
          </p>
        </Card>

        <template #side>
          <Card class="layout-demo-order">
            <h3>Your order</h3>

            <dl>
              <div v-for="line in orderLines" :key="line.title">
                <dt>{{ line.title }}</dt>
                <dd>{{ line.price }}</dd>
              </div>

              <div class="layout-demo-total">
                <dt>Total</dt>
                <dd>{{ orderTotal }}</dd>
              </div>
            </dl>
          </Card>
        </template>
      </SidebarLayout>
    </section>
  </div>
</template>

<style>
main:has(.layout-page) {
  padding-block-end: 0;
}

.layout-page {
  padding-block-end: 0;

  .demo-section > .card {
    margin-block-end: 0;
  }

  .layout-notes {
    margin-block: 0 var(--space-xl);
  }

  .layout-subheading {
    margin-block: var(--space-xl) var(--space-sm);
  }

  .layout-full-width-link {
    margin-block-end: var(--space-md);
  }

  .layout-shell-links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-xl);
    margin-block: 0 var(--space-md);
  }

  .layout-skip-target {
    margin-block-start: var(--space-md);
    padding: var(--space-md);
    border: 1px dashed var(--color-grey-light);
    border-radius: var(--radius-md);

    p {
      margin: 0;
    }
  }

  .layout-demo-code {
    margin-block-start: var(--space-md);

    pre {
      word-break: normal;
    }
  }

  .sidebar-demo {
    --app-sidebar-display: grid;
    --app-sidebar-width: 16.25rem;
    --app-sidebar-padding-inline: var(--space-sm);
    --app-sidebar-padding-block: var(--space-sm);
    --app-sidebar-border-color: var(--color-grey-light);

    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    margin-block: var(--space-xl);
    border: 1px solid var(--color-grey-light);
    border-radius: var(--radius-md);
    overflow: clip;

    .app-sidebar {
      position: relative;
      top: auto;
      height: 22rem;
    }

    /* Folded to its symbol by a clip, so it does not shrink or jump */
    .cardan-logo {
      flex-shrink: 0;
      transform: translateX(calc((2rem - var(--logo-height)) / 2));
      clip-path: inset(0);
      transition: clip-path var(--duration-lg);
    }

    .is-collapsed .cardan-logo {
      clip-path: inset(0 calc(100% - var(--logo-height)) 0 0);
    }

    .menu-list-nav {
      margin-block-start: var(--space-xxxl);
    }

    /* Icons as wide as the fold button, to line up in the rail */
    .button-variant--sidebar {
      gap: var(--space-xxs);

      .iconify {
        inline-size: 2rem;
        /* The button's own border */
        margin-inline-start: -1px;
      }
    }

    .sidebar-demo-page {
      margin: 0;
      padding: var(--space-xl);
    }
  }

  .layout-demo {
    --sidebar-layout-side-width: 18rem;
    --sidebar-layout-padding-start: var(--space-xl);
    --sidebar-layout-padding-end: 5rem;

    margin-block-start: var(--space-xl);

    > .sidebar-layout-main > .card:last-child {
      margin-block-end: 0;
    }
  }

  .layout-demo-order {
    margin-block-end: 0;

    dl {
      display: grid;
      gap: var(--space-xs);
      margin: 0;
    }

    dl > div {
      display: flex;
      justify-content: space-between;
      gap: var(--space-md);
    }

    dd {
      margin: 0;
    }

    .layout-demo-total {
      padding-block-start: var(--space-xs);
      border-block-start: 1px solid var(--color-grey-light);
      font-weight: var(--font-weight-bold);
    }
  }

  .layout-demo-side {
    display: grid;
    gap: var(--space-md);

    .card {
      margin-block-end: 0;
    }

    ul {
      display: grid;
      gap: var(--space-xs);
    }
  }

  .layout-demo-filters {
    display: grid;
    gap: var(--space-md);

    h3 {
      margin: 0;
    }
  }
}
</style>

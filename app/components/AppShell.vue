<script setup lang="ts">
/**
 * The wrapper of an app's header, navigation and pages: it announces a new
 * page, puts the skip link first and takes focus after a navigation
 * (`useRouteFocus()`). A page has exactly one focusable `id="main"`
 * (`tabindex="-1"`) past all repeated content (WCAG 2.4.1), unless
 * `skip-links` name another. The shell and `id="main"` take focus without a
 * ring (an outline in forced colors).
 *
 * Without `layout` it has no layout of its own. With it, the shell is a grid
 * of at least the viewport's height, whose direct children take their area:
 * AppHeader, AppBand, AppSidebar, AppMain (which takes what is left) and a
 * `footer` element; anything else (dialogs, hosts) takes no row.
 * - `sidebar`: the sidebar at full height beside the header, the band, main
 *   and the footer.
 * - `centered`: the header and the band across, the sidebar beside main in a
 *   centred box of `--app-max-width` with `--app-padding-inline` at its sides,
 *   the sidebar `--app-shell-sidebar-gap` (2rem) from main and sticky under
 *   the header and the band (`--app-sidebar-top`), or at the top of the
 *   viewport where the header does not stick (under 480px high).
 * - `stacked`: header, band, main and footer, without a sidebar.
 *
 * `sidebar-beside` is the viewport width from which the sidebar, or in
 * `stacked` the header's navigation, shows (`md` 768px, `lg` 1024px, `xl`
 * 1280px; `lg` by default, and nothing in `stacked` unless given). Below it the shell sets `--app-sidebar-display` and
 * `--app-nav-display` to `none` and the menu takes over; from it the shell sets
 * `--app-menu-display: none`, which hides a `<MobileMenu shell>`, and
 * `--app-nav-display: initial`, so what the menu replaces reads
 * `display: var(--app-nav-display, flex)` with its own display. An app with a
 * width of its own sets each variable below that width and from it, on a class
 * of its own on the shell; a page keeps the menu button past it with
 * `--app-menu-display: initial` there.
 */
const {
  skipLinks = undefined,
  layout = undefined,
  sidebarBeside = undefined,
} = defineProps<{
  skipLinks?: SkipLinkItem[];
  layout?: 'sidebar' | 'centered' | 'stacked';
  sidebarBeside?: 'md' | 'lg' | 'xl';
}>();

const shellRef = useTemplateRef<HTMLDivElement>('shell');

useRouteFocus(shellRef);

const beside = computed(
  () => sidebarBeside ?? (layout === 'stacked' ? undefined : 'lg'),
);
</script>

<template>
  <div
    ref="shell"
    tabindex="-1"
    :class="[
      'app-shell',
      layout && `app-shell--${layout}`,
      layout && beside && `app-shell--sidebar-beside-${beside}`,
    ]"
  >
    <NuxtRouteAnnouncer />

    <SkipLink :links="skipLinks" />

    <slot />
  </div>
</template>

<style>
/* No focus ring for focus a navigation or the skip link put here; an outline
   in forced colors, only while focused: else it draws the shell's edge */
.app-shell {
  &:focus {
    outline: 1px solid transparent;
  }

  [id='main']:focus {
    outline: 1px solid transparent;
  }
}

.app-shell--sidebar,
.app-shell--centered,
.app-shell--stacked {
  display: grid;
  grid-template-rows: auto auto 1fr auto auto;
  min-block-size: 100dvh;

  > .app-header {
    grid-area: header;
  }

  > .app-band {
    grid-area: band;
  }

  > .app-main {
    grid-area: main;
  }

  > footer {
    grid-area: footer;
  }
}

/* Zero specificity: a project places an element of its own with one class */
:where(.app-shell--sidebar, .app-shell--centered, .app-shell--stacked) > * {
  grid-area: rest;
}

.app-shell--stacked {
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: 'header' 'band' 'main' 'footer' 'rest';
}

.app-shell--sidebar {
  grid-template-columns: auto minmax(0, 1fr);
  grid-template-areas:
    'sidebar header'
    'sidebar band'
    'sidebar main'
    'sidebar footer'
    'rest rest';
}

.app-shell--centered {
  --app-shell-edge: max(
    var(--app-padding-inline),
    (100% - var(--app-max-width)) / 2 + var(--app-padding-inline)
  );

  grid-template-columns:
    var(--app-shell-edge) auto minmax(0, 1fr)
    var(--app-shell-edge);
  grid-template-areas:
    'header header header header'
    'band band band band'
    '. sidebar main .'
    'footer footer footer footer'
    'rest rest rest rest';

  > .app-sidebar {
    margin-inline-end: var(--app-shell-sidebar-gap, var(--space-xxl));
  }
}

.app-shell--sidebar,
.app-shell--centered {
  > .app-sidebar {
    grid-area: sidebar;
  }
}

/* Custom properties at zero specificity, so a project's class on the shell
   sets its own */
/* AppHeader's condition for sticking: under it the sidebar sticks at the top */
@media (min-width: 360px) and (min-height: 480px) {
  :where(.app-shell--centered) {
    --app-sidebar-top: calc(
      var(--app-header-height) + 1px + var(--app-header-sticky-below, 0px)
    );
  }
}

:where(
    .app-shell--sidebar-beside-md,
    .app-shell--sidebar-beside-lg,
    .app-shell--sidebar-beside-xl
  ) {
  --app-sidebar-display: none;
  --app-nav-display: none;
}

@media (min-width: 768px) {
  :where(.app-shell--sidebar-beside-md) {
    --app-sidebar-display: grid;
    --app-menu-display: none;
    --app-nav-display: initial;
  }
}

@media (min-width: 1024px) {
  :where(.app-shell--sidebar-beside-lg) {
    --app-sidebar-display: grid;
    --app-menu-display: none;
    --app-nav-display: initial;
  }
}

@media (min-width: 1280px) {
  :where(.app-shell--sidebar-beside-xl) {
    --app-sidebar-display: grid;
    --app-menu-display: none;
    --app-nav-display: initial;
  }
}
</style>

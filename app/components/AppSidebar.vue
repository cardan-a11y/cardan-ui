<script setup lang="ts">
/**
 * The app's sticky side navigation: a labelled `aside` with the logo or a
 * title in `header` and the navigation, which scrolls on its own, in the
 * default slot. It is as tall as the viewport at every height, also where
 * the header no longer sticks (under 480px high). `collapsible` adds a button that folds it to a rail of icons,
 * a choice kept in the browser (`useAppSidebar()`); the app styles the rest
 * under `.app-sidebar.is-collapsed`. The app hides it with
 * `--app-sidebar-display: none` and sizes it with `--app-sidebar-top`,
 * `--app-sidebar-padding-inline`, `--app-sidebar-padding-block` (or
 * `--app-sidebar-padding-block-start` and `-end` apart), `--app-sidebar-width`,
 * `--app-sidebar-collapsed-width` and `--app-sidebar-border-color`, and colours it with `--app-sidebar-bg` (the
 * card colour). The navigation keeps at least
 * `--app-sidebar-scrollbar-room` (0.75rem) at its inline end, where an overlay
 * scrollbar (macOS, phones) would cover its links; a wider
 * `--app-sidebar-padding-inline` holds it already; at its start it keeps at
 * least 0.25rem, so a focus ring 2px outside a link (a `sidebar` MenuList's)
 * is not cut off. In the collapsed rail a `sidebar` Button is no wider than
 * the rail inside that padding, so its ring fits too; its hidden label runs
 * past its end and stays its name. The navigation scrolls on its own with
 * `scroll-padding-block: 0.5rem`, so Tab brings a link into view with its
 * ring. A Divider with `bleed` reaches through
 * `--app-sidebar-padding-inline` (`--divider-bleed`): where that room is the
 * wider, it stops that much short of the edge.
 */
const {
  id = 'app-sidebar',
  label = undefined,
  collapsible = false,
} = defineProps<{
  id?: string;
  label?: string;
  collapsible?: boolean;
}>();

const { isCollapsed, toggle } = useAppSidebar();

const accessibleName = computed(() => label || $t('aria.sidebar'));

// The stored choice before the first paint, by a script that is the same for
// every visitor, so a cached page may carry it
if (import.meta.server && collapsible) {
  useHead({
    script: [{ key: 'app-sidebar-hint', innerHTML: appSidebarHintScript }],
  });
}
</script>

<template>
  <aside
    :id="id"
    :aria-label="accessibleName"
    :class="[
      'app-sidebar',
      collapsible && 'is-collapsible',
      collapsible && isCollapsed && 'is-collapsed',
    ]"
  >
    <div v-if="$slots.header" class="app-sidebar-header">
      <slot name="header" />
    </div>

    <div class="app-sidebar-content">
      <slot />
    </div>

    <div v-if="collapsible" class="app-sidebar-footer">
      <button
        type="button"
        class="app-sidebar-toggle"
        :aria-controls="id"
        :aria-expanded="!isCollapsed"
        @click="toggle"
      >
        <Icon name="material-symbols:dock-to-right-outline-rounded" />
        <span class="visuallyhidden">{{ accessibleName }}</span>
      </button>
    </div>
  </aside>
</template>

<style>
.app-sidebar {
  display: var(--app-sidebar-display, grid);
  grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-areas: 'header' 'content' 'footer';
  inline-size: var(--app-sidebar-width, 16.25rem);
  border-inline-end: 1px solid
    var(--app-sidebar-border-color, var(--color-grey-light));
  background-color: var(--app-sidebar-bg, var(--color-card-bg));
  overflow-x: clip;
  transition: inline-size var(--duration-lg);

  /* No height condition, as the header has: the sidebar stands beside the
     page, so on a low screen it takes no room from it and still scrolls */
  @media (min-width: 360px) {
    position: sticky;
    top: var(--app-sidebar-top, 0px);
    height: calc(100dvh - var(--app-sidebar-top, 0px));
  }
}

:where(.app-sidebar) {
  --divider-bleed: var(--app-sidebar-padding-inline, 0px);
}

.app-sidebar-header {
  grid-area: header;
  display: flex;
}

.app-sidebar > :first-child {
  padding-block-start: var(
    --app-sidebar-padding-block-start,
    var(--app-sidebar-padding-block, 0px)
  );
}

.app-sidebar > :last-child {
  padding-block-end: var(
    --app-sidebar-padding-block-end,
    var(--app-sidebar-padding-block, 0px)
  );
}

.app-sidebar > .app-sidebar-header:first-child {
  padding-block-start: calc(
    var(
        --app-sidebar-padding-block-start,
        var(--app-sidebar-padding-block, 0px)
      ) +
      var(--space-xs)
  );
}

.app-sidebar-header,
.app-sidebar-content,
.app-sidebar-footer {
  padding-inline: var(--app-sidebar-padding-inline, 0);
}

/* Tab scrolls a link into view with its focus ring, 2px outside it, and a little air.
   No specificity: a project's own scroll-padding wins in any stylesheet order */
:where(.app-sidebar-content) {
  scroll-padding-block: 0.5rem;
}

.app-sidebar-content {
  grid-area: content;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* Room for a focus ring 2px outside a link at the start edge, which this
     scroll container would cut off */
  padding-inline-start: max(
    var(--app-sidebar-padding-inline, 0px),
    var(--space-xxs)
  );
  padding-inline-end: max(
    var(--app-sidebar-padding-inline, 0px),
    var(--app-sidebar-scrollbar-room, var(--space-sm))
  );
}

.app-sidebar-footer {
  grid-area: footer;
  display: flex;
  padding-block-start: var(--space-xs);
}

.app-sidebar-toggle {
  cursor: pointer;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border: none;
  border-radius: var(--radius-sm);
  color: var(--color-text);
  background-color: transparent;
  transition: background-color var(--duration-sm);

  .iconify {
    font-size: var(--font-size-lg);
  }

  &:hover {
    background-color: var(--color-grey-bg);
  }

  &:focus-visible {
    outline: 2px solid var(--focus-color);
    outline-offset: -2px;
  }
}

.app-sidebar.is-collapsible .app-sidebar-content {
  white-space: nowrap;

  .button-text {
    transition: opacity var(--duration-md);
  }
}

/* The hint: a folded choice before hydration (useAppSidebar) */
.app-sidebar.is-collapsed,
:root.sidebar-collapsed-hint .app-sidebar.is-collapsible {
  inline-size: var(--app-sidebar-collapsed-width, 3.5rem);

  .app-sidebar-content {
    scrollbar-width: none;
    /* No scrollbar to make room for: the icons stay centred */
    padding-inline-end: max(
      var(--app-sidebar-padding-inline, 0px),
      var(--space-xxs)
    );

    /* Not `display: none`: still the name of its link or button */
    .button-text {
      opacity: 0;
    }
  }
}

/* A folded item fits the rail, so its focus ring does; the column itself is
   as wide as the header's logo. :where(): a project's own width wins */
:where(
  .app-sidebar.is-collapsed .app-sidebar-content .button-variant--sidebar,
  :root.sidebar-collapsed-hint
    .app-sidebar.is-collapsible
    .app-sidebar-content
    .button-variant--sidebar
) {
  max-inline-size: calc(
    var(--app-sidebar-collapsed-width, 3.5rem) - 1px - 2 *
      max(var(--app-sidebar-padding-inline, 0px), 0.25rem)
  );
}
</style>

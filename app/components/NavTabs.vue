<script setup lang="ts">
/**
 * Links to pages that look like Tabs: a navigation, named by its required
 * `label` (its `aria-label`), with a list of links. It has no tab roles and no arrow keys:
 * each link is a stop of the Tab key, and following one loads its page.
 *
 * - An item is current on its own page (`aria-current="page"`) and, without
 *   `exact`, also on the pages below its path (`aria-current="true"`, as
 *   Button with `:exact="false"`). An item whose path is the start of the
 *   others' (an overview at `/products/1` beside `/products/1/monitor`)
 *   takes `exact`, or it is current on all their pages.
 * - A `disabled` item, such as a page that is not there yet, is dimmed and
 *   has no href: it is not followed and not a stop of the Tab key.
 * - The `label` slot (`#label="{ item }"`) is the content of each link in
 *   place of its icon and `label`, such as a Chip with a count; its text is
 *   the link's name. Tabs has the same slot.
 * - `variant`, `size`, `font-size`, `icon-size` and `color` look as on Tabs:
 *   the two share their CSS (`assets/css/tabs.css`) and its custom
 *   properties, `--tabs-gap`, `--tabs-padding-block`, `--tabs-line-width`,
 *   `--tabs-line-color` and `--tabs-current-font-weight`.
 *
 * The row repeats at the top of each of its pages, so the skip link has to
 * land past it: the page's content after it goes in a SkipTarget. It warns in
 * development when the row is inside the skip link's target (`useSkipPast()`).
 */
const {
  items,
  label,
  size = 'sm',
  fontSize = 'sm',
  iconSize = undefined,
  variant = 'default',
  color = 'text',
} = defineProps<{
  items: NavTabItem[];
  /** The name of the landmark; two on a page need different names. */
  label: string;
  size?: TabsSize;
  fontSize?: FontSize;
  iconSize?: FontSize;
  variant?: TabsVariant;
  color?: TabsColor;
}>();

defineSlots<{
  label?: (props: { item: NavTabItem }) => unknown;
}>();

const navRef = useTemplateRef<HTMLElement>('nav');
const skipPast = useSkipPast(navRef, 'NavTabs');
</script>

<template>
  <nav
    ref="nav"
    v-bind="skipPast"
    :aria-label="label"
    :class="[
      'cardan-nav-tabs',
      `tabs-variant--${variant}`,
      `tabs-color--${color}`,
      `tabs-size--${size}`,
    ]"
    :style="{
      '--tabs-font-size': `var(--font-size-${fontSize})`,
      '--tabs-icon-size': iconSize && `var(--font-size-${iconSize})`,
    }"
  >
    <ul role="list" class="tablist">
      <li
        v-for="(item, index) in items"
        :key="index"
        class="cardan-nav-tabs-item"
      >
        <Button
          variant="link"
          class="tab"
          :to="item.to"
          :label="$slots.label ? undefined : item.label"
          :icon="$slots.label ? undefined : item.icon"
          :disabled="item.disabled"
          :exact="item.exact ?? false"
        >
          <template v-if="$slots.label" #default>
            <slot name="label" :item="item" />
          </template>
        </Button>
      </li>
    </ul>
  </nav>
</template>

<style>
@import '../assets/css/tabs.css';

.cardan-nav-tabs {
  > .tablist {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .cardan-nav-tabs-item {
    display: flex;
  }

  .tablist .tab:focus-visible {
    outline: 2px solid var(--focus-color);
    outline-offset: 2px;
    border-radius: var(--radius-xs);
  }
}
</style>

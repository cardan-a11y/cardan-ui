<script setup lang="ts">
/**
 * A line between two sections: an `hr` with the space around it as a prop.
 * It draws its own line, 1px in `--color-grey-light`, and does not rely on
 * the `main.css` template's `:where(hr)`, which stays for bare `hr`s.
 *
 * - `size`: the space above and below, `xs` 0.5rem, `sm` 0.75rem, `md` 1rem,
 *   `lg` 1.25rem, `xl` 1.5rem, `xxl` 2rem; none without it, as in a `gap`
 *   layout. `size-start` and `size-end` set one side, over `size`.
 * - `bleed`: the line reaches the edges of its container, through its inline
 *   padding, which the container declares in `--divider-bleed` (Card, Dialog,
 *   Popover, UserMenu, AppSidebar and MobileMenu do; a project sets it on a
 *   container of its own).
 * - `decorative`: hidden from assistive technology, for a line that is only
 *   rhythm. Without it the line is a separator, a break between two sections.
 * - `collapse`: not drawn when it separates nothing: as the first or last
 *   element of its parent, or after another Divider. The parent writes its
 *   sections and the dividers between them unconditionally and puts `v-if`
 *   on the sections alone.
 *
 * The limits of `collapse`: it sees element siblings only. An element that
 * is rendered but shows nothing (an empty wrapper, `v-show`, `display: none`)
 * still counts as a section; a section left out by `v-if` does not. A Divider
 * in a wrapper of its own, or the last child of each item of a list, has
 * nothing after it and is never drawn: lines between the items of a list are
 * a RowList, not a Divider per item.
 */
const {
  size = undefined,
  sizeStart = undefined,
  sizeEnd = undefined,
  bleed = false,
  decorative = false,
  collapse = false,
} = defineProps<{
  size?: DividerSize;
  sizeStart?: DividerSize;
  sizeEnd?: DividerSize;
  bleed?: boolean;
  decorative?: boolean;
  collapse?: boolean;
}>();

// The steps keep the margins the layer and the projects wrote by hand; the
// --size-* tokens name the same values one step lower and have no 2rem
const SPACE: Record<DividerSize, string> = {
  xs: 'var(--size-xxs)',
  sm: 'var(--size-xs)',
  md: 'var(--size-sm)',
  lg: 'var(--size-md)',
  xl: 'var(--size-lg)',
  xxl: 'calc(2 * var(--size-sm))',
};

const style = computed(() => {
  const start = sizeStart ?? size;
  const end = sizeEnd ?? size;
  return {
    '--divider-space-start': start && SPACE[start],
    '--divider-space-end': end && SPACE[end],
  };
});
</script>

<template>
  <hr
    :class="[
      'cardan-divider',
      bleed && 'cardan-divider--bleed',
      collapse && 'cardan-divider--collapse',
    ]"
    :style
    :aria-hidden="decorative ? 'true' : undefined"
  />
</template>

<style>
.cardan-divider {
  inline-size: 100%;
  block-size: 0;
  margin-block: var(--divider-space-start, 0) var(--divider-space-end, 0);
  margin-inline: 0;
  /* A border, not a background: forced colors paint a background over in
     Canvas, which hid the line, and draw a border in CanvasText */
  border: 0;
  border-block-start: 1px solid var(--color-grey-light);
}

.cardan-divider--bleed {
  inline-size: calc(100% + 2 * var(--divider-bleed, 0px));
  max-inline-size: none;
  margin-inline: calc(-1 * var(--divider-bleed, 0px));
}

.cardan-divider--collapse:not(:not(.cardan-divider) ~ .cardan-divider),
.cardan-divider--collapse:not(:has(~ :not(.cardan-divider))),
.cardan-divider + .cardan-divider--collapse {
  display: none;
}
</style>

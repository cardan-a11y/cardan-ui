<script setup lang="ts">
/**
 * A list of rows with a 1px line in `--color-grey-light` between them, as a
 * `ul` (or an `ol` with `is="ol"`) of RowListItem children. It has
 * `role="list"`, so it stays a list for screen readers without its markers.
 * The line is that colour everywhere, also in a Card with a coloured border,
 * whose `--card-border-color` reaches everything inside it.
 *
 * - `lines`: `between` (default) draws a line between the rows only, and the
 *   first row has no space above it and the last none under it, so the list
 *   sits clean in a Card; `all` also draws one above the first row and under
 *   the last, with the rows' space inside them, for a list on its own on the
 *   page
 *
 * This is the layer's one way to put lines between the items of a list: not
 * a Divider per item, nor a class. A project sets a row's block padding with
 * `--row-list-padding` (`var(--size-xs)`) and the space between a row's parts
 * with `--row-list-gap` (`var(--size-xs) var(--size-lg)`) on a class of its
 * own on the RowList.
 */
const { is = 'ul', lines = 'between' } = defineProps<{
  is?: 'ul' | 'ol';
  lines?: 'between' | 'all';
}>();

defineSlots<{
  default?: () => unknown;
}>();
</script>

<template>
  <component
    :is
    role="list"
    :class="['cardan-row-list', `cardan-row-list--${lines}`]"
  >
    <slot />
  </component>
</template>

<style>
.cardan-row-list {
  margin: 0;
  padding: 0;
  list-style: none;

  > .cardan-row-list-item + .cardan-row-list-item {
    border-block-start: 1px solid var(--color-grey-light);
  }

  &.cardan-row-list--between {
    > .cardan-row-list-item:first-child {
      padding-block-start: 0;
    }

    > .cardan-row-list-item:last-child {
      padding-block-end: 0;
    }
  }

  &.cardan-row-list--all {
    border-block: 1px solid var(--color-grey-light);
  }
}
</style>
